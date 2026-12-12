import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redactSubjectDetailForRole, RedactableSubjectDetail } from "@/lib/permissions";
import { isCaseCurrentlyBlocking } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { type, id } = await context.params;
  const includeCaseRelations = {
    orderBy: { createdAt: "desc" as const },
    include: {
      evidence: {
        select: { id: true, fileName: true, mimeType: true, sizeBytes: true, scanStatus: true },
      },
      responses: {
        select: { id: true, summary: true, submittedAt: true },
        orderBy: { submittedAt: "desc" as const },
      },
      appeals: {
        select: { id: true, reason: true, status: true, decisionReason: true, createdAt: true },
        orderBy: { createdAt: "desc" as const },
      },
      notes: {
        include: { author: { select: { name: true } } },
        orderBy: { createdAt: "desc" as const },
      },
    },
  };

  let detail: RedactableSubjectDetail | null = null;

  if (type === "people") {
    const person = await prisma.person.findUnique({
      where: { id },
      include: { college: true, cases: includeCaseRelations },
    });
    if (!person) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const active = person.cases.filter((c) =>
      isCaseCurrentlyBlocking({ status: c.status, expiryDate: c.expiryDate })
    );
    const outcome = active.some((c) => c.level === "RESTRICTED")
      ? "RESTRICTED"
      : active.some((c) => c.level === "WATCH")
        ? "WATCH"
        : "CLEAR";

    detail = {
      id: person.id,
      subjectType: "PERSON",
      displayName: person.fullName,
      subtitle: `${person.type === "STUDENT" ? "Student" : "Candidate"} · ${person.college?.name ?? "Independent"}`,
      screeningOutcome: outcome,
      overview: {
        email: person.email,
        phone: person.phone,
        type: person.type,
        college: person.college?.name ?? "Independent",
        isAdult18Plus: person.isAdult18Plus,
      },
      cases: person.cases.map((c) => ({
        id: c.id,
        caseNumber: c.caseNumber,
        createdById: c.createdById,
        status: c.status,
        level: c.level,
        category: c.category,
        factualDescription: c.factualDescription,
        incidentDate: c.incidentDate.toISOString(),
        reporterName: c.reporterName,
        decision: c.decision,
        decisionReason: c.decisionReason,
        reviewDate: c.reviewDate?.toISOString() ?? null,
        expiryDate: c.expiryDate?.toISOString() ?? null,
        evidence: c.evidence,
        responses: c.responses.map((r) => ({ ...r, submittedAt: r.submittedAt.toISOString() })),
        appeals: c.appeals.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
        notes: c.notes.map((n) => ({
          id: n.id,
          authorName: n.author.name,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        })),
      })),
      timeline: [],
    };
  } else if (type === "colleges") {
    const college = await prisma.college.findUnique({
      where: { id },
      include: { cases: includeCaseRelations },
    });
    if (!college) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const active = college.cases.filter((c) =>
      isCaseCurrentlyBlocking({ status: c.status, expiryDate: c.expiryDate })
    );
    const outcome = active.some((c) => c.level === "RESTRICTED")
      ? "RESTRICTED"
      : active.some((c) => c.level === "WATCH")
        ? "WATCH"
        : "CLEAR";

    detail = {
      id: college.id,
      subjectType: "COLLEGE",
      displayName: college.name,
      subtitle: `${college.city} · ${college.affiliationCode}`,
      screeningOutcome: outcome,
      overview: {
        city: college.city,
        domain: college.domain,
        affiliationCode: college.affiliationCode,
      },
      cases: college.cases.map((c) => ({
        id: c.id,
        caseNumber: c.caseNumber,
        createdById: c.createdById,
        status: c.status,
        level: c.level,
        category: c.category,
        factualDescription: c.factualDescription,
        incidentDate: c.incidentDate.toISOString(),
        reporterName: c.reporterName,
        decision: c.decision,
        decisionReason: c.decisionReason,
        reviewDate: c.reviewDate?.toISOString() ?? null,
        expiryDate: c.expiryDate?.toISOString() ?? null,
        evidence: c.evidence,
        responses: c.responses.map((r) => ({ ...r, submittedAt: r.submittedAt.toISOString() })),
        appeals: c.appeals.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
        notes: c.notes.map((n) => ({
          id: n.id,
          authorName: n.author.name,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        })),
      })),
      timeline: [],
    };
  } else if (type === "companies") {
    const company = await prisma.company.findUnique({
      where: { id },
      include: { cases: includeCaseRelations },
    });
    if (!company) return NextResponse.json({ error: "Not found" }, { status: 404 });

    const active = company.cases.filter((c) =>
      isCaseCurrentlyBlocking({ status: c.status, expiryDate: c.expiryDate })
    );
    const outcome = active.some((c) => c.level === "RESTRICTED")
      ? "RESTRICTED"
      : active.some((c) => c.level === "WATCH")
        ? "WATCH"
        : "CLEAR";

    detail = {
      id: company.id,
      subjectType: "COMPANY",
      displayName: company.legalName,
      subtitle: `${company.domain} · ${company.registrationNumber}`,
      screeningOutcome: outcome,
      overview: {
        domain: company.domain,
        registrationNumber: company.registrationNumber,
      },
      cases: company.cases.map((c) => ({
        id: c.id,
        caseNumber: c.caseNumber,
        createdById: c.createdById,
        status: c.status,
        level: c.level,
        category: c.category,
        factualDescription: c.factualDescription,
        incidentDate: c.incidentDate.toISOString(),
        reporterName: c.reporterName,
        decision: c.decision,
        decisionReason: c.decisionReason,
        reviewDate: c.reviewDate?.toISOString() ?? null,
        expiryDate: c.expiryDate?.toISOString() ?? null,
        evidence: c.evidence,
        responses: c.responses.map((r) => ({ ...r, submittedAt: r.submittedAt.toISOString() })),
        appeals: c.appeals.map((a) => ({ ...a, createdAt: a.createdAt.toISOString() })),
        notes: c.notes.map((n) => ({
          id: n.id,
          authorName: n.author.name,
          content: n.content,
          createdAt: n.createdAt.toISOString(),
        })),
      })),
      timeline: [],
    };
  }

  if (!detail) return NextResponse.json({ error: "Invalid register type" }, { status: 400 });

  // Fetch audit timeline for the subject's cases
  const caseIds = detail.cases.map((c) => c.id);
  if (caseIds.length > 0 && user.role !== "RECRUITER") {
    const audits = await prisma.auditLog.findMany({
      where: { entityType: "CASE", entityId: { in: caseIds } },
      include: { actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    detail.timeline = audits.map((a) => ({
      id: a.id,
      action: a.action,
      actorName: a.actor?.name ?? "System",
      createdAt: a.createdAt.toISOString(),
    }));
  }

  // Log every popup view
  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "POPUP_VIEWED",
    entityType: detail.subjectType,
    entityId: detail.id,
    metadata: { redactedForRecruiter: user.role === "RECRUITER" },
  });

  return NextResponse.json(redactSubjectDetailForRole(detail, user.role, user.id));
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ type: string; id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Recruiters cannot delete records." }, { status: 403 });
  }

  const { type, id } = await context.params;

  if (type === "people") {
    await prisma.case.deleteMany({ where: { personId: id } });
    await prisma.person.delete({ where: { id } });
  } else if (type === "colleges") {
    await prisma.person.updateMany({ where: { collegeId: id }, data: { collegeId: null } });
    await prisma.case.deleteMany({ where: { collegeId: id } });
    await prisma.college.delete({ where: { id } });
  } else if (type === "companies") {
    await prisma.case.deleteMany({ where: { companyId: id } });
    await prisma.company.delete({ where: { id } });
  } else {
    return NextResponse.json({ error: "Invalid register type" }, { status: 400 });
  }

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "RECORD_DELETED",
    entityType: type.toUpperCase(),
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
