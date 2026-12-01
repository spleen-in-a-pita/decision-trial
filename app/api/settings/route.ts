import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const settings = await prisma.systemSetting.findMany();
    const map: Record<string, string> = {};
    for (const s of settings) {
      map[s.key] = s.value;
    }

    return NextResponse.json({
      geminiApiKey: map["GEMINI_API_KEY"] ? "••••••••" : process.env.GEMINI_API_KEY ? "••••••••" : "",
      claudeApiKey: map["ANTHROPIC_API_KEY"] ? "••••••••" : process.env.ANTHROPIC_API_KEY ? "••••••••" : "",
      openaiApiKey: map["OPENAI_API_KEY"] ? "••••••••" : process.env.OPENAI_API_KEY ? "••••••••" : "",
      hasGeminiKey: Boolean(map["GEMINI_API_KEY"] || process.env.GEMINI_API_KEY),
      hasClaudeKey: Boolean(map["ANTHROPIC_API_KEY"] || process.env.ANTHROPIC_API_KEY),
      hasOpenaiKey: Boolean(map["OPENAI_API_KEY"] || process.env.OPENAI_API_KEY),
      modelBailiff: map["MODEL_BAILIFF"] || "gemini-2.5-pro",
      modelDefence: map["MODEL_DEFENCE"] || "gemini-2.5-pro",
      modelProsecution: map["MODEL_PROSECUTION"] || "gemini-2.5-pro",
      modelWitness: map["MODEL_WITNESS"] || "gemini-2.5-flash",
      modelJurors: map["MODEL_JURORS"] || "gemini-decision-1",
      modelJudge: map["MODEL_JUDGE"] || "gemini-2.5-pro",
      defaultBudgetCap: map["DEFAULT_BUDGET_CAP"] || "2.00",
      maxParallelJurors: map["MAX_PARALLEL_JURORS"] || "4",
    });
  } catch (error: any) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    const allowedKeys = [
      "GEMINI_API_KEY",
      "ANTHROPIC_API_KEY",
      "OPENAI_API_KEY",
      "MODEL_BAILIFF",
      "MODEL_DEFENCE",
      "MODEL_PROSECUTION",
      "MODEL_WITNESS",
      "MODEL_JURORS",
      "MODEL_JUDGE",
      "DEFAULT_BUDGET_CAP",
      "MAX_PARALLEL_JURORS",
    ];

    for (const key of allowedKeys) {
      if (body[key] !== undefined && body[key] !== "••••••••") {
        await prisma.systemSetting.upsert({
          where: { key },
          create: { key, value: String(body[key]) },
          update: { value: String(body[key]) },
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("POST /api/settings error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
