import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureRecoverySweep } from "@/lib/worker-engine";
import { rebuildBaselineDossier } from "@/lib/dossier";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureRecoverySweep();
    const { id } = await params;

    const trial = await prisma.trial.findUnique({
      where: { id },
      include: {
        evidenceFiles: { orderBy: { createdAt: "asc" } },
        intakeMessages: { orderBy: { timestamp: "asc" } },
        stages: {
          orderBy: { stepOrder: "asc" },
          include: {
            jurorVerdicts: {
              include: { reasoningTrace: true },
              orderBy: { jurorIndex: "asc" },
            },
            judgeRuling: true,
            reasoningLogs: true,
          },
        },
        jurorVerdicts: {
          include: { reasoningTrace: true },
          orderBy: { jurorIndex: "asc" },
        },
        judgeRuling: true,
        parentTrial: {
          include: {
            judgeRuling: true,
            jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
          },
        },
        childTrials: {
          include: {
            judgeRuling: true,
            jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
          },
        },
        tokenLedger: {
          orderBy: { timestamp: "asc" },
        },
        tasks: {
          orderBy: { createdAt: "desc" },
          take: 25,
        },
      },
    });

    if (!trial) {
      return NextResponse.json({ error: "Trial not found" }, { status: 404 });
    }

    return NextResponse.json(trial);
  } catch (error: any) {
    console.error("GET /api/trials/[id] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const updated = await prisma.trial.update({
      where: { id },
      data: {
        ...(body.matterName !== undefined && { matterName: body.matterName }),
        ...(body.coreDilemma !== undefined && { coreDilemma: body.coreDilemma }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.currentStep !== undefined && { currentStep: body.currentStep }),
        ...(body.budgetCapUsd !== undefined && { budgetCapUsd: parseFloat(body.budgetCapUsd) }),
        ...(body.appealReason !== undefined && { appealReason: body.appealReason }),
      },
    });

    if (body.matterName !== undefined || body.coreDilemma !== undefined || body.appealReason !== undefined) {
      await rebuildBaselineDossier(id);
    }

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PATCH /api/trials/[id] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const target = await prisma.trial.findUnique({ where: { id } });
    if (target?.parentTrialId) {
      // Restore parent's latest ruling status if appeal draft is scrapped
      await prisma.trial.update({
        where: { id: target.parentTrialId },
        data: { isLatestRuling: true, status: "CONCLUDED" },
      });
    }
    await prisma.trial.delete({
      where: { id },
    });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/trials/[id] error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
