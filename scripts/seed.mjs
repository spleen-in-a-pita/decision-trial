import { PrismaClient } from "@prisma/client";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const prisma = new PrismaClient();

function sha256(text) {
  return crypto.createHash("sha256").update(text).digest("hex");
}

async function main() {
  console.log("Seeding Decision Trial database with canonical cases...");

  await prisma.agentReasoningTrace.deleteMany({});
  await prisma.tokenLedger.deleteMany({});
  await prisma.judgeRuling.deleteMany({});
  await prisma.jurorVerdict.deleteMany({});
  await prisma.trialStage.deleteMany({});
  await prisma.intakeMessage.deleteMany({});
  await prisma.evidenceFile.deleteMany({});
  await prisma.workerTask.deleteMany({});
  await prisma.trial.deleteMany({});

  const trial1Dir = path.resolve(process.cwd(), "CareerOS_Training_Module/Trial");
  const retrialDir = path.resolve(process.cwd(), "CareerOS_Training_Module/Retrial");

  const getFile = (p) => {
    try {
      return fs.readFileSync(p, "utf-8");
    } catch {
      return "";
    }
  };

  const t1Evidence = getFile(path.join(trial1Dir, "00_baseline_evidence.md"));
  const t1Defence = getFile(path.join(trial1Dir, "01_defence_initial_argument.md"));
  const t1Prosecution = getFile(path.join(trial1Dir, "02_prosecution_argument.md"));
  const t1Rebuttal = getFile(path.join(trial1Dir, "03_defence_rebuttal.md"));
  const t1Judge = getFile(path.join(trial1Dir, "05_judge_final_ruling.md"));

  // 1. CASE 1: Original Trial (Concluded & Appealed)
  const case1 = await prisma.trial.create({
    data: {
      caseNumber: "CASE-2026-001",
      matterName: "CareerOS Training Module Scoping",
      coreDilemma: "Should Nadav design and implement the daily professional training module in CareerOS, or is it an acute opportunity cost while actively job searching?",
      status: "APPEALED",
      version: 1,
      currentStep: 5,
      isLatestRuling: false,
      baselineDossier: t1Evidence,
      totalTokens: 56960,
      totalCostUsd: 0.0643,
      budgetCapUsd: 2.0,
      createdAt: new Date(Date.now() - 5 * 86400 * 1000),
      updatedAt: new Date(Date.now() - 4 * 86400 * 1000),
    },
  });

  await prisma.evidenceFile.create({
    data: {
      trialId: case1.id,
      fileName: "00_baseline_evidence.md",
      filePath: "CareerOS_Training_Module/Trial/00_baseline_evidence.md",
      fileType: "markdown",
      byteSize: t1Evidence.length || 4012,
      summary: "Baseline Case Summary: Nadav, 20+ yr PM, unemployed, developing CareerOS desktop app. Proposal: build 2-5 min daily micro-learning module.",
    },
  });

  const stageDef1 = await prisma.trialStage.create({
    data: {
      trialId: case1.id,
      stepOrder: 1,
      stageKey: "defence_opening",
      displayName: "Defence Opening Brief",
      agentRole: "defence",
      status: "COMPLETED",
      outputContent: t1Defence,
      executionMs: 2450,
      contextSha256: sha256(t1Evidence + "defence"),
    },
  });

  const stagePros1 = await prisma.trialStage.create({
    data: {
      trialId: case1.id,
      stepOrder: 2,
      stageKey: "prosecution_indictment",
      displayName: "Prosecution Risk Indictment",
      agentRole: "prosecution",
      status: "COMPLETED",
      outputContent: t1Prosecution,
      executionMs: 2890,
      contextSha256: sha256(t1Evidence + t1Defence + "prosecution"),
    },
  });

  const stageRebut1 = await prisma.trialStage.create({
    data: {
      trialId: case1.id,
      stepOrder: 3,
      stageKey: "defence_rebuttal",
      displayName: "Defence Rebuttal",
      agentRole: "defence",
      status: "COMPLETED",
      outputContent: t1Rebuttal,
      executionMs: 1980,
      contextSha256: sha256(t1Evidence + t1Prosecution + "rebuttal"),
    },
  });

  const stageJury1 = await prisma.trialStage.create({
    data: {
      trialId: case1.id,
      stepOrder: 4,
      stageKey: "jury_deliberation",
      displayName: "12-Juror Blind Deliberation",
      agentRole: "juror",
      status: "COMPLETED",
      executionMs: 4820,
    },
  });

  const stageJudge1 = await prisma.trialStage.create({
    data: {
      trialId: case1.id,
      stepOrder: 5,
      stageKey: "judge_ruling",
      displayName: "Magistrate Final Ruling",
      agentRole: "judge",
      status: "COMPLETED",
      outputContent: t1Judge,
      executionMs: 3100,
      contextSha256: sha256(t1Judge),
    },
  });

  await prisma.agentReasoningTrace.createMany({
    data: [
      {
        trialId: case1.id,
        stageId: stageDef1.id,
        agentRole: "defence",
        thinkingProcess: "Framed module as both a retention flywheel and an active AI tooling classroom.",
        decisiveFactors: JSON.stringify(["Daily engagement habit", "Claude Code classroom", "Local SQLite footprint"]),
        counterFactual: "Acknowledged job-search time pressure but argued skill currency reinforces interview outcomes.",
        uncertainties: "Time-to-MVP could exceed estimate without strict boundaries.",
        rawPromptPayload: `[SYSTEM] You are The Defence.\n[EVIDENCE]\n${t1Evidence.slice(0, 600)}...`,
        modelName: "gemini-2.5-pro",
      },
      {
        trialId: case1.id,
        stageId: stagePros1.id,
        agentRole: "prosecution",
        thinkingProcess: "Focused relentlessly on acute unemployment opportunity cost and abundant substitutes.",
        decisiveFactors: JSON.stringify(["Active unemployment runway", "40+ hour build risk", "Existing newsletter substitutes"]),
        counterFactual: "Would concede only if capped below 10 hours with zero ongoing scraper maintenance.",
        uncertainties: "Exact daily retention lift unproven.",
        rawPromptPayload: `[SYSTEM] You are The Prosecution.\n[EVIDENCE]\n${t1Evidence.slice(0, 600)}...`,
        modelName: "gemini-2.5-pro",
      },
      {
        trialId: case1.id,
        stageId: stageJudge1.id,
        agentRole: "judge",
        thinkingProcess: "Weighed 6-6 jury split; prioritized immediate runway protection over speculative product feature.",
        decisiveFactors: JSON.stringify(["6-6 deadlock", "Severe opportunity cost", "High maintenance burden"]),
        counterFactual: "Would permit conditional proceed only with a strict time-box cap.",
        uncertainties: "None.",
        rawPromptPayload: `[SYSTEM] You are The High Magistrate.\n[RECORD] 6 Proceed / 6 Abandon`,
        modelName: "gemini-2.5-pro",
      },
    ],
  });

  const domains1 = [
    { num: 1, domain: "Financial & Resource ROI", file: "04_juror_01_financial_roi.md", verdict: "ABANDON", conf: 82.0 },
    { num: 2, domain: "Product Strategy & Scope", file: "04_juror_02_product_strategy.md", verdict: "PROCEED", conf: 74.0 },
    { num: 3, domain: "Senior PM Market Competency", file: "04_juror_03_senior_pm_market.md", verdict: "ABANDON", conf: 89.0 },
    { num: 4, domain: "Adult Learning & Pedagogy", file: "04_juror_04_pedagogy_learning.md", verdict: "PROCEED", conf: 68.0 },
    { num: 5, domain: "Behavioral Habits & Psychology", file: "04_juror_05_behavioral_habits.md", verdict: "PROCEED", conf: 84.0 },
    { num: 6, domain: "Engineering & Architecture", file: "04_juror_06_engineering_architecture.md", verdict: "PROCEED", conf: 72.0 },
    { num: 7, domain: "LLM Quality & Reliability", file: "04_juror_07_llm_reliability.md", verdict: "ABANDON", conf: 78.0 },
    { num: 8, domain: "UX & Interaction Friction", file: "04_juror_08_ux_friction.md", verdict: "PROCEED", conf: 76.0 },
    { num: 9, domain: "Opportunity Cost of Time", file: "04_juror_09_opportunity_cost.md", verdict: "ABANDON", conf: 95.0 },
    { num: 10, domain: "Classroom & Skill Reps", file: "04_juror_10_classroom_reps.md", verdict: "PROCEED", conf: 88.0 },
    { num: 11, domain: "Market Substitutes & Alts", file: "04_juror_11_market_substitutes.md", verdict: "ABANDON", conf: 76.0 },
    { num: 12, domain: "Technical Debt & Maint", file: "04_juror_12_technical_debt.md", verdict: "ABANDON", conf: 86.0 },
  ];

  for (const item of domains1) {
    const raw = getFile(path.join(trial1Dir, item.file));
    const isolatedPrompt = `[SYSTEM] Juror #${item.num} (${item.domain}) - AIR-GAPPED\n[EVIDENCE + DEFENCE + PROSECUTION ONLY — NO OTHER JUROR CONTEXT]`;
    const jv = await prisma.jurorVerdict.create({
      data: {
        trialId: case1.id,
        stageId: stageJury1.id,
        jurorIndex: item.num,
        domainName: item.domain,
        rubricFocus: `Evaluate matter impact strictly through ${item.domain} lens.`,
        verdict: item.verdict,
        confidenceScore: item.conf,
        reasoningMarkdown: raw || `Juror vote: ${item.verdict}`,
        contextSha256: sha256(isolatedPrompt + raw),
        sealed: false,
      },
    });

    await prisma.agentReasoningTrace.create({
      data: {
        trialId: case1.id,
        jurorVerdictId: jv.id,
        agentRole: `juror_${String(item.num).padStart(2, "0")}`,
        thinkingProcess: `Weighed empirical evidence against ${item.domain} trade-offs. Noted acute opportunity cost during active job search.`,
        decisiveFactors: JSON.stringify(["Unemployment runway", "Opportunity cost vs interview loops", "Maintenance drag"]),
        counterFactual: item.verdict === "ABANDON" ? "Would vote Proceed only if prototype time-box was under 10 hours." : "Acknowledged opportunity cost but prioritized retention loop.",
        uncertainties: "Exact daily active reading habit stickiness unverified without telemetry.",
        evidenceCitations: JSON.stringify(["00_baseline_evidence.md", "02_prosecution_argument.md"]),
        rawPromptPayload: isolatedPrompt,
        modelName: "gemini-decision-1",
      },
    });
  }

  await prisma.judgeRuling.create({
    data: {
      trialId: case1.id,
      stageId: stageJudge1.id,
      verdict: "ABANDON",
      proceedVotes: 6,
      abandonVotes: 6,
      decreeMarkdown: t1Judge || "# Magistrate Ruling: Matter Deadlocked 6-6. Recommendation: ABANDON due to acute opportunity cost.",
      bindingConditions: JSON.stringify(["Focus 100% on active interview prep and application pipelines."]),
    },
  });

  await prisma.tokenLedger.createMany({
    data: [
      { trialId: case1.id, stageId: stageDef1.id, agentRole: "defence", modelName: "gemini-2.5-pro", promptTokens: 3100, completionTokens: 1420, costUsd: 0.0109, latencyMs: 2450, status: "SUCCESS", startedAt: new Date(Date.now() - 5 * 86400 * 1000), timestamp: new Date(Date.now() - 5 * 86400 * 1000 + 2450) },
      { trialId: case1.id, stageId: stagePros1.id, agentRole: "prosecution", modelName: "gemini-2.5-pro", promptTokens: 4200, completionTokens: 1540, costUsd: 0.0129, latencyMs: 2890, status: "SUCCESS", startedAt: new Date(Date.now() - 5 * 86400 * 1000 + 3000), timestamp: new Date(Date.now() - 5 * 86400 * 1000 + 5890) },
      { trialId: case1.id, stageId: stageRebut1.id, agentRole: "defence", modelName: "gemini-2.5-pro", promptTokens: 5400, completionTokens: 1200, costUsd: 0.0127, latencyMs: 1980, status: "SUCCESS", startedAt: new Date(Date.now() - 5 * 86400 * 1000 + 6000), timestamp: new Date(Date.now() - 5 * 86400 * 1000 + 7980) },
      { trialId: case1.id, stageId: stageJury1.id, agentRole: "jury_box", modelName: "gemini-decision-1", promptTokens: 21500, completionTokens: 3800, costUsd: 0.0018, latencyMs: 4820, status: "SUCCESS", startedAt: new Date(Date.now() - 5 * 86400 * 1000 + 8200), timestamp: new Date(Date.now() - 5 * 86400 * 1000 + 13020) },
      { trialId: case1.id, stageId: stageJudge1.id, agentRole: "judge", modelName: "gemini-2.5-pro", promptTokens: 12400, completionTokens: 2100, costUsd: 0.0260, latencyMs: 3100, status: "SUCCESS", startedAt: new Date(Date.now() - 5 * 86400 * 1000 + 13500), timestamp: new Date(Date.now() - 5 * 86400 * 1000 + 16600) },
    ],
  });

  // 2. CASE 2: Appeal / Retrial (Overturned to CONDITIONAL_PROCEED!)
  const t2Evidence = getFile(path.join(retrialDir, "00_amended_baseline_evidence.md"));
  const t2Defence = getFile(path.join(retrialDir, "01_defence_retrial_argument.md"));
  const t2Prosecution = getFile(path.join(retrialDir, "02_prosecution_retrial_argument.md"));
  const t2Rebuttal = getFile(path.join(retrialDir, "03_defence_retrial_rebuttal.md"));
  const t2Judge = getFile(path.join(retrialDir, "05_judge_retrial_ruling.md"));

  const case2 = await prisma.trial.create({
    data: {
      caseNumber: "CASE-2026-002",
      matterName: "CareerOS Training Module Scoping (Appeal)",
      coreDilemma: "Should Nadav design and implement the Training module given amended terms: strict 15-hour prototype cap and job application primacy?",
      status: "CONCLUDED",
      version: 2,
      parentTrialId: case1.id,
      appealReason: "Amended thesis introducing strict time-boxing (15-hr hard cap) and positioning module as classroom vehicle for Claude Code mastery.",
      currentStep: 5,
      isLatestRuling: true,
      baselineDossier: t2Evidence,
      totalTokens: 48200,
      totalCostUsd: 0.0512,
      budgetCapUsd: 2.0,
      createdAt: new Date(Date.now() - 2 * 86400 * 1000),
      updatedAt: new Date(Date.now() - 1 * 86400 * 1000),
    },
  });

  const stageDef2 = await prisma.trialStage.create({
    data: {
      trialId: case2.id,
      stepOrder: 1,
      stageKey: "defence_opening",
      displayName: "Defence Retrial Argument",
      agentRole: "defence",
      status: "COMPLETED",
      outputContent: t2Defence,
      executionMs: 2100,
      contextSha256: sha256(t2Evidence + "def2"),
    },
  });

  const stagePros2 = await prisma.trialStage.create({
    data: {
      trialId: case2.id,
      stepOrder: 2,
      stageKey: "prosecution_indictment",
      displayName: "Prosecution Retrial Challenge",
      agentRole: "prosecution",
      status: "COMPLETED",
      outputContent: t2Prosecution,
      executionMs: 2300,
      contextSha256: sha256(t2Evidence + "pros2"),
    },
  });

  const stageRebut2 = await prisma.trialStage.create({
    data: {
      trialId: case2.id,
      stepOrder: 3,
      stageKey: "defence_rebuttal",
      displayName: "Defence Retrial Rebuttal",
      agentRole: "defence",
      status: "COMPLETED",
      outputContent: t2Rebuttal,
      executionMs: 1850,
      contextSha256: sha256(t2Evidence + "reb2"),
    },
  });

  const stageJury2 = await prisma.trialStage.create({
    data: {
      trialId: case2.id,
      stepOrder: 4,
      stageKey: "jury_deliberation",
      displayName: "12-Juror Deliberation (Appeal)",
      agentRole: "juror",
      status: "COMPLETED",
      executionMs: 4400,
    },
  });

  const stageJudge2 = await prisma.trialStage.create({
    data: {
      trialId: case2.id,
      stepOrder: 5,
      stageKey: "judge_ruling",
      displayName: "Magistrate Appeal Decree",
      agentRole: "judge",
      status: "COMPLETED",
      outputContent: t2Judge,
      executionMs: 2950,
      contextSha256: sha256(t2Judge),
    },
  });

  const retrialFiles = fs.existsSync(retrialDir) ? fs.readdirSync(retrialDir) : [];

  const domains2 = [
    { num: 1, domain: "Financial & Resource ROI", verdict: "PROCEED", conf: 81.0 },
    { num: 2, domain: "Lifelong Synergy", verdict: "PROCEED", conf: 88.0 },
    { num: 3, domain: "Senior PM Market Competency", verdict: "PROCEED", conf: 75.0 },
    { num: 4, domain: "Adult Learning & Pedagogy", verdict: "PROCEED", conf: 82.0 },
    { num: 5, domain: "Behavioral Habits & Psychology", verdict: "PROCEED", conf: 85.0 },
    { num: 6, domain: "Engineering & Architecture", verdict: "PROCEED", conf: 79.0 },
    { num: 7, domain: "LLM Quality & Reliability", verdict: "ABANDON", conf: 74.0 },
    { num: 8, domain: "UX & Interaction Ergonomics", verdict: "PROCEED", conf: 80.0 },
    { num: 9, domain: "Portfolio Signal", verdict: "PROCEED", conf: 86.0 },
    { num: 10, domain: "Content Depth vs Breadth", verdict: "PROCEED", conf: 72.0 },
    { num: 11, domain: "Market Substitutes & Alts", verdict: "ABANDON", conf: 78.0 },
    { num: 12, domain: "Technical Debt & Maint", verdict: "ABANDON", conf: 82.0 },
  ];

  for (const item of domains2) {
    const prefix = `04_juror_${String(item.num).padStart(2, "0")}_`;
    const matched = retrialFiles.find((f) => f.startsWith(prefix));
    const raw = matched ? getFile(path.join(retrialDir, matched)) : "";
    const isolatedPrompt = `[SYSTEM] Appeal Juror #${item.num} (${item.domain}) - AIR-GAPPED`;
    const jv = await prisma.jurorVerdict.create({
      data: {
        trialId: case2.id,
        stageId: stageJury2.id,
        jurorIndex: item.num,
        domainName: item.domain,
        rubricFocus: `Appeal review under amended 15-hr timebox and classroom mandate.`,
        verdict: item.verdict,
        confidenceScore: item.conf,
        reasoningMarkdown: raw || `Appeal Juror vote: ${item.verdict} (${item.conf}%)`,
        contextSha256: sha256(isolatedPrompt + item.verdict),
        sealed: false,
      },
    });

    await prisma.agentReasoningTrace.create({
      data: {
        trialId: case2.id,
        jurorVerdictId: jv.id,
        agentRole: `juror_${String(item.num).padStart(2, "0")}`,
        thinkingProcess: `Re-evaluated under 15-hr timebox constraint. The strict bound caps downside opportunity cost.`,
        decisiveFactors: JSON.stringify(["15-hour time box", "Portfolio asset value", "Classroom reps"]),
        counterFactual: "Maintained Abandon only on technical debt and scraper maintenance concerns.",
        uncertainties: "Execution discipline to adhere strictly to the 15-hour stop rule.",
        rawPromptPayload: isolatedPrompt,
        modelName: "gemini-decision-1",
      },
    });
  }

  await prisma.judgeRuling.create({
    data: {
      trialId: case2.id,
      stageId: stageJudge2.id,
      verdict: "CONDITIONAL_PROCEED",
      proceedVotes: 9,
      abandonVotes: 3,
      decreeMarkdown: t2Judge || "# Magistrate Decree: Appeal Sustained (9-3). VERDICT OVERTURNED to CONDITIONAL PROCEED.",
      bindingConditions: JSON.stringify([
        "Strict 15-Hour Hard Stop: Development ceases if MVP not completed within 15 recorded hours.",
        "Outbound Job Target Primacy: 5 tailored job applications per week take statutory priority over feature work.",
      ]),
    },
  });

  await prisma.tokenLedger.createMany({
    data: [
      { trialId: case2.id, stageId: stageDef2.id, agentRole: "defence", modelName: "gemini-2.5-pro", promptTokens: 2900, completionTokens: 1300, costUsd: 0.0101, latencyMs: 2100, status: "SUCCESS", startedAt: new Date(Date.now() - 2 * 86400 * 1000), timestamp: new Date(Date.now() - 2 * 86400 * 1000 + 2100) },
      { trialId: case2.id, stageId: stagePros2.id, agentRole: "prosecution", modelName: "gemini-2.5-pro", promptTokens: 3800, completionTokens: 1400, costUsd: 0.0117, latencyMs: 2300, status: "SUCCESS", startedAt: new Date(Date.now() - 2 * 86400 * 1000 + 2200), timestamp: new Date(Date.now() - 2 * 86400 * 1000 + 4500) },
      { trialId: case2.id, stageId: stageRebut2.id, agentRole: "defence", modelName: "gemini-2.5-pro", promptTokens: 4500, completionTokens: 1100, costUsd: 0.0111, latencyMs: 1850, status: "SUCCESS", startedAt: new Date(Date.now() - 2 * 86400 * 1000 + 4600), timestamp: new Date(Date.now() - 2 * 86400 * 1000 + 6450) },
      { trialId: case2.id, stageId: stageJury2.id, agentRole: "jury_box", modelName: "gemini-decision-1", promptTokens: 19800, completionTokens: 3200, costUsd: 0.0016, latencyMs: 4400, status: "SUCCESS", startedAt: new Date(Date.now() - 2 * 86400 * 1000 + 6600), timestamp: new Date(Date.now() - 2 * 86400 * 1000 + 11000) },
      { trialId: case2.id, stageId: stageJudge2.id, agentRole: "judge", modelName: "gemini-2.5-pro", promptTokens: 8400, completionTokens: 1800, costUsd: 0.0167, latencyMs: 2950, status: "SUCCESS", startedAt: new Date(Date.now() - 2 * 86400 * 1000 + 11200), timestamp: new Date(Date.now() - 2 * 86400 * 1000 + 14150) },
    ],
  });

  // 3. CASE 3: Active / In-Flight Trial (Paused mid-deliberation)
  const case3 = await prisma.trial.create({
    data: {
      caseNumber: "CASE-2026-003",
      matterName: "Migrate CareerOS to Tauri v2 from Electron",
      coreDilemma: "Should CareerOS be migrated to Tauri v2 (Rust backend) to reduce RAM usage and package size, or remain on Electron?",
      status: "ACTIVE",
      version: 1,
      currentStep: 4,
      isLatestRuling: true,
      baselineDossier: "# Baseline Evidence: Tauri v2 Migration\nEvaluating Electron vs Tauri v2 for local CareerOS desktop packaging.",
      totalTokens: 26400,
      totalCostUsd: 0.0294,
      budgetCapUsd: 2.0,
      createdAt: new Date(Date.now() - 4 * 3600 * 1000),
      updatedAt: new Date(Date.now() - 30 * 60 * 1000),
    },
  });

  await prisma.trialStage.createMany({
    data: [
      { trialId: case3.id, stepOrder: 1, stageKey: "defence_opening", displayName: "Defence Opening Argument", agentRole: "defence", status: "COMPLETED", outputContent: "Tauri v2 cuts RAM usage by 75% and reduces bundle size below 15MB.", executionMs: 1800 },
      { trialId: case3.id, stepOrder: 2, stageKey: "prosecution_indictment", displayName: "Prosecution Risk Indictment", agentRole: "prosecution", status: "COMPLETED", outputContent: "Rewriting Node IPC handlers in Rust introduces 2–3 weeks of migration drag with zero user-facing value.", executionMs: 2050 },
      { trialId: case3.id, stepOrder: 3, stageKey: "defence_rebuttal", displayName: "Defence Rebuttal", agentRole: "defence", status: "COMPLETED", outputContent: "Sidecar Node process preserves TypeScript backend while gaining lightweight webview shell.", executionMs: 1620 },
    ],
  });

  const stageJury3 = await prisma.trialStage.create({
    data: {
      trialId: case3.id,
      stepOrder: 4,
      stageKey: "jury_deliberation",
      displayName: "12-Juror Blind Deliberation",
      agentRole: "juror",
      status: "RUNNING",
    },
  });

  await prisma.trialStage.create({
    data: {
      trialId: case3.id,
      stepOrder: 5,
      stageKey: "judge_ruling",
      displayName: "Magistrate Final Decree",
      agentRole: "judge",
      status: "PENDING",
    },
  });

  const activeJurorDomains = [
    { num: 1, domain: "RAM & Binary Footprint", v: "PROCEED", conf: 92 },
    { num: 2, domain: "Rust Build Complexity", v: "ABANDON", conf: 85 },
    { num: 3, domain: "Migration Time (Days)", v: "ABANDON", conf: 78 },
    { num: 4, domain: "Security Model", v: "PROCEED", conf: 88 },
    { num: 5, domain: "Dev Velocity", v: "ABANDON", conf: 82 },
    { num: 6, domain: "Desktop Auto-Updates", v: "PROCEED", conf: 79 },
    { num: 7, domain: "Cross-Platform Support", v: "PROCEED", conf: 84 },
    { num: 8, domain: "Ecosystem Plugins", v: "PROCEED", conf: 70 },
    { num: 9, domain: "Opportunity Cost", v: null, conf: null },
    { num: 10, domain: "Classroom Reps (Rust)", v: null, conf: null },
    { num: 11, domain: "Local SQLite Bindings", v: null, conf: null },
    { num: 12, domain: "Long-term Maintenance", v: null, conf: null },
  ];

  for (const j of activeJurorDomains) {
    await prisma.jurorVerdict.create({
      data: {
        trialId: case3.id,
        stageId: stageJury3.id,
        jurorIndex: j.num,
        domainName: j.domain,
        rubricFocus: `Tauri v2 migration evaluation for ${j.domain}.`,
        verdict: j.v,
        confidenceScore: j.conf,
        reasoningMarkdown: j.v ? `Evaluated ${j.domain}: ${j.v} stance with ${j.conf}% confidence.` : null,
        contextSha256: j.v ? sha256(j.domain + j.v) : null,
        sealed: j.v === null,
      },
    });
  }

  // 4. CASE 4: A Draft in Intake
  const case4 = await prisma.trial.create({
    data: {
      caseNumber: "CASE-2026-004",
      matterName: "Incorporate Real-Time Voice Mock Interviews in CareerOS",
      coreDilemma: "Should CareerOS integrate the Gemini 3.8 Live bidirectional voice API for interactive job interview practice?",
      status: "INTAKE",
      version: 1,
      currentStep: 1,
      isLatestRuling: true,
      baselineDossier: "# Baseline Evidence Dossier: Voice Mock Interviews\nDraft in discovery intake.",
      totalTokens: 1200,
      totalCostUsd: 0.004,
      budgetCapUsd: 2.0,
      createdAt: new Date(Date.now() - 2 * 3600 * 1000),
      updatedAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
  });

  await prisma.intakeMessage.createMany({
    data: [
      {
        trialId: case4.id,
        sender: "bailiff",
        content: "Welcome to the Intake Chamber. I am the Bailiff. Please describe the core strategic proposal and key constraints.",
        timestamp: new Date(Date.now() - 2 * 3600 * 1000),
      },
      {
        trialId: case4.id,
        sender: "user",
        content: "I want to add real-time voice interview simulations using Gemini 3.8 Live API so users can rehearse behavioural and product sense questions with verbal feedback.",
        timestamp: new Date(Date.now() - 110 * 60 * 1000),
      },
      {
        trialId: case4.id,
        sender: "bailiff",
        content: "Understood. Two critical discovery questions: 1) What is your tolerance for latency and audio streaming failure rates on a desktop runtime? 2) Have you scoped the per-minute WebSocket audio API costs compared to text-based mock interviews?",
        timestamp: new Date(Date.now() - 105 * 60 * 1000),
      },
    ],
  });

  console.log("Database seeded successfully with 4 canonical cases!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
