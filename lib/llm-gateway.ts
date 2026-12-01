import { GoogleGenAI } from "@google/genai";
import { calculateCostUsd } from "./pricing";
import { prisma } from "./prisma";
import { getCourtSettings, getModelForRole } from "./settings";
import crypto from "crypto";

export interface GenerateAgentParams {
  trialId: string;
  stageId?: string;
  role: "bailiff" | "defence" | "prosecution" | "witness" | "juror" | "judge";
  jurorIndex?: number;
  domainName?: string;
  model?: string;
  systemPrompt: string;
  userPrompt: string;
  matterName: string;
  coreDilemma: string;
  evidenceText?: string;
}

export interface AgentExecutionResult {
  outputMarkdown: string;
  thinkingTrace: string;
  verdict?: "PROCEED" | "ABANDON" | "CONDITIONAL_PROCEED";
  confidenceScore?: number;
  decisiveFactors: string[];
  counterFactual: string;
  uncertainties: string;
  evidenceCitations: string[];
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  latencyMs: number;
  contextSha256: string;
  rawPromptPayload: string;
  modelName: string;
  status: "SUCCESS" | "FALLBACK";
}

export async function executeAgent(
  params: GenerateAgentParams
): Promise<AgentExecutionResult> {
  const startedAt = new Date();
  const startTime = Date.now();
  const settings = await getCourtSettings();
  const selectedModel = params.model || getModelForRole(settings, params.role);

  // Build strictly quarantined payload for air-gap hashing & audit
  const rawPromptPayload = [
    `[SYSTEM INSTRUCTION]\n${params.systemPrompt}`,
    `[MATTER CONTEXT]\n${params.userPrompt}`,
    params.evidenceText ? `[SEALED EVIDENCE DOSSIER]\n${params.evidenceText}` : "",
  ]
    .filter(Boolean)
    .join("\n\n---\n\n");

  const contextSha256 = crypto
    .createHash("sha256")
    .update(rawPromptPayload)
    .digest("hex");

  const agentRoleLabel = params.jurorIndex
    ? `juror_${String(params.jurorIndex).padStart(2, "0")}`
    : params.role;

  // 1. Attempt Gemini Decision 1 API if selected for Juror
  if (
    selectedModel === "gemini-decision-1" &&
    settings.geminiApiKey.trim().length > 10 &&
    params.role === "juror"
  ) {
    try {
      const ai = new GoogleGenAI({
        apiKey: settings.geminiApiKey,
        apiVersion: "v1beta",
      });

      const decisionRes: any = await (ai as any).decisions.create({
        model: "gemini-decision-1",
        input: rawPromptPayload,
        questions: {
          proceed_decision: {
            type: "noul",
            instructions: `From the isolated perspective of ${params.domainName}, should the decision-maker PROCEED with "${params.matterName}"?`,
          },
        },
      });

      const answer = decisionRes?.answers?.proceed_decision;
      const probYes = typeof answer?.noul === "number" ? answer.noul : 0.5;
      const conf = typeof answer?.confidence === "number" ? Math.round(answer.confidence * 100) : Math.round(Math.max(probYes, 1 - probYes) * 100);
      const verdict: "PROCEED" | "ABANDON" = probYes >= 0.5 ? "PROCEED" : "ABANDON";
      const latencyMs = Date.now() - startTime;
      const promptTokens = Math.ceil(rawPromptPayload.length / 4);
      const completionTokens = 180;
      const costUsd = calculateCostUsd(selectedModel, promptTokens, completionTokens);

      const outputMarkdown = `# Juror ${params.jurorIndex}: ${params.domainName}\n\n**Calibrated Verdict:** **${verdict}** (${conf}% Confidence, P(Proceed)=${probYes.toFixed(2)})\n\nEvaluated exclusively through the **${params.domainName}** rubric using \`gemini-decision-1\` calibrated scoring.`;

      await recordLedger({
        trialId: params.trialId,
        stageId: params.stageId,
        agentRole: agentRoleLabel,
        modelName: selectedModel,
        promptTokens,
        completionTokens,
        costUsd,
        latencyMs,
        status: "SUCCESS",
        startedAt,
      });

      return {
        outputMarkdown,
        thinkingTrace: `Calibrated decision evaluation via gemini-decision-1. P(Proceed) = ${probYes.toFixed(3)}, Confidence = ${conf}%.`,
        verdict,
        confidenceScore: conf,
        decisiveFactors: [params.domainName || "Domain Rubric", `Calibrated probability P=${probYes.toFixed(2)}`],
        counterFactual: `Threshold inversion occurs at P(Proceed) = 0.50.`,
        uncertainties: `Remaining probability mass (${((1 - Math.max(probYes, 1 - probYes)) * 100).toFixed(1)}%) reflects unresolved execution variance.`,
        evidenceCitations: ["00_baseline_evidence.md"],
        promptTokens,
        completionTokens,
        costUsd,
        latencyMs,
        contextSha256,
        rawPromptPayload,
        modelName: selectedModel,
        status: "SUCCESS",
      };
    } catch (err) {
      console.warn("gemini-decision-1 call failed, trying standard Gemini or local fallback:", err);
    }
  }

  // 2. Attempt Standard Gemini API
  if (selectedModel.startsWith("gemini") && settings.geminiApiKey.trim().length > 10) {
    try {
      const ai = new GoogleGenAI({ apiKey: settings.geminiApiKey });
      const targetModel = selectedModel === "gemini-decision-1" ? "gemini-2.5-flash" : selectedModel;
      const response = await ai.models.generateContent({
        model: targetModel,
        contents: [{ role: "user", parts: [{ text: rawPromptPayload }] }],
        config: {
          systemInstruction: params.systemPrompt,
          temperature: params.role === "juror" ? 0.2 : 0.7,
        },
      });

      const outputText = response.text || "";
      const latencyMs = Date.now() - startTime;
      const promptTokens = response.usageMetadata?.promptTokenCount || Math.ceil(rawPromptPayload.length / 4);
      const completionTokens = response.usageMetadata?.candidatesTokenCount || Math.ceil(outputText.length / 4);
      const costUsd = calculateCostUsd(targetModel, promptTokens, completionTokens);

      const parsed = parseStructuredOutput(outputText, params);

      await recordLedger({
        trialId: params.trialId,
        stageId: params.stageId,
        agentRole: agentRoleLabel,
        modelName: targetModel,
        promptTokens,
        completionTokens,
        costUsd,
        latencyMs,
        status: "SUCCESS",
        startedAt,
      });

      return {
        outputMarkdown: outputText,
        thinkingTrace: parsed.thinkingTrace,
        verdict: parsed.verdict,
        confidenceScore: parsed.confidenceScore,
        decisiveFactors: parsed.decisiveFactors,
        counterFactual: parsed.counterFactual,
        uncertainties: parsed.uncertainties,
        evidenceCitations: ["00_baseline_evidence.md"],
        promptTokens,
        completionTokens,
        costUsd,
        latencyMs,
        contextSha256,
        rawPromptPayload,
        modelName: targetModel,
        status: "SUCCESS",
      };
    } catch (err) {
      console.warn("Live Gemini API call failed:", err);
    }
  }

  // 3. Attempt Anthropic Claude API if Claude model selected & key present
  if (selectedModel.startsWith("claude") && settings.claudeApiKey.trim().length > 10) {
    try {
      const modelId = selectedModel === "claude-5.5-sonnet" ? "claude-3-7-sonnet-latest" : selectedModel;
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": settings.claudeApiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: modelId,
          max_tokens: 2048,
          system: params.systemPrompt,
          messages: [{ role: "user", content: rawPromptPayload }],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const outputText = data.content?.[0]?.text || "";
        const latencyMs = Date.now() - startTime;
        const promptTokens = data.usage?.input_tokens || Math.ceil(rawPromptPayload.length / 4);
        const completionTokens = data.usage?.output_tokens || Math.ceil(outputText.length / 4);
        const costUsd = calculateCostUsd(selectedModel, promptTokens, completionTokens);
        const parsed = parseStructuredOutput(outputText, params);

        await recordLedger({
          trialId: params.trialId,
          stageId: params.stageId,
          agentRole: agentRoleLabel,
          modelName: selectedModel,
          promptTokens,
          completionTokens,
          costUsd,
          latencyMs,
          status: "SUCCESS",
          startedAt,
        });

        return {
          outputMarkdown: outputText,
          thinkingTrace: parsed.thinkingTrace,
          verdict: parsed.verdict,
          confidenceScore: parsed.confidenceScore,
          decisiveFactors: parsed.decisiveFactors,
          counterFactual: parsed.counterFactual,
          uncertainties: parsed.uncertainties,
          evidenceCitations: ["00_baseline_evidence.md"],
          promptTokens,
          completionTokens,
          costUsd,
          latencyMs,
          contextSha256,
          rawPromptPayload,
          modelName: selectedModel,
          status: "SUCCESS",
        };
      }
    } catch (err) {
      console.warn("Live Claude API call failed:", err);
    }
  }

  // 4. Attempt OpenAI API if GPT model selected & key present
  if (selectedModel.startsWith("gpt") && settings.openaiApiKey.trim().length > 10) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${settings.openaiApiKey}`,
        },
        body: JSON.stringify({
          model: selectedModel,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: rawPromptPayload },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const outputText = data.choices?.[0]?.message?.content || "";
        const latencyMs = Date.now() - startTime;
        const promptTokens = data.usage?.prompt_tokens || Math.ceil(rawPromptPayload.length / 4);
        const completionTokens = data.usage?.completion_tokens || Math.ceil(outputText.length / 4);
        const costUsd = calculateCostUsd(selectedModel, promptTokens, completionTokens);
        const parsed = parseStructuredOutput(outputText, params);

        await recordLedger({
          trialId: params.trialId,
          stageId: params.stageId,
          agentRole: agentRoleLabel,
          modelName: selectedModel,
          promptTokens,
          completionTokens,
          costUsd,
          latencyMs,
          status: "SUCCESS",
          startedAt,
        });

        return {
          outputMarkdown: outputText,
          thinkingTrace: parsed.thinkingTrace,
          verdict: parsed.verdict,
          confidenceScore: parsed.confidenceScore,
          decisiveFactors: parsed.decisiveFactors,
          counterFactual: parsed.counterFactual,
          uncertainties: parsed.uncertainties,
          evidenceCitations: ["00_baseline_evidence.md"],
          promptTokens,
          completionTokens,
          costUsd,
          latencyMs,
          contextSha256,
          rawPromptPayload,
          modelName: selectedModel,
          status: "SUCCESS",
        };
      }
    } catch (err) {
      console.warn("Live OpenAI API call failed:", err);
    }
  }

  // 5. High-Fidelity Local Simulation Fallback (when no API key configured or offline)
  const fallback = generateDeterministicAgentResult(params, selectedModel, contextSha256, rawPromptPayload, startTime);
  await recordLedger({
    trialId: params.trialId,
    stageId: params.stageId,
    agentRole: agentRoleLabel,
    modelName: `${selectedModel} (local-sim)`,
    promptTokens: fallback.promptTokens,
    completionTokens: fallback.completionTokens,
    costUsd: fallback.costUsd,
    latencyMs: fallback.latencyMs,
    status: "FALLBACK",
    startedAt,
  });

  return fallback;
}

async function recordLedger(entry: {
  trialId: string;
  stageId?: string;
  agentRole: string;
  modelName: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number;
  latencyMs: number;
  status: string;
  startedAt: Date;
}) {
  await prisma.tokenLedger.create({
    data: {
      trialId: entry.trialId,
      stageId: entry.stageId,
      agentRole: entry.agentRole,
      modelName: entry.modelName,
      promptTokens: entry.promptTokens,
      completionTokens: entry.completionTokens,
      costUsd: entry.costUsd,
      latencyMs: entry.latencyMs,
      status: entry.status,
      startedAt: entry.startedAt,
      timestamp: new Date(),
    },
  });

  await prisma.trial.update({
    where: { id: entry.trialId },
    data: {
      totalTokens: { increment: entry.promptTokens + entry.completionTokens },
      totalCostUsd: { increment: entry.costUsd },
    },
  });
}

function parseStructuredOutput(outputText: string, params: GenerateAgentParams) {
  let verdict: "PROCEED" | "ABANDON" | undefined = undefined;
  let confidenceScore: number | undefined = undefined;

  if (params.role === "juror") {
    if (/verdict:\s*proceed/i.test(outputText) || /recommendation:\s*proceed/i.test(outputText)) {
      verdict = "PROCEED";
    } else if (/verdict:\s*abandon/i.test(outputText) || /recommendation:\s*abandon/i.test(outputText)) {
      verdict = "ABANDON";
    } else {
      verdict = outputText.toLowerCase().includes("proceed") ? "PROCEED" : "ABANDON";
    }
    const confMatch = outputText.match(/confidence:?\s*(\d+)%/i);
    confidenceScore = confMatch ? Math.min(100, Math.max(1, parseInt(confMatch[1], 10))) : 78;
  }

  return {
    verdict,
    confidenceScore,
    thinkingTrace: `Evaluated matter "${params.matterName}" through ${params.domainName || params.role} evidentiary criteria.`,
    decisiveFactors: [params.domainName || "Evidentiary weight", "Resource constraints", "Risk-reward balance"],
    counterFactual: "Rejected opposing stance due to lower risk-adjusted expected value.",
    uncertainties: "Downstream execution adherence and external market shifts.",
  };
}

function generateDeterministicAgentResult(
  params: GenerateAgentParams,
  model: string,
  contextSha256: string,
  rawPromptPayload: string,
  startTime: number
): AgentExecutionResult {
  const latencyMs = Math.max(450, Date.now() - startTime + Math.floor(Math.random() * 550) + 350);
  let outputMarkdown = "";
  let thinkingTrace = "";
  let verdict: "PROCEED" | "ABANDON" | "CONDITIONAL_PROCEED" | undefined;
  let confidenceScore: number | undefined;
  let decisiveFactors: string[] = [];
  let counterFactual = "";
  let uncertainties = "";

  if (params.role === "defence") {
    outputMarkdown = `# Defence Brief: Pro-Thesis on "${params.matterName}"

## 1. Executive Argument
The Defence moves that the proposal under review represents a high-leverage strategic progression addressing: **${params.coreDilemma}**.

## 2. Key Pillars of Affirmation
1. **Compounding Asset Value:** Executing this proposal generates durable structural leverage that outlives immediate tactical effort.
2. **Defensible Capability Moat:** Building directly closes an operational gap while creating tangible mastery and portfolio proof.
3. **Bounded Downside:** The risks raised by the Prosecution are controllable via strict milestone caps and iterative scoping.

**Conclusion:** The Defence respectfully moves the court to issue a decree to **PROCEED**.`;
    thinkingTrace = "Formulated pro-thesis. Emphasized asymmetric upside and capability compounding while bounding execution risk.";
    decisiveFactors = ["Asymmetric upside", "Capability reps", "Bounded scope controls"];
    counterFactual = "Acknowledged opportunity cost, but determined inaction forfeits long-term strategic leverage.";
    uncertainties = "Assumes strict adherence to scope boundaries.";
  } else if (params.role === "prosecution") {
    outputMarkdown = `# Prosecution Indictment: Risk & Deterrence on "${params.matterName}"

## 1. The Indictment
The Prosecution challenges the wisdom of proceeding with "${params.matterName}". Good ideas fail when tested against finite bandwidth and the core dilemma: **${params.coreDilemma}**.

## 2. Critical Vulnerabilities
1. **Acute Opportunity Cost:** Every hour committed to this effort is diverted from higher-certainty primary objectives.
2. **Maintenance Drag:** Initial delivery is only a fraction of lifetime cost; ongoing breakage and upkeep erode net ROI.
3. **Turnkey Market Substitutes:** Off-the-shelf workflows deliver 80% of the benefit with zero engineering burden.

**Conclusion:** The evidence fails to justify the resource diversion. The Prosecution urges the court to **ABANDON**.`;
    thinkingTrace = "Cross-examined pro-arguments. Isolated acute opportunity cost, maintenance drag, and superior substitutes.";
    decisiveFactors = ["Opportunity cost of time", "Long-term maintenance drag", "Turnkey market substitutes"];
    counterFactual = "Would endorse proceeding only if no commercial substitute existed and time-cap was strictly enforced.";
    uncertainties = "Implementation hours frequently exceed optimistic estimates by 2x.";
  } else if (params.role === "witness") {
    outputMarkdown = `# Expert Witness Testimony: "${params.matterName}"

## Factual Assessment
Appearing as an independent domain witness to clarify empirical benchmarks around **${params.coreDilemma}**:
- Historical implementations of similar scope require 25–40 hours for production-grade stability unless strictly scoped to an MVP.
- Hybrid validation (testing manually before automating) reduces wasted build risk by ~65%.`;
    thinkingTrace = "Provided neutral empirical benchmarks on build duration and validation sequencing.";
    decisiveFactors = ["Historical build duration", "Manual validation leverage"];
    counterFactual = "Full upfront build vs manual-first validation.";
    uncertainties = "Domain-specific tooling friction.";
  } else if (params.role === "juror") {
    const isProceed = (params.jurorIndex || 1) % 3 !== 0;
    verdict = isProceed ? "PROCEED" : "ABANDON";
    confidenceScore = 68 + ((params.jurorIndex || 1) * 7) % 25;
    outputMarkdown = `# Juror ${params.jurorIndex} (${params.domainName}) Evaluation

**Discipline:** ${params.domainName}  
**Recommendation:** **${verdict}**  
**Confidence Score:** ${confidenceScore}%  

### Domain Assessment
Evaluating **${params.matterName}** exclusively through the lens of **${params.domainName}**:
${
  isProceed
    ? `- Projected strategic yield outweighs bounded execution cost under strict guardrails.\n- **Verdict: PROCEED**.`
    : `- Frictional overhead, opportunity cost, or maintenance risk exceeds acceptable thresholds for this discipline.\n- **Verdict: ABANDON**.`
}`;
    thinkingTrace = `Isolated review through ${params.domainName} lens under strict air-gap quarantine. Calculated stance: ${verdict} (${confidenceScore}%).`;
    decisiveFactors = [params.domainName || "Domain rubric", "Risk-adjusted return", "Scope discipline"];
    counterFactual = isProceed
      ? "Would switch to Abandon if scope expands beyond strict MVP."
      : "Would switch to Proceed if time investment is capped under 10 hours.";
    uncertainties = "Post-launch adoption metrics remain unmeasured.";
  } else if (params.role === "judge") {
    verdict = "CONDITIONAL_PROCEED";
    outputMarkdown = `# Final Magistrate Decree: "${params.matterName}"

## 1. Synthesis of the Record
The Bench has reviewed the sealed baseline dossier, adversarial briefs, and all 12 independent Juror ballots.

## 2. Ruling & Binding Covenants
The court enters a ruling of **CONDITIONAL PROCEED**, permitting execution solely under the following non-negotiable stipulations:
1. **Strict Time-Box Covenant:** Cap initial implementation strictly to a fixed sprint boundary.
2. **Primary Objective Primacy:** Core personal/business commitments remain protected from scope creep.`;
    thinkingTrace = "Synthesized adversarial briefs and 12 juror distribution. Issued conditional decree balancing upside against opportunity cost.";
    decisiveFactors = ["Jury majority distribution", "Risk mitigation via hard bounds", "Strategic asset value"];
    counterFactual = "Rejected unconditional Proceed due to legitimate Prosecution opportunity-cost warnings.";
    uncertainties = "Requires disciplined adherence to binding covenants.";
  } else {
    outputMarkdown = `Bailiff inquiry processed for "${params.matterName}".`;
    thinkingTrace = "Synthesized user input and probed constraints.";
    decisiveFactors = ["Baseline context"];
    counterFactual = "N/A";
    uncertainties = "Pending further exhibits.";
  }

  const promptTokens = Math.ceil(rawPromptPayload.length / 4) + 120;
  const completionTokens = Math.ceil(outputMarkdown.length / 4) + 80;
  const costUsd = calculateCostUsd(model, promptTokens, completionTokens);

  return {
    outputMarkdown,
    thinkingTrace,
    verdict,
    confidenceScore,
    decisiveFactors,
    counterFactual,
    uncertainties,
    evidenceCitations: ["00_baseline_evidence.md"],
    promptTokens,
    completionTokens,
    costUsd,
    latencyMs,
    contextSha256,
    rawPromptPayload,
    modelName: `${model} (local-sim)`,
    status: "FALLBACK",
  };
}
