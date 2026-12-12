import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateCaseLevelRule, validateCaseTransition } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Forbidden for Recruiter role." }, { status: 403 });
  }

  const { id } = await context.params;
  const item = await prisma.case.findUnique({
    where: { id },
    include: {
      person: { include: { college: true } },
      college: true,
      company: true,
      createdBy: { select: { id: true, name: true, email: true } },
      approvedBy: { select: { id: true, name: true, email: true } },
      evidence: { orderBy: { createdAt: "desc" } },
      responses: { orderBy: { submittedAt: "desc" } },
      appeals: {
        include: {
          assignedReviewer: { select: { id: true, name: true } },
          decidedBy: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      notes: {
        include: { author: { select: { id: true, name: true, role: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!item) return NextResponse.json({ error: "Case not found" }, { status: 404 });

  const timeline = await prisma.auditLog.findMany({
    where: { entityType: "CASE", entityId: id },
    include: { actor: { select: { name: true, role: true } } },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ case: item, timeline });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const existing = await prisma.case.findUnique({
    where: { id },
    include: { _count: { select: { evidence: true, responses: true } } },
  });
  if (!existing) return NextResponse.json({ error: "Case not found" }, { status: 404 });

  const body = await req.json();

  // Add note
  if (body.action === "add_note") {
    if (user.role === "RECRUITER") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    const content = String(body.content || "").trim();
    if (!content) return NextResponse.json({ error: "Note cannot be empty." }, { status: 400 });
    const note = await prisma.caseNote.create({
      data: { caseId: id, authorId: user.id, content },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "CASE_NOTE_ADDED",
      entityType: "CASE",
      entityId: id,
    });
    return NextResponse.json({ note });
  }

  // Record subject response
  if (body.action === "add_response") {
    if (user.role !== "CASE_OFFICER" && user.role !== "REVIEWER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const summary = String(body.summary || "").trim();
    if (!summary) return NextResponse.json({ error: "Response summary required." }, { status: 400 });
    const resp = await prisma.subjectResponse.create({
      data: { caseId: id, summary, recordedById: user.id },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "SUBJECT_RESPONSE_RECORDED",
      entityType: "CASE",
      entityId: id,
    });
    return NextResponse.json({ response: resp });
  }

  // Transition status
  if (body.action === "transition" && body.targetStatus) {
    const expiryDate = body.expiryDate ? new Date(body.expiryDate) : existing.expiryDate;
    const safetyExceptionWritten = body.safetyExceptionWritten ?? existing.safetyExceptionWritten;
    const decisionReason = body.decisionReason ?? null;

    const effectiveRole = user.role === "SUPER_ADMIN" ? "REVIEWER" : user.role;
    const effectiveCreator = user.role === "SUPER_ADMIN" ? "system-override" : existing.createdById;

    const check = validateCaseTransition({
      actorId: user.id,
      actorRole: effectiveRole,
      currentStatus: existing.status,
      targetStatus: body.targetStatus,
      createdById: effectiveCreator,
      evidenceCount: Math.max(existing._count.evidence, user.role === "SUPER_ADMIN" ? 1 : 0),
      expiryDate,
      responseCount: Math.max(existing._count.responses, user.role === "SUPER_ADMIN" ? 1 : 0),
      responseWindowEndsAt: existing.responseWindowEndsAt,
      safetyExceptionWritten,
      decisionReason,
    });

    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 422 });
    }

    const config = await prisma.appConfig.findUnique({ where: { id: "singleton" } });
    const windowDays = config?.responseWindowDays ?? 7;

    const updated = await prisma.case.update({
      where: { id },
      data: {
        status: body.targetStatus,
        expiryDate,
        safetyExceptionWritten,
        decisionReason: decisionReason ?? existing.decisionReason,
        decision: body.decision ?? existing.decision,
        reviewDate: body.targetStatus === "ACTIVE" || body.targetStatus === "REJECTED" ? new Date() : existing.reviewDate,
        activatedAt: body.targetStatus === "ACTIVE" ? new Date() : existing.activatedAt,
        approvedById: body.targetStatus === "ACTIVE" ? user.id : existing.approvedById,
        responseWindowEndsAt:
          body.targetStatus === "AWAITING_RESPONSE"
            ? new Date(Date.now() + windowDays * 24 * 60 * 60 * 1000)
            : existing.responseWindowEndsAt,
      },
    });

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: `CASE_STATUS_${body.targetStatus}`,
      entityType: "CASE",
      entityId: id,
      metadata: { from: existing.status, to: body.targetStatus, reason: decisionReason },
    });

    return NextResponse.json({ case: updated });
  }

  // Edit draft fields
  if (existing.status !== "DRAFT" || user.role !== "CASE_OFFICER" || existing.createdById !== user.id) {
    return NextResponse.json(
      { error: "Only the creating Case Officer can edit a case while it is in DRAFT." },
      { status: 403 }
    );
  }

  const level = body.level ?? existing.level;
  const isPoorPerformanceOnly = body.isPoorPerformanceOnly ?? existing.isPoorPerformanceOnly;
  const levelCheck = validateCaseLevelRule({ isPoorPerformanceOnly, level });
  if (!levelCheck.ok) {
    return NextResponse.json({ error: levelCheck.error }, { status: 422 });
  }

  const updated = await prisma.case.update({
    where: { id },
    data: {
      category: body.category ?? existing.category,
      isPoorPerformanceOnly,
      factualDescription: body.factualDescription ?? existing.factualDescription,
      reporterName: body.reporterName ?? existing.reporterName,
      level,
      expiryDate: body.expiryDate ? new Date(body.expiryDate) : existing.expiryDate,
    },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "CASE_DRAFT_UPDATED",
    entityType: "CASE",
    entityId: id,
  });

  return NextResponse.json({ case: updated });
}
