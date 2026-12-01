import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rebuildBaselineDossier } from "@/lib/dossier";
import fs from "fs";
import path from "path";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const trial = await prisma.trial.findUnique({ where: { id } });
    if (!trial) {
      return NextResponse.json({ error: "Trial not found" }, { status: 404 });
    }

    const contentType = req.headers.get("content-type") || "";

    // Mode 1: Multipart File Upload (drag-and-drop)
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file") as File | null;
      if (!file) {
        return NextResponse.json({ error: "No file provided" }, { status: 400 });
      }

      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const targetDir = path.resolve(process.cwd(), "data", "matters", id, "evidence");
      fs.mkdirSync(targetDir, { recursive: true });
      const targetPath = path.join(targetDir, safeName);
      fs.writeFileSync(targetPath, buffer);

      const ext = path.extname(safeName).replace(".", "").toLowerCase() || "text";
      let summary = `Uploaded exhibit (${safeName}, ${(buffer.length / 1024).toFixed(1)} KB).`;
      if (["md", "txt", "json", "csv", "ts", "tsx", "py"].includes(ext)) {
        const text = buffer.toString("utf-8").trim();
        summary = text.slice(0, 600) + (text.length > 600 ? "..." : "");
      }

      const record = await prisma.evidenceFile.create({
        data: {
          trialId: id,
          fileName: file.name,
          filePath: path.relative(process.cwd(), targetPath).replace(/\\/g, "/"),
          fileType: ext === "md" ? "markdown" : ext,
          byteSize: buffer.length,
          summary,
        },
      });

      const dossier = await rebuildBaselineDossier(id);
      return NextResponse.json({ evidence: record, baselineDossier: dossier });
    }

    // Mode 2: Local File Path Reference
    const body = await req.json();
    const localPath = body.localPath?.trim();
    if (!localPath) {
      return NextResponse.json({ error: "localPath is required" }, { status: 400 });
    }

    if (!fs.existsSync(localPath)) {
      return NextResponse.json(
        { error: `File not found at path: ${localPath}` },
        { status: 404 }
      );
    }

    const stat = fs.statSync(localPath);
    if (stat.isDirectory()) {
      return NextResponse.json(
        { error: "Please select a specific file path, not a directory." },
        { status: 400 }
      );
    }

    const fileName = path.basename(localPath);
    const ext = path.extname(fileName).replace(".", "").toLowerCase() || "text";
    let summary = `Referenced local file (${(stat.size / 1024).toFixed(1)} KB).`;

    try {
      if (["md", "txt", "json", "csv", "ts", "tsx", "py", "log"].includes(ext)) {
        const content = fs.readFileSync(localPath, "utf-8").trim();
        summary = content.slice(0, 600) + (content.length > 600 ? "..." : "");
      }
    } catch {
      // keep default metadata summary
    }

    const record = await prisma.evidenceFile.create({
      data: {
        trialId: id,
        fileName,
        filePath: localPath.replace(/\\/g, "/"),
        fileType: ext === "md" ? "markdown" : ext,
        byteSize: stat.size,
        summary,
      },
    });

    const dossier = await rebuildBaselineDossier(id);
    return NextResponse.json({ evidence: record, baselineDossier: dossier });
  } catch (error: any) {
    console.error("POST /api/trials/[id]/evidence error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const evidenceId = searchParams.get("evidenceId");

    if (!evidenceId) {
      return NextResponse.json({ error: "evidenceId is required" }, { status: 400 });
    }

    await prisma.evidenceFile.delete({
      where: { id: evidenceId, trialId: id },
    });

    const dossier = await rebuildBaselineDossier(id);
    return NextResponse.json({ success: true, baselineDossier: dossier });
  } catch (error: any) {
    console.error("DELETE /api/trials/[id]/evidence error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
