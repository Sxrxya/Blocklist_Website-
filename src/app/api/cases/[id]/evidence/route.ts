import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions } from "@/lib/permissions";
import { saveEncryptedEvidence, validateEvidenceFile } from "@/lib/storage";
import { recordAudit } from "@/lib/audit";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canUploadEvidence(user.role)) {
    return NextResponse.json({ error: "Only Case Officers can upload evidence." }, { status: 403 });
  }

  const { id } = await context.params;
  const existing = await prisma.case.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Case not found" }, { status: 404 });

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
  }

  const check = validateEvidenceFile(file.name, file.type || "application/octet-stream", file.size);
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const saved = await saveEncryptedEvidence(buffer);
  if (saved.scanStatus === "INFECTED") {
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "EVIDENCE_UPLOAD_BLOCKED_INFECTED",
      entityType: "CASE",
      entityId: id,
      metadata: { fileName: file.name },
    });
    return NextResponse.json({ error: "File failed malware scan and was rejected." }, { status: 422 });
  }

  const evidence = await prisma.evidence.create({
    data: {
      caseId: id,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      sizeBytes: file.size,
      storageKey: saved.storageKey,
      sha256: saved.sha256,
      scanStatus: saved.scanStatus,
      uploadedById: user.id,
    },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "EVIDENCE_UPLOADED",
    entityType: "CASE",
    entityId: id,
    metadata: { evidenceId: evidence.id, fileName: evidence.fileName },
  });

  return NextResponse.json({ evidence }, { status: 201 });
}
