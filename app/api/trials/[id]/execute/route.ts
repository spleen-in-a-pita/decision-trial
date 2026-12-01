import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { executeAgent } from "@/lib/llm-gateway";
import { rebuildBaselineDossier } from "@/lib/dossier";
import { startTrialBackgroundRunner } from "@/lib/worker-engine";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();
    const action = body.action;

    const trial = await prisma.trial.findUnique({
      where: { id },
      include: {
        evidenceFiles: true,
        intakeMessages: { orderBy: { timestamp: "asc" } },
        stages: { orderBy: { stepOrder: "asc" } },
        jurorVerdicts: { orderBy: { jurorIndex: "asc" } },
        judgeRuling: true,
      },
    });

    if (!trial) {
      return NextResponse.json({ error: "Trial not found" }, { status: 404 });
    }

    // -------------------------------------------------------------------------
    // 1. SEAL INTAKE AND DESIGN DYNAMIC TRIAL FLOW + TAILORED 12 JURORS
    // -------------------------------------------------------------------------
    if (action === "SEAL_INTAKE_AND_INIT_FLOW") {
      const dossier = await rebuildBaselineDossier(trial.id);

      // Re-design flow if none exists or forceRedesign requested
      if (trial.stages.length === 0 || body.forceRedesign) {
        await prisma.jurorVerdict.deleteMany({ where: { trialId: trial.id } });
        await prisma.trialStage.deleteMany({ where: { trialId: trial.id } });

        // Ask Bailiff to propose dynamic stages & 12 tailored jurors
        const bailiffDesign = await executeAgent({
          trialId: trial.id,
          role: "bailiff",
          systemPrompt: `You are The Bailiff designing an adversarial courtroom trial for "${trial.matterName}".
Return ONLY valid JSON matching this schema:
{
  "stages": [
    { "stageKey": "defence_opening", "displayName": "Defence Opening Brief", "agentRole": "defence", "description": "..." },
    ...
  ],
  "jurors": [
    { "domainName": "Short Title", "rubricFocus": "Specific criteria..." },
    ... (12 jurors total)
  ]
}
You may include optional custom stages like "expert_witness" (agentRole: "witness") if empirical validation is critical before jury deliberation. Always end with jury_deliberation (agentRole: "juror") and judge_ruling (agentRole: "judge").`,
          userPrompt: `Matter: "${trial.matterName}"\nDilemma: "${trial.coreDilemma}"`,
          matterName: trial.matterName,
          coreDilemma: trial.coreDilemma,
          evidenceText: dossier,
        });

        let proposedStages: Array<{ stageKey: string; displayName: string; agentRole: string; description?: string }> | null = null;
        let proposedJurors: Array<{ domainName: string; rubricFocus: string }> | null = null;

        try {
          const jsonMatch = bailiffDesign.outputMarkdown.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            if (Array.isArray(parsed.stages) && parsed.stages.length >= 3) {
              proposedStages = parsed.stages;
            }
            if (Array.isArray(parsed.jurors) && parsed.jurors.length === 12) {
              proposedJurors = parsed.jurors;
            }
          }
        } catch {
          // Use intelligent domain-aware fallback below
        }

        if (!proposedStages) {
          proposedStages = [
            {
              stageKey: "defence_opening",
              displayName: "Defence Opening Argument",
              agentRole: "defence",
              description: "Advocate presents primary pro-thesis grounded in baseline dossier.",
            },
            {
              stageKey: "prosecution_indictment",
              displayName: "Prosecution Cross-Examination",
              agentRole: "prosecution",
              description: "Prosecutor challenges assumptions, risks, and opportunity costs.",
            },
            {
              stageKey: "defence_rebuttal",
              displayName: "Defence Rebuttal",
              agentRole: "defence",
              description: "Defence answers prosecution challenges and proposes guardrails.",
            },
            {
              stageKey: "jury_deliberation",
              displayName: "12-Juror Blind Deliberation",
              agentRole: "juror",
              description: "12 isolated domain evaluators issue calibrated PROCEED/ABANDON ballots.",
            },
            {
              stageKey: "judge_ruling",
              displayName: "Magistrate Final Decree",
              agentRole: "judge",
              description: "Synthesizes record and jury distribution into binding ruling.",
            },
          ];
        }

        if (!proposedJurors) {
          proposedJurors = [
            { domainName: "Financial & Resource ROI", rubricFocus: "Evaluate direct financial cost, token/API burn, and expected return." },
            { domainName: "Strategic Alignment", rubricFocus: "Evaluate fit with core long-term mission vs feature creep." },
            { domainName: "Market & Signal Value", rubricFocus: "Assess external market competitiveness and differentiation." },
            { domainName: "Execution Feasibility", rubricFocus: "Assess complexity, timeline realism, and delivery risks." },
            { domainName: "Behavioral & User Adoption", rubricFocus: "Evaluate real-world habit formation and friction points." },
            { domainName: "Systems Architecture", rubricFocus: "Review technical soundness, modularity, and integration impact." },
            { domainName: "Reliability & Failure Modes", rubricFocus: "Identify edge cases, hallucinations, and operational fragility." },
            { domainName: "UX & Cognitive Ergonomics", rubricFocus: "Assess user clarity, workflow simplicity, and friction." },
            { domainName: "Opportunity Cost of Time", rubricFocus: "Compare hours required against highest-priority alternatives." },
            { domainName: "Learning & Skill Leverage", rubricFocus: "Measure transferable capabilities and asset compounding." },
            { domainName: "Market Substitutes", rubricFocus: "Compare build-vs-buy against existing commercial tools." },
            { domainName: "Long-Term Maintenance", rubricFocus: "Evaluate 12–24 month upkeep burden and technical debt." },
          ];
        }

        for (let i = 0; i < proposedStages.length; i++) {
          const st = proposedStages[i];
          await prisma.trialStage.create({
            data: {
              trialId: trial.id,
              stepOrder: i + 1,
              stageKey: st.stageKey,
              displayName: st.displayName,
              agentRole: st.agentRole,
              description: st.description || null,
              status: "PENDING",
            },
          });
        }

        const createdStages = await prisma.trialStage.findMany({ where: { trialId: trial.id } });
        const juryStage = createdStages.find((s) => s.agentRole === "juror") || createdStages[0];

        for (let i = 0; i < proposedJurors.length; i++) {
          const j = proposedJurors[i];
          await prisma.jurorVerdict.create({
            data: {
              trialId: trial.id,
              stageId: juryStage.id,
              jurorIndex: i + 1,
              domainName: j.domainName,
              rubricFocus: j.rubricFocus,
              sealed: true,
            },
          });
        }
      }

      await prisma.trial.update({
        where: { id: trial.id },
        data: { status: "FLOW_DESIGN" },
      });

      return NextResponse.json({ success: true, status: "FLOW_DESIGN" });
    }

    // -------------------------------------------------------------------------
    // 2. RETURN TO INTAKE (Reopens intake for adding context)
    // -------------------------------------------------------------------------
    if (action === "RETURN_TO_INTAKE") {
      if (trial.status === "ACTIVE" || trial.status === "CONCLUDED") {
        return NextResponse.json({ error: "Cannot return to intake once docket is sealed." }, { status: 400 });
      }
      await prisma.trial.update({
        where: { id: trial.id },
        data: { status: "INTAKE" },
      });
      return NextResponse.json({ success: true, status: "INTAKE" });
    }

    // -------------------------------------------------------------------------
    // 3. START TRIAL (Locks docket & triggers resilient background pipeline)
    // -------------------------------------------------------------------------
    if (action === "START_TRIAL") {
      await rebuildBaselineDossier(trial.id);
      await prisma.trial.update({
        where: { id: trial.id },
        data: {
          status: "ACTIVE",
          currentStep: 1,
        },
      });

      startTrialBackgroundRunner(trial.id);

      return NextResponse.json({ success: true, status: "ACTIVE", currentStep: 1 });
    }

    // -------------------------------------------------------------------------
    // 4. RESUME TRIAL (After server restart or budget cap increase)
    // -------------------------------------------------------------------------
    if (action === "RESUME_TRIAL") {
      if (trial.status !== "ACTIVE") {
        return NextResponse.json({ error: "Only active trials can be resumed." }, { status: 400 });
      }
      startTrialBackgroundRunner(trial.id);
      return NextResponse.json({ success: true, resumed: true });
    }

    // -------------------------------------------------------------------------
    // 5. APPEAL / RETRIAL (Creates linked appeal trial pre-populated from parent)
    // -------------------------------------------------------------------------
    if (action === "APPEAL_TRIAL") {
      const count = await prisma.trial.count();
      const caseNumber = `CASE-2026-${String(count + 1).padStart(3, "0")}`;

      await prisma.trial.update({
        where: { id: trial.id },
        data: {
          status: "APPEALED",
          isLatestRuling: false,
        },
      });

      const appealTrial = await prisma.trial.create({
        data: {
          caseNumber,
          matterName: body.matterName || `${trial.matterName} (Appeal)`,
          coreDilemma: body.amendedDilemma || trial.coreDilemma,
          status: body.goToIntake ? "INTAKE" : "FLOW_DESIGN",
          version: trial.version + 1,
          parentTrialId: trial.id,
          appealReason: body.appealReason || "Amended constraints and new evidence introduced for retrial.",
          isLatestRuling: true,
          budgetCapUsd: body.budgetCapUsd ? parseFloat(body.budgetCapUsd) : trial.budgetCapUsd,
        },
      });

      // Carry forward existing evidence files as references
      for (const ev of trial.evidenceFiles) {
        await prisma.evidenceFile.create({
          data: {
            trialId: appealTrial.id,
            fileName: ev.fileName,
            filePath: ev.filePath,
            fileType: ev.fileType,
            byteSize: ev.byteSize,
            summary: ev.summary,
          },
        });
      }

      // Carry forward intake context + add Appeal Grounds note
      await prisma.intakeMessage.create({
        data: {
          trialId: appealTrial.id,
          sender: "bailiff",
          content: `Appeal initiated from ${trial.caseNumber}. Original verdict was ${trial.judgeRuling?.verdict || "CONCLUDED"}.\n\n**Stated Appeal Grounds:** ${body.appealReason || "Amended evidence submitted."}\n\nYou may upload additional exhibits or proceed directly to Flow Design.`,
        },
      });

      // Clone stages
      for (const st of trial.stages) {
        await prisma.trialStage.create({
          data: {
            trialId: appealTrial.id,
            stepOrder: st.stepOrder,
            stageKey: st.stageKey,
            displayName: st.displayName,
            agentRole: st.agentRole,
            description: st.description,
            status: "PENDING",
          },
        });
      }

      // Clone jurors (or use custom edited juror list if passed)
      const appealStages = await prisma.trialStage.findMany({ where: { trialId: appealTrial.id } });
      const appealJuryStage = appealStages.find((s) => s.agentRole === "juror") || appealStages[0];

      const jurorList = Array.isArray(body.jurors) && body.jurors.length > 0 ? body.jurors : trial.jurorVerdicts;
      for (let i = 0; i < jurorList.length; i++) {
        const j = jurorList[i];
        await prisma.jurorVerdict.create({
          data: {
            trialId: appealTrial.id,
            stageId: appealJuryStage.id,
            jurorIndex: i + 1,
            domainName: j.domainName,
            rubricFocus: j.rubricFocus,
            sealed: true,
          },
        });
      }

      await rebuildBaselineDossier(appealTrial.id);

      return NextResponse.json({
        success: true,
        appealTrialId: appealTrial.id,
        status: appealTrial.status,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (error: any) {
    console.error("POST /api/trials/[id]/execute error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
