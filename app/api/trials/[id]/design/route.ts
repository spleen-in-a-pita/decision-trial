import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const trial = await prisma.trial.findUnique({ where: { id } });
    if (!trial) {
      return NextResponse.json({ error: "Trial not found" }, { status: 404 });
    }

    if (trial.status === "ACTIVE" || trial.status === "CONCLUDED") {
      return NextResponse.json(
        { error: "Trial docket is sealed and cannot be modified once active or concluded." },
        { status: 400 }
      );
    }

    // Update Budget Cap if provided
    if (body.budgetCapUsd !== undefined) {
      await prisma.trial.update({
        where: { id },
        data: { budgetCapUsd: parseFloat(body.budgetCapUsd) || 2.0 },
      });
    }

    // Update Stages if provided
    if (Array.isArray(body.stages)) {
      await prisma.trialStage.deleteMany({ where: { trialId: id } });
      for (let i = 0; i < body.stages.length; i++) {
        const st = body.stages[i];
        await prisma.trialStage.create({
          data: {
            trialId: id,
            stepOrder: i + 1,
            stageKey: st.stageKey || `custom_stage_${i + 1}`,
            displayName: st.displayName,
            agentRole: st.agentRole,
            description: st.description || null,
            status: "PENDING",
          },
        });
      }
    }

    // Update Jurors if provided
    if (Array.isArray(body.jurors)) {
      const stages = await prisma.trialStage.findMany({ where: { trialId: id } });
      const juryStage = stages.find((s) => s.agentRole === "juror") || stages[0];
      if (juryStage) {
        await prisma.jurorVerdict.deleteMany({ where: { trialId: id } });
        for (let i = 0; i < body.jurors.length; i++) {
          const j = body.jurors[i];
          await prisma.jurorVerdict.create({
            data: {
              trialId: id,
              stageId: juryStage.id,
              jurorIndex: i + 1,
              domainName: j.domainName,
              rubricFocus: j.rubricFocus,
              sealed: true,
            },
          });
        }
      }
    }

    const updated = await prisma.trial.findUnique({
      where: { id },
      include: {
        stages: { orderBy: { stepOrder: "asc" } },
        jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
      },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error("PUT /api/trials/[id]/design error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
