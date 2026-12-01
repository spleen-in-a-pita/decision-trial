import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureRecoverySweep } from "@/lib/worker-engine";
import { getCourtSettings } from "@/lib/settings";

export async function GET(req: NextRequest) {
  try {
    await ensureRecoverySweep();
    const settings = await getCourtSettings();

    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") || "25", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);
    const modelFilter = searchParams.get("model") || "ALL";
    const statusFilter = searchParams.get("status") || "ALL";
    const queryFilter = searchParams.get("q") || "";

    const allTrials = await prisma.trial.findMany({
      select: {
        id: true,
        status: true,
        totalTokens: true,
        totalCostUsd: true,
        createdAt: true,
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
      hasData: recentTrials.length > 0,
      trials: recentTrials.length,
      tokens: recentTrials.reduce((sum, t) => sum + t.totalTokens, 0),
      costUsd: Number(recentTrials.reduce((sum, t) => sum + t.totalCostUsd, 0).toFixed(4)),
    };

    // Token Ledger grouped by Model and Role
    const fullLedger = await prisma.tokenLedger.findMany({
      orderBy: { timestamp: "desc" },
    });

    const costByModel: Record<string, { tokens: number; costUsd: number; calls: number }> = {};
    const costByRole: Record<string, { tokens: number; costUsd: number; calls: number }> = {};

    for (const log of fullLedger) {
      if (!costByModel[log.modelName]) {
        costByModel[log.modelName] = { tokens: 0, costUsd: 0, calls: 0 };
      }
      costByModel[log.modelName].tokens += log.promptTokens + log.completionTokens;
      costByModel[log.modelName].costUsd += log.costUsd;
      costByModel[log.modelName].calls += 1;

      const roleBucket = log.agentRole.startsWith("juror") ? "jurors" : log.agentRole;
      if (!costByRole[roleBucket]) {
        costByRole[roleBucket] = { tokens: 0, costUsd: 0, calls: 0 };
      }
      costByRole[roleBucket].tokens += log.promptTokens + log.completionTokens;
      costByRole[roleBucket].costUsd += log.costUsd;
      costByRole[roleBucket].calls += 1;
    }

    const where: any = {};
    if (modelFilter !== "ALL") {
      where.modelName = modelFilter;
    }
    if (statusFilter !== "ALL") {
      where.status = statusFilter;
    }
    if (queryFilter.trim()) {
      where.OR = [
        { agentRole: { contains: queryFilter } },
        { modelName: { contains: queryFilter } },
        { trial: { caseNumber: { contains: queryFilter } } },
        { trial: { matterName: { contains: queryFilter } } },
      ];
    }

    const totalLogs = await prisma.tokenLedger.count({ where });
    const logs = await prisma.tokenLedger.findMany({
      where,
      skip: offset,
      take: limit,
      orderBy: { timestamp: "desc" },
      include: {
        trial: { select: { id: true, caseNumber: true, matterName: true } },
      },
    });

    const activeTasks = await prisma.workerTask.count({ where: { status: "ACTIVE" } });
    const queuedTasks = await prisma.workerTask.count({ where: { status: "QUEUED" } });
    const failedTasks = await prisma.workerTask.count({ where: { status: "FAILED" } });
    const completedTasks = await prisma.workerTask.count({ where: { status: "COMPLETED" } });

    return NextResponse.json({
      metrics: {
        lifetime: lifetimeStats,
        thirtyDays: thirtyDayStats,
        costByModel,
        costByRole,
      },
      workerHealth: {
        active: activeTasks,
        queued: queuedTasks,
        failed: failedTasks,
        completed: completedTasks,
        maxConcurrency: settings.maxParallelJurors,
        status: failedTasks > 0 ? "DEGRADED" : "HEALTHY",
      },
      modelsAvailable: Object.keys(costByModel),
      totalLogs,
      hasMoreLogs: offset + logs.length < totalLogs,
      logs,
    });
  } catch (error: any) {
    console.error("GET /api/observability error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
