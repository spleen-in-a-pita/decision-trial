import { EventEmitter } from "events";
import { prisma } from "./prisma";
import { executeAgent } from "./llm-gateway";
import { getCourtSettings } from "./settings";
import { rebuildBaselineDossier } from "./dossier";

const globalForEngine = globalThis as unknown as {
  trialEvents?: EventEmitter;
  runningTrials?: Set<string>;
  recoveryDone?: boolean;
};

export const trialEvents =
  globalForEngine.trialEvents ?? new EventEmitter();
globalForEngine.trialEvents = trialEvents;
trialEvents.setMaxListeners(50);

const runningTrials = globalForEngine.runningTrials ?? new Set<string>();
globalForEngine.runningTrials = runningTrials;

export function emitTrialEvent(trialId: string, event: { type: string; message: string; step?: number; data?: any }) {
  trialEvents.emit(`trial:${trialId}`, {
    ...event,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Automatically recovers any ACTIVE trials whose execution was interrupted
 * by a server restart or crash. Safe to call multiple times; sweeps once per boot.
 */
export async function ensureRecoverySweep() {
  if (globalForEngine.recoveryDone) return;
  globalForEngine.recoveryDone = true;

  try {
    // Reset stale RUNNING tasks/stages left over from previous process crash
    await prisma.workerTask.updateMany({
      where: { status: "ACTIVE" },
      data: { status: "QUEUED" },
    });

    await prisma.trialStage.updateMany({
      where: { status: "RUNNING" },
      data: { status: "PENDING" },
    });

    const interruptedTrials = await prisma.trial.findMany({
      where: { status: "ACTIVE" },
      select: { id: true, caseNumber: true },
    });

    for (const t of interruptedTrials) {
      console.log(`[Auto-Recovery] Resuming interrupted trial ${t.caseNumber} (${t.id})`);
      startTrialBackgroundRunner(t.id);
    }
  } catch (err) {
    console.error("[Auto-Recovery] Sweep failed:", err);
  }
}

export function startTrialBackgroundRunner(trialId: string) {
  if (runningTrials.has(trialId)) return;
  runningTrials.add(trialId);

  // Run detached in background
  runTrialPipeline(trialId)
    .catch((err) => {
      console.error(`[WorkerEngine] Pipeline error on trial ${trialId}:`, err);
      emitTrialEvent(trialId, { type: "ERROR", message: err?.message || "Pipeline halted due to unexpected error." });
    })
    .finally(() => {
      runningTrials.delete(trialId);
    });
}

async function runWithRetry<T>(
  trialId: string,
  taskType: string,
  payload: Record<string, any>,
  fn: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  const task = await prisma.workerTask.create({
    data: {
      trialId,
      taskType,
      payload: JSON.stringify(payload),
      status: "ACTIVE",
      maxRetries,
    },
  });

  let attempt = 0;
  while (true) {
    try {
      const res = await fn();
      await prisma.workerTask.update({
        where: { id: task.id },
        data: { status: "COMPLETED" },
      });
      return res;
    } catch (err: any) {
      attempt++;
      if (attempt >= maxRetries) {
        await prisma.workerTask.update({
          where: { id: task.id },
          data: { status: "FAILED", retryCount: attempt, lastError: String(err?.message || err) },
        });
        throw err;
      }
      await prisma.workerTask.update({
        where: { id: task.id },
        data: { retryCount: attempt, lastError: String(err?.message || err) },
      });
      const backoffMs = 500 * Math.pow(2, attempt);
      emitTrialEvent(trialId, {
        type: "RETRY",
        message: `Task ${taskType} retrying (${attempt}/${maxRetries}) in ${backoffMs}ms...`,
      });
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
}

async function runTrialPipeline(trialId: string) {
  const settings = await getCourtSettings();

  let trial = await prisma.trial.findUnique({
    where: { id: trialId },
    include: {
      stages: { orderBy: { stepOrder: "asc" } },
      jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
    },
  });

  if (!trial || trial.status !== "ACTIVE") return;

  // Ensure baseline dossier is built
  const baselineText = trial.baselineDossier || (await rebuildBaselineDossier(trialId));

  emitTrialEvent(trialId, {
    type: "TRIAL_STARTED",
    message: `Court called to order for ${trial.caseNumber}. Executing ${trial.stages.length} dynamic stages.`,
  });

  for (const stage of trial.stages) {
    // Skip already completed stages (crash recovery!)
    if (stage.status === "COMPLETED") continue;

    // Reload trial to check budget cap & status
    trial = await prisma.trial.findUnique({
      where: { id: trialId },
      include: {
        stages: { orderBy: { stepOrder: "asc" } },
        jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
      },
    });
    if (!trial || trial.status !== "ACTIVE") return;

    if (trial.totalCostUsd >= trial.budgetCapUsd) {
      emitTrialEvent(trialId, {
        type: "BUDGET_PAUSED",
        message: `Budget cap ($${trial.budgetCapUsd.toFixed(2)}) reached at $${trial.totalCostUsd.toFixed(4)}. Raise cap to resume.`,
      });
      return;
    }

    // Update currentStep and mark stage RUNNING
    await prisma.trial.update({
      where: { id: trialId },
      data: { currentStep: stage.stepOrder },
    });
    await prisma.trialStage.update({
      where: { id: stage.id },
      data: { status: "RUNNING", startedAt: new Date() },
    });

    emitTrialEvent(trialId, {
      type: "STAGE_STARTED",
      step: stage.stepOrder,
      message: `Stage ${stage.stepOrder}: ${stage.displayName} started.`,
    });

    // Gather prior completed argument stages (strictly EXCLUDING juror outputs)
    const priorArguments = trial.stages
      .filter((s) => s.stepOrder < stage.stepOrder && s.agentRole !== "juror" && s.outputContent)
      .map((s) => `## ${s.displayName} (${s.agentRole.toUpperCase()})\n${s.outputContent}`)
      .join("\n\n---\n\n");

    const stageEvidenceContext = priorArguments
      ? `${baselineText}\n\n=== PRIOR COURT RECORD ===\n\n${priorArguments}`
      : baselineText;

    if (stage.agentRole === "defence" || stage.agentRole === "prosecution" || stage.agentRole === "witness") {
      const rolePrompts: Record<string, string> = {
        defence:
          "You are The Defence in a high-stakes decision trial. Grounded strictly in the baseline evidence and any prior record, argue rigorously why the decision-maker should PROCEED (or rebut challenges raised by Prosecution).",
        prosecution:
          "You are The Prosecution in a high-stakes decision trial. Cross-examine the proposal and Defence arguments with cold, empirical skepticism, exposing opportunity costs, hidden liabilities, and superior alternatives.",
        witness:
          "You are an independent Expert Witness called by the Bailiff to supply neutral empirical data, market benchmarks, and technical feasibility facts without advocacy bias.",
      };

      const res = await runWithRetry(
        trialId,
        `STAGE_${stage.stageKey}`,
        { stageId: stage.id, role: stage.agentRole },
        () =>
          executeAgent({
            trialId,
            stageId: stage.id,
            role: stage.agentRole as any,
            systemPrompt: rolePrompts[stage.agentRole],
            userPrompt: `Matter: "${trial!.matterName}"\nCore Dilemma: "${trial!.coreDilemma}"\nStage Objective: ${stage.displayName}`,
            matterName: trial!.matterName,
            coreDilemma: trial!.coreDilemma,
            evidenceText: stageEvidenceContext,
          })
      );

      await prisma.trialStage.update({
        where: { id: stage.id },
        data: {
          status: "COMPLETED",
          outputContent: res.outputMarkdown,
          executionMs: res.latencyMs,
          contextSha256: res.contextSha256,
          completedAt: new Date(),
        },
      });

      await prisma.agentReasoningTrace.create({
        data: {
          trialId,
          stageId: stage.id,
          agentRole: stage.agentRole,
          thinkingProcess: res.thinkingTrace,
          decisiveFactors: JSON.stringify(res.decisiveFactors),
          counterFactual: res.counterFactual,
          uncertainties: res.uncertainties,
          evidenceCitations: JSON.stringify(res.evidenceCitations),
          rawPromptPayload: res.rawPromptPayload,
          modelName: res.modelName,
        },
      });

      emitTrialEvent(trialId, {
        type: "STAGE_COMPLETED",
        step: stage.stepOrder,
        message: `${stage.displayName} filed (${res.promptTokens + res.completionTokens} tokens, $${res.costUsd.toFixed(4)}).`,
      });
    } else if (stage.agentRole === "juror") {
      // Run 12 isolated jurors in parallel batches respecting concurrency limit
      const pendingJurors = trial.jurorVerdicts.filter((j) => !j.verdict);
      const batchSize = settings.maxParallelJurors;

      for (let i = 0; i < pendingJurors.length; i += batchSize) {
        const batch = pendingJurors.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (juror) => {
            const res = await runWithRetry(
              trialId,
              `EVALUATE_JUROR_${juror.jurorIndex}`,
              { jurorId: juror.id, domain: juror.domainName },
              () =>
                executeAgent({
                  trialId,
                  stageId: stage.id,
                  role: "juror",
                  jurorIndex: juror.jurorIndex,
                  domainName: juror.domainName,
                  systemPrompt: `You are Juror #${juror.jurorIndex} representing the domain of "${juror.domainName}".
Evaluation Rubric: ${juror.rubricFocus}
CRITICAL AIR-GAP RULE: You are deliberating independently and blinded to all other jurors.
Deliver an explicit Recommendation (PROCEED or ABANDON) and a Confidence percentage (e.g., Confidence: 82%).`,
                  userPrompt: `Matter: "${trial!.matterName}"\nCore Dilemma: "${trial!.coreDilemma}"`,
                  matterName: trial!.matterName,
                  coreDilemma: trial!.coreDilemma,
                  // Strictly quarantined: ONLY baseline + non-juror arguments
                  evidenceText: stageEvidenceContext,
                })
            );

            await prisma.jurorVerdict.update({
              where: { id: juror.id },
              data: {
                verdict: res.verdict || "PROCEED",
                confidenceScore: res.confidenceScore || 75,
                reasoningMarkdown: res.outputMarkdown,
                contextSha256: res.contextSha256,
                sealed: false,
              },
            });

            await prisma.agentReasoningTrace.create({
              data: {
                trialId,
                stageId: stage.id,
                jurorVerdictId: juror.id,
                agentRole: `juror_${String(juror.jurorIndex).padStart(2, "0")}`,
                thinkingProcess: res.thinkingTrace,
                decisiveFactors: JSON.stringify(res.decisiveFactors),
                counterFactual: res.counterFactual,
                uncertainties: res.uncertainties,
                evidenceCitations: JSON.stringify(res.evidenceCitations),
                rawPromptPayload: res.rawPromptPayload,
                modelName: res.modelName,
              },
            });

            emitTrialEvent(trialId, {
              type: "JUROR_VOTED",
              step: stage.stepOrder,
              message: `Juror ${juror.jurorIndex} (${juror.domainName}) cast sealed vote: ${res.verdict} (${res.confidenceScore}%).`,
            });
          })
        );
      }

      await prisma.trialStage.update({
        where: { id: stage.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });

      emitTrialEvent(trialId, {
        type: "STAGE_COMPLETED",
        step: stage.stepOrder,
        message: "All 12 blind jurors have cast their ballots.",
      });
    } else if (stage.agentRole === "judge") {
      const jurors = await prisma.jurorVerdict.findMany({
        where: { trialId },
        orderBy: { jurorIndex: "asc" },
      });
      const proceedCount = jurors.filter((j) => j.verdict === "PROCEED").length;
      const abandonCount = jurors.filter((j) => j.verdict === "ABANDON").length;

      const jurySummary = jurors
        .map(
          (j) =>
            `- Juror ${j.jurorIndex} (${j.domainName}): **${j.verdict}** (${j.confidenceScore}%) — ${
              j.reasoningMarkdown?.slice(0, 260) || ""
            }`
        )
        .join("\n");

      const res = await runWithRetry(
        trialId,
        "STAGE_JUDGE_RULING",
        { stageId: stage.id },
        () =>
          executeAgent({
            trialId,
            stageId: stage.id,
            role: "judge",
            systemPrompt: `You are the High Magistrate of The Tribunal. Synthesize the complete evidentiary docket, adversarial briefs, and the 12-juror tally (${proceedCount} PROCEED vs ${abandonCount} ABANDON). Issue a definitive ruling (PROCEED, ABANDON, or CONDITIONAL_PROCEED) along with concrete binding stipulations.`,
            userPrompt: `Matter: "${trial!.matterName}"\nCore Dilemma: "${trial!.coreDilemma}"\n\n=== 12 JUROR BALLOTS ===\n${jurySummary}`,
            matterName: trial!.matterName,
            coreDilemma: trial!.coreDilemma,
            evidenceText: stageEvidenceContext,
          })
      );

      let finalVerdict = "CONDITIONAL_PROCEED";
      if (proceedCount >= 9) finalVerdict = "PROCEED";
      else if (abandonCount >= 8) finalVerdict = "ABANDON";
      else if (res.outputMarkdown.toUpperCase().includes("ABANDON") && abandonCount > proceedCount) finalVerdict = "ABANDON";

      await prisma.judgeRuling.upsert({
        where: { trialId },
        create: {
          trialId,
          stageId: stage.id,
          verdict: finalVerdict,
          proceedVotes: proceedCount,
          abandonVotes: abandonCount,
          decreeMarkdown: res.outputMarkdown,
          bindingConditions: JSON.stringify([
            "Adhere to strict milestone & timebox thresholds before expanding scope.",
            "Re-evaluate via Appeal Chamber if baseline constraints shift materially.",
          ]),
        },
        update: {
          verdict: finalVerdict,
          proceedVotes: proceedCount,
          abandonVotes: abandonCount,
          decreeMarkdown: res.outputMarkdown,
        },
      });

      await prisma.agentReasoningTrace.create({
        data: {
          trialId,
          stageId: stage.id,
          agentRole: "judge",
          thinkingProcess: res.thinkingTrace,
          decisiveFactors: JSON.stringify(res.decisiveFactors),
          counterFactual: res.counterFactual,
          uncertainties: res.uncertainties,
          evidenceCitations: JSON.stringify(res.evidenceCitations),
          rawPromptPayload: res.rawPromptPayload,
          modelName: res.modelName,
        },
      });

      await prisma.trialStage.update({
        where: { id: stage.id },
        data: {
          status: "COMPLETED",
          outputContent: res.outputMarkdown,
          executionMs: res.latencyMs,
          contextSha256: res.contextSha256,
          completedAt: new Date(),
        },
      });

      await prisma.trial.update({
        where: { id: trialId },
        data: { status: "CONCLUDED" },
      });

      emitTrialEvent(trialId, {
        type: "TRIAL_CONCLUDED",
        step: stage.stepOrder,
        message: `Final Magistrate Decree sealed: ${finalVerdict} (${proceedCount}-${abandonCount}).`,
        data: { verdict: finalVerdict },
      });
    }
  }
}
