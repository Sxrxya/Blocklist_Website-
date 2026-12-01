import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateAppealDecision } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const appeals = await prisma.appeal.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      case: {
        include: {
          person: { select: { fullName: true } },
          college: { select: { name: true } },
          company: { select: { legalName: true } },
          approvedBy: { select: { id: true, name: true } },
        },
      },
      assignedReviewer: { select: { id: true, name: true } },
      decidedBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json({ appeals });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await req.json();
  const caseId = String(body.caseId || "");
  const reason = String(body.reason || "").trim();
  if (!caseId || reason.length < 5) {
    return NextResponse.json({ error: "Case ID and appeal reason are required." }, { status: 400 });
  }

  const targetCase = await prisma.case.findUnique({ where: { id: caseId } });
  if (!targetCase) return NextResponse.json({ error: "Case not found." }, { status: 404 });

  // Assign to a Reviewer who did NOT approve the case
  const eligibleReviewer = await prisma.user.findFirst({
    where: {
      role: "REVIEWER",
      isActive: true,
      id: targetCase.approvedById ? { not: targetCase.approvedById } : undefined,
    },
  });

  const appeal = await prisma.appeal.create({
    data: {
      caseId,
      reason,
      status: "OPEN",
      assignedReviewerId: eligibleReviewer?.id ?? null,
    },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "APPEAL_LOGGED",
    entityType: "CASE",
    entityId: caseId,
    metadata: { appealId: appeal.id },
  });

  return NextResponse.json({ appeal }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const appealId = String(body.appealId || "");
  const status = body.status as "UPHELD" | "OVERTURNED" | "DISMISSED";
  const decisionReason = String(body.decisionReason || "").trim();

  const existing = await prisma.appeal.findUnique({
    where: { id: appealId },
    include: { case: true },
  });
  if (!existing) return NextResponse.json({ error: "Appeal not found" }, { status: 404 });

  const check = validateAppealDecision({
    actorId: user.id,
    actorRole: user.role,
    caseApprovedById: existing.case.approvedById,
    decisionReason,
  });
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: 422 });
  }

  const updated = await prisma.appeal.update({
    where: { id: appealId },
    data: {
      status,
      decidedById: user.id,
      decisionReason,
      decidedAt: new Date(),
    },
  });

  if (status === "OVERTURNED") {
    await prisma.case.update({
      where: { id: existing.caseId },
      data: {
        status: "REMOVED",
        decisionReason: `Overturned on appeal: ${decisionReason}`,
      },
    });
  }

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: `APPEAL_${status}`,
    entityType: "CASE",
    entityId: existing.caseId,
    metadata: { appealId, decisionReason },
  });

  return NextResponse.json({ appeal: updated });
}
