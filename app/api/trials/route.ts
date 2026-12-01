import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureRecoverySweep } from "@/lib/worker-engine";
import { getCourtSettings } from "@/lib/settings";
import { rebuildBaselineDossier } from "@/lib/dossier";

export async function GET(req: NextRequest) {
  try {
    await ensureRecoverySweep();

    const { searchParams } = new URL(req.url);
    const query = searchParams.get("q") || "";
    const status = searchParams.get("status") || "ALL";
    const latestOnly = searchParams.get("latestOnly") === "true";

    // 1. Top Metrics Ribbon (Global DB State - Unaffected by search filter!)
    const allTrials = await prisma.trial.findMany({
      select: {
        id: true,
        status: true,
        totalTokens: true,
        totalCostUsd: true,
        parentTrialId: true,
        createdAt: true,
        judgeRuling: { select: { verdict: true } },
      },
    });

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400 * 1000);
    const recentTrials = allTrials.filter((t) => new Date(t.createdAt) >= thirtyDaysAgo);

    const lifetimeStats = {
      totalTrials: allTrials.length,
      totalTokens: allTrials.reduce((sum, t) => sum + t.totalTokens, 0),
      totalCostUsd: Number(allTrials.reduce((sum, t) => sum + t.totalCostUsd, 0).toFixed(4)),
    };

    const thirtyDayStats = {
      trials: recentTrials.length,
      tokens: recentTrials.reduce((sum, t) => sum + t.totalTokens, 0),
      costUsd: Number(recentTrials.reduce((sum, t) => sum + t.totalCostUsd, 0).toFixed(4)),
    };

    // Appeals Metrics
    const appealedOriginals = allTrials.filter((t) => t.status === "APPEALED");
    const totalAppeals = allTrials.filter((t) => t.parentTrialId !== null);

    let overturnedCount = 0;
    for (const appeal of totalAppeals) {
      if (appeal.parentTrialId) {
        const original = allTrials.find((t) => t.id === appeal.parentTrialId);
        if (
          original?.judgeRuling?.verdict &&
          appeal.judgeRuling?.verdict &&
          original.judgeRuling.verdict !== appeal.judgeRuling.verdict
        ) {
          overturnedCount++;
        }
      }
    }

    const appealsMetrics = {
      appealedRatePct:
        allTrials.length > 0 ? Math.round((appealedOriginals.length / allTrials.length) * 100) : 0,
      overturnRatePct:
        totalAppeals.length > 0 ? Math.round((overturnedCount / totalAppeals.length) * 100) : 0,
      totalAppeals: totalAppeals.length,
      overturnedCount,
    };

    // 2. Filter Trials for Cards
    const where: any = {};

    if (query.trim()) {
      where.OR = [
        { caseNumber: { contains: query } },
        { matterName: { contains: query } },
        { coreDilemma: { contains: query } },
      ];
    }

    if (status !== "ALL") {
      if (status === "DRAFT_INTAKE") {
        where.status = { in: ["DRAFT", "INTAKE", "FLOW_DESIGN"] };
      } else {
        where.status = status;
      }
    }

    if (latestOnly) {
      where.isLatestRuling = true;
    }

    const trials = await prisma.trial.findMany({
      where,
      include: {
        evidenceFiles: { select: { id: true, fileName: true, fileType: true, byteSize: true } },
        intakeMessages: { select: { id: true, sender: true } },
        judgeRuling: { select: { verdict: true, proceedVotes: true, abandonVotes: true } },
        jurorVerdicts: { select: { id: true, domainName: true, verdict: true, confidenceScore: true, sealed: true } },
        stages: {
          select: { id: true, stepOrder: true, displayName: true, status: true, agentRole: true },
          orderBy: { stepOrder: "asc" },
        },
      },
      orderBy: [{ updatedAt: "desc" }],
    });

    const statusPriority: Record<string, number> = {
      ACTIVE: 1,
      FLOW_DESIGN: 2,
      INTAKE: 2,
      DRAFT: 2,
      CONCLUDED: 3,
      APPEALED: 3,
    };

    trials.sort((a, b) => {
      const pA = statusPriority[a.status] || 4;
      const pB = statusPriority[b.status] || 4;
      if (pA !== pB) return pA - pB;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });

    return NextResponse.json({
      metrics: {
        lifetime: lifetimeStats,
        thirtyDays: thirtyDayStats,
        appeals: appealsMetrics,
      },
      trials,
    });
  } catch (error: any) {
    console.error("GET /api/trials error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const settings = await getCourtSettings();
    const matterName = body.matterName?.trim() || "Untitled Strategic Decision";
    const coreDilemma = body.coreDilemma?.trim() || "Should we proceed with this proposal?";

    const count = await prisma.trial.count();
    const caseNumber = `CASE-2026-${String(count + 1).padStart(3, "0")}`;

    const newTrial = await prisma.trial.create({
      data: {
        caseNumber,
        matterName,
        coreDilemma,
        status: "INTAKE",
        currentStep: 1,
        budgetCapUsd: body.budgetCapUsd ? parseFloat(body.budgetCapUsd) : settings.defaultBudgetCap,
      },
    });

    await prisma.intakeMessage.create({
      data: {
        trialId: newTrial.id,
        sender: "bailiff",
        content: `Welcome to the Intake Chamber for **${newTrial.caseNumber}**. I am the Bailiff. Please share context, constraints, timelines, or upload supporting documents on the left so I can assemble the baseline evidentiary dossier for **"${matterName}"**.`,
      },
    });

    await rebuildBaselineDossier(newTrial.id);

    return NextResponse.json(newTrial);
  } catch (error: any) {
    console.error("POST /api/trials error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
