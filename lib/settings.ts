import { prisma } from "./prisma";

export interface CourtSettings {
  geminiApiKey: string;
  claudeApiKey: string;
  openaiApiKey: string;
  modelBailiff: string;
  modelDefence: string;
  modelProsecution: string;
  modelWitness: string;
  modelJurors: string;
  modelJudge: string;
  defaultBudgetCap: number;
  maxParallelJurors: number;
}

export async function getCourtSettings(): Promise<CourtSettings> {
  const rows = await prisma.systemSetting.findMany();
  const map: Record<string, string> = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }

  return {
    geminiApiKey: map["GEMINI_API_KEY"] || process.env.GEMINI_API_KEY || "",
    claudeApiKey: map["ANTHROPIC_API_KEY"] || process.env.ANTHROPIC_API_KEY || "",
    openaiApiKey: map["OPENAI_API_KEY"] || process.env.OPENAI_API_KEY || "",
    modelBailiff: map["MODEL_BAILIFF"] || "gemini-2.5-pro",
    modelDefence: map["MODEL_DEFENCE"] || "gemini-2.5-pro",
    modelProsecution: map["MODEL_PROSECUTION"] || "gemini-2.5-pro",
    modelWitness: map["MODEL_WITNESS"] || "gemini-2.5-flash",
    modelJurors: map["MODEL_JURORS"] || "gemini-decision-1",
    modelJudge: map["MODEL_JUDGE"] || "gemini-2.5-pro",
    defaultBudgetCap: parseFloat(map["DEFAULT_BUDGET_CAP"] || "2.00") || 2.0,
    maxParallelJurors: Math.max(1, Math.min(12, parseInt(map["MAX_PARALLEL_JURORS"] || "4", 10) || 4)),
  };
}

export function getModelForRole(
  settings: CourtSettings,
  role: "bailiff" | "defence" | "prosecution" | "witness" | "juror" | "judge"
): string {
  switch (role) {
    case "bailiff":
      return settings.modelBailiff;
    case "defence":
      return settings.modelDefence;
    case "prosecution":
      return settings.modelProsecution;
    case "witness":
      return settings.modelWitness;
    case "juror":
      return settings.modelJurors;
    case "judge":
      return settings.modelJudge;
  }
}
