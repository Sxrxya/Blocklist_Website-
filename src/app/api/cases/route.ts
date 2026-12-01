import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions, validateCaseLevelRule } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";

const createCaseSchema = z.object({
  subjectType: z.enum(["PERSON", "COLLEGE", "COMPANY"]),
  subjectId: z.string().min(1),
  category: z.string().min(2),
  isPoorPerformanceOnly: z.boolean().default(false),
  factualDescription: z.string().min(10),
  incidentDate: z.string().min(4),
  reporterName: z.string().min(2),
  level: z.enum(["WATCH", "RESTRICTED"]),
  expiryDate: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Recruiters cannot browse raw cases." }, { status: 403 });
  }

  const status = req.nextUrl.searchParams.get("status");
  const where = status ? { status: status as any } : undefined;

  const cases = await prisma.case.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      person: { select: { id: true, fullName: true, email: true } },
      college: { select: { id: true, name: true, city: true } },
      company: { select: { id: true, legalName: true, domain: true } },
      createdBy: { select: { id: true, name: true } },
      approvedBy: { select: { id: true, name: true } },
      _count: { select: { evidence: true, responses: true, appeals: true } },
    },
  });

  return NextResponse.json({ cases });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canCreateDraftCase(user.role)) {
    return NextResponse.json({ error: "Only Case Officers can create draft cases." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid case payload.", details: parsed.error.flatten() }, { status: 400 });
  }

  const ruleCheck = validateCaseLevelRule({
    isPoorPerformanceOnly: parsed.data.isPoorPerformanceOnly,
    level: parsed.data.level,
  });
  if (!ruleCheck.ok) {
    return NextResponse.json({ error: ruleCheck.error }, { status: 422 });
  }

  const count = await prisma.case.count();
  const caseNumber = `RER-${new Date().getFullYear()}-${String(count + 101).padStart(4, "0")}`;

  const created = await prisma.case.create({
    data: {
      caseNumber,
      subjectType: parsed.data.subjectType,
      personId: parsed.data.subjectType === "PERSON" ? parsed.data.subjectId : null,
      collegeId: parsed.data.subjectType === "COLLEGE" ? parsed.data.subjectId : null,
      companyId: parsed.data.subjectType === "COMPANY" ? parsed.data.subjectId : null,
      category: parsed.data.category.trim(),
      isPoorPerformanceOnly: parsed.data.isPoorPerformanceOnly,
      factualDescription: parsed.data.factualDescription.trim(),
      incidentDate: new Date(parsed.data.incidentDate),
      reporterName: parsed.data.reporterName.trim(),
      level: parsed.data.level,
      status: "DRAFT",
      expiryDate: parsed.data.expiryDate ? new Date(parsed.data.expiryDate) : null,
      createdById: user.id,
    },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "CASE_DRAFT_CREATED",
    entityType: "CASE",
    entityId: created.id,
    metadata: { caseNumber: created.caseNumber, level: created.level },
  });

  return NextResponse.json({ case: created }, { status: 201 });
}
