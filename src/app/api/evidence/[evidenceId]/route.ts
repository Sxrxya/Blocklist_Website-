import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readEncryptedEvidence } from "@/lib/storage";
import { recordAudit } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ evidenceId: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Recruiters cannot access evidence files." }, { status: 403 });
  }

  const { evidenceId } = await context.params;
  const ev = await prisma.evidence.findUnique({
    where: { id: evidenceId },
    include: { case: { select: { createdById: true } } },
  });
  if (!ev) return NextResponse.json({ error: "Evidence not found" }, { status: 404 });

  if (user.role === "CASE_OFFICER" && ev.case.createdById !== user.id) {
    return NextResponse.json({ error: "Forbidden for this case." }, { status: 403 });
  }

  try {
    const plain = await readEncryptedEvidence(ev.storageKey);
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "EVIDENCE_DOWNLOADED",
      entityType: "EVIDENCE",
      entityId: ev.id,
      metadata: { fileName: ev.fileName },
    });

    return new NextResponse(new Uint8Array(plain), {
      headers: {
        "Content-Type": ev.mimeType,
        "Content-Disposition": `inline; filename="${ev.fileName.replace(/"/g, "")}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "Encrypted evidence file unavailable." }, { status: 404 });
  }
}
