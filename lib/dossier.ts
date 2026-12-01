import { prisma } from "./prisma";

export async function rebuildBaselineDossier(trialId: string): Promise<string> {
  const trial = await prisma.trial.findUnique({
    where: { id: trialId },
    include: {
      evidenceFiles: { orderBy: { createdAt: "asc" } },
      intakeMessages: { orderBy: { timestamp: "asc" } },
    },
  });

  if (!trial) {
    throw new Error("Trial not found");
  }

  const evidenceSection =
    trial.evidenceFiles.length > 0
      ? trial.evidenceFiles
          .map(
            (f, idx) =>
              `### Exhibit ${idx + 1}: ${f.fileName}\n- **Source:** \`${f.filePath}\` (${f.fileType}, ${(
                f.byteSize / 1024
              ).toFixed(1)} KB)\n- **Synthesis:** ${f.summary || "Attached to evidentiary record."}`
          )
          .join("\n\n")
      : "_No external exhibits filed yet._";

  const userStatements = trial.intakeMessages
    .filter((m) => m.sender === "user")
    .map((m, idx) => `${idx + 1}. ${m.content}`)
    .join("\n\n");

  const appealSection = trial.parentTrialId
    ? `\n## Appeal / Retrial Context\n- **Appeal Grounds:** ${trial.appealReason || "Amended constraints submitted."}\n`
    : "";

  const dossier = `# Baseline Evidence Dossier: ${trial.matterName}

**Case Number:** ${trial.caseNumber}  
**Version:** v${trial.version}  
**Core Dilemma:** ${trial.coreDilemma}
${appealSection}
---

## 1. Stakeholder Discovery Statements
${userStatements || "_Awaiting stakeholder discovery inputs in the Intake Chamber._"}

---

## 2. Filed Exhibits & Evidence Locker
${evidenceSection}
`;

  await prisma.trial.update({
    where: { id: trialId },
    data: { baselineDossier: dossier },
  });

  return dossier;
}
