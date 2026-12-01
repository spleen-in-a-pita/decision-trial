import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeAgent } from "@/lib/llm-gateway";
import { rebuildBaselineDossier } from "@/lib/dossier";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const userMessage = body.message;

    if (!userMessage || !userMessage.trim()) {
      return NextResponse.json({ error: "Message is required" }, { status: 400 });
    }

    const trial = await prisma.trial.findUnique({
      where: { id },
      include: {
        evidenceFiles: true,
        intakeMessages: { orderBy: { timestamp: "asc" } },
      },
    });

    if (!trial) {
      return NextResponse.json({ error: "Trial not found" }, { status: 404 });
    }

    // 1. Record User Message
    await prisma.intakeMessage.create({
      data: {
        trialId: id,
        sender: "user",
        content: userMessage,
      },
    });

    // 2. Rebuild live dossier with latest input
    const dossier = await rebuildBaselineDossier(id);

    // 3. Formulate Bailiff Discovery Response
    const historyText = trial.intakeMessages
      .map((m) => `${m.sender.toUpperCase()}: ${m.content}`)
      .join("\n");

    const systemPrompt = `You are The Bailiff, the neutral intake officer and investigative clerk of The Tribunal Courtroom.
Your objective is to conduct discovery with the matter owner to establish a rigorous, objective baseline case docket.
Matter: "${trial.matterName}"
Core Dilemma: "${trial.coreDilemma}"

Instructions:
1. Briefly acknowledge the new facts or constraints provided.
2. Ask sharp, targeted follow-up questions to uncover hidden trade-offs, resource constraints, timeline pressures, or alternatives.
3. Remain strictly neutral—do not advocate or judge.
4. Keep your response concise (under 150 words) and clearly formatted.`;

    const userPrompt = `Existing Discovery Transcript:\n${historyText}\n\nUSER'S LATEST STATEMENT:\n${userMessage}\n\nRespond as the Bailiff:`;

    const bailiffResult = await executeAgent({
      trialId: id,
      role: "bailiff",
      systemPrompt,
      userPrompt,
      matterName: trial.matterName,
      coreDilemma: trial.coreDilemma,
      evidenceText: dossier,
    });

    let responseText = bailiffResult.outputMarkdown;
    if (bailiffResult.status === "FALLBACK") {
      const turnCount = trial.intakeMessages.filter((m) => m.sender === "user").length + 1;
      const prompts = [
        `Noted and recorded in the baseline dossier for **"${trial.matterName}"**.\n\nTo help the Defence and Prosecution argue rigorously:\n1. What is your **hard ceiling** on time, budget, or runway for this decision?\n2. If this fails 3 months from now, what will the root cause most likely be?`,
        `Recorded. Let's clarify the competitive and operational baseline:\n1. What **existing alternative or substitute** could cover 70–80% of this goal without building from scratch?\n2. Are there non-negotiable deadlines or external stakeholders tied to this choice?`,
        `Excellent—these constraints give the court clear boundaries. One further check: are there any supporting documents, metrics, or prior notes you'd like to attach to the Evidence Locker on the left? Otherwise, feel free to add more details or click **"Proceed to Flow Design"** at any time.`,
      ];
      responseText = prompts[(turnCount - 1) % prompts.length];
    }

    const savedBailiffMessage = await prisma.intakeMessage.create({
      data: {
        trialId: id,
        sender: "bailiff",
        content: responseText,
      },
    });

    return NextResponse.json({
      message: savedBailiffMessage,
      baselineDossier: dossier,
      tokensSpent: bailiffResult.promptTokens + bailiffResult.completionTokens,
      costUsd: bailiffResult.costUsd,
    });
  } catch (error: any) {
    console.error("POST /api/trials/[id]/intake/chat error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
