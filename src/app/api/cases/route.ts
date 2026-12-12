import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateCaseLevelRule } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";
import { generateUniqueCaseNumber } from "@/lib/caseNumber";

const createCaseSchema = z.object({
  subjectType: z.enum(["PERSON", "COLLEGE", "COMPANY"]),
  subjectId: z.string().optional(),
  newSubject: z
    .object({
      name: z.string().min(2),
      email: z.string().optional(),
      phone: z.string().optional(),
      personType: z.enum(["STUDENT", "CANDIDATE"]).optional(),
      collegeId: z.string().optional().nullable(),
      isAdult18Plus: z.boolean().optional(),
      city: z.string().optional(),
      domain: z.string().optional(),
      affiliationCode: z.string().optional(),
      registrationNumber: z.string().optional(),
    })
    .optional(),
  category: z.string().min(2),
  isPoorPerformanceOnly: z.boolean().default(false),
  factualDescription: z.string().min(5),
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
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Recruiters cannot add cases." }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createCaseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid case payload.", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const ruleCheck = validateCaseLevelRule({
    isPoorPerformanceOnly: parsed.data.isPoorPerformanceOnly,
    level: parsed.data.level,
  });
  if (!ruleCheck.ok) {
    return NextResponse.json({ error: ruleCheck.error }, { status: 422 });
  }

  let resolvedSubjectId = parsed.data.subjectId || "";

  if (!resolvedSubjectId && parsed.data.newSubject) {
    const ns = parsed.data.newSubject;
    if (parsed.data.subjectType === "PERSON") {
      if (!ns.email || !ns.phone) {
        return NextResponse.json({ error: "Email and phone are required for a new person." }, { status: 400 });
      }
      const person = await prisma.person.upsert({
        where: { email: ns.email.trim().toLowerCase() },
        update: {
          fullName: ns.name.trim(),
          phone: ns.phone.trim(),
          type: ns.personType ?? "CANDIDATE",
          collegeId: ns.collegeId || null,
        },
        create: {
          fullName: ns.name.trim(),
          email: ns.email.trim().toLowerCase(),
          phone: ns.phone.trim(),
          type: ns.personType ?? "CANDIDATE",
          isAdult18Plus: ns.isAdult18Plus ?? true,
          collegeId: ns.collegeId || null,
        },
      });
      resolvedSubjectId = person.id;
    } else if (parsed.data.subjectType === "COLLEGE") {
      if (!ns.city || !ns.domain || !ns.affiliationCode) {
        return NextResponse.json({ error: "City, domain, and affiliation code are required for a new college." }, { status: 400 });
      }
      const college = await prisma.college.upsert({
        where: { domain: ns.domain.trim().toLowerCase() },
        update: { name: ns.name.trim(), city: ns.city.trim() },
        create: {
          name: ns.name.trim(),
          city: ns.city.trim(),
          domain: ns.domain.trim().toLowerCase(),
          affiliationCode: ns.affiliationCode.trim(),
        },
      });
      resolvedSubjectId = college.id;
    } else if (parsed.data.subjectType === "COMPANY") {
      if (!ns.domain || !ns.registrationNumber) {
        return NextResponse.json({ error: "Domain and registration number are required for a new company." }, { status: 400 });
      }
      const company = await prisma.company.upsert({
        where: { domain: ns.domain.trim().toLowerCase() },
        update: { legalName: ns.name.trim() },
        create: {
          legalName: ns.name.trim(),
          domain: ns.domain.trim().toLowerCase(),
          registrationNumber: ns.registrationNumber.trim(),
        },
      });
      resolvedSubjectId = company.id;
    }
  }

  if (!resolvedSubjectId) {
    return NextResponse.json({ error: "Please select or enter a subject." }, { status: 400 });
  }

  const caseNumber = await generateUniqueCaseNumber(parsed.data.subjectType);
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  let created;
  try {
    created = await prisma.case.create({
      data: {
        caseNumber,
        subjectType: parsed.data.subjectType,
        personId: parsed.data.subjectType === "PERSON" ? resolvedSubjectId : null,
        collegeId: parsed.data.subjectType === "COLLEGE" ? resolvedSubjectId : null,
        companyId: parsed.data.subjectType === "COMPANY" ? resolvedSubjectId : null,
        category: parsed.data.category.trim(),
        isPoorPerformanceOnly: parsed.data.isPoorPerformanceOnly,
        factualDescription: parsed.data.factualDescription.trim(),
        incidentDate: new Date(parsed.data.incidentDate),
        reporterName: parsed.data.reporterName.trim(),
        level: parsed.data.level,
        status: "ACTIVE",
        activatedAt: new Date(),
        reviewDate: new Date(),
        expiryDate: parsed.data.expiryDate ? new Date(parsed.data.expiryDate) : defaultExpiry,
        createdById: user.id,
        approvedById: user.id,
      },
    });
  } catch (err: any) {
    if (err?.code === "P2002") {
      return NextResponse.json(
        { error: "A record with that phone, affiliation code, or registration number already exists." },
        { status: 409 }
      );
    }
    throw err;
  }

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "CASE_CREATED_ACTIVE",
    entityType: "CASE",
    entityId: created.id,
    metadata: { caseNumber: created.caseNumber, level: created.level },
  });

  return NextResponse.json({ case: created }, { status: 201 });
}
