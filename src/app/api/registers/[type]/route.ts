import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions } from "@/lib/permissions";
import { isCaseCurrentlyBlocking } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";

function deriveSubjectBadge(
  cases: Array<{ id: string; caseNumber: string; status: any; level: any; expiryDate: Date | null }>
) {
  const active = cases.filter((c) => isCaseCurrentlyBlocking({ status: c.status, expiryDate: c.expiryDate }));
  const restricted = active.find((c) => c.level === "RESTRICTED");
  if (restricted) return { outcome: "RESTRICTED" as const, activeCaseNumber: restricted.caseNumber, expiryDate: restricted.expiryDate };
  const watch = active.find((c) => c.level === "WATCH");
  if (watch) return { outcome: "WATCH" as const, activeCaseNumber: watch.caseNumber, expiryDate: watch.expiryDate };
  return { outcome: "CLEAR" as const, activeCaseNumber: cases[0]?.caseNumber ?? null, expiryDate: null };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ type: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { type } = await context.params;
  if (user.role === "RECRUITER" && type !== "people") {
    return NextResponse.json({ error: "Recruiters can only view People Register." }, { status: 403 });
  }
  const search = req.nextUrl.searchParams.get("q")?.trim() || "";
  const levelFilter = req.nextUrl.searchParams.get("level") || "RESTRICTED";

  if (type === "people") {
    const rows = await prisma.person.findMany({
      where: search
        ? {
            OR: [
              { fullName: { contains: search, mode: "insensitive" } },
              { email: { contains: search, mode: "insensitive" } },
              { phone: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        college: { select: { id: true, name: true } },
        cases: { orderBy: { createdAt: "desc" } },
      },
      orderBy: { fullName: "asc" },
    });

    const mapped = rows
      .map((p) => {
        const badge = deriveSubjectBadge(p.cases);
        return {
          id: p.id,
          name: p.fullName,
          email: user.role === "RECRUITER" ? null : p.email,
          phone: user.role === "RECRUITER" ? null : p.phone,
          type: p.type,
          collegeName: p.college?.name ?? "Independent",
          outcome: badge.outcome,
          caseNumber: badge.activeCaseNumber,
          expiryDate: badge.expiryDate,
        };
      })
      .filter((item) => (levelFilter === "ALL" ? true : item.outcome === levelFilter));

    return NextResponse.json({ items: mapped });
  }

  if (type === "colleges") {
    const rows = await prisma.college.findMany({
      where: search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" } },
              { city: { contains: search, mode: "insensitive" } },
              { domain: { contains: search, mode: "insensitive" } },
              { affiliationCode: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: {
        cases: { orderBy: { createdAt: "desc" } },
        _count: { select: { people: true } },
      },
      orderBy: { name: "asc" },
    });

    const mapped = rows
      .map((c) => {
        const badge = deriveSubjectBadge(c.cases);
        return {
          id: c.id,
          name: c.name,
          city: c.city,
          domain: c.domain,
          affiliationCode: c.affiliationCode,
          studentCount: c._count.people,
          outcome: badge.outcome,
          caseNumber: badge.activeCaseNumber,
          expiryDate: badge.expiryDate,
        };
      })
      .filter((item) => (levelFilter === "ALL" ? true : item.outcome === levelFilter));

    return NextResponse.json({ items: mapped });
  }

  if (type === "companies") {
    const rows = await prisma.company.findMany({
      where: search
        ? {
            OR: [
              { legalName: { contains: search, mode: "insensitive" } },
              { domain: { contains: search, mode: "insensitive" } },
              { registrationNumber: { contains: search, mode: "insensitive" } },
            ],
          }
        : undefined,
      include: { cases: { orderBy: { createdAt: "desc" } } },
      orderBy: { legalName: "asc" },
    });

    const mapped = rows
      .map((c) => {
        const badge = deriveSubjectBadge(c.cases);
        return {
          id: c.id,
          name: c.legalName,
          domain: c.domain,
          registrationNumber: c.registrationNumber,
          outcome: badge.outcome,
          caseNumber: badge.activeCaseNumber,
          expiryDate: badge.expiryDate,
        };
      })
      .filter((item) => (levelFilter === "ALL" ? true : item.outcome === levelFilter));

    return NextResponse.json({ items: mapped });
  }

  return NextResponse.json({ error: "Unknown register type." }, { status: 400 });
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ type: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canCreateDraftCase(user.role) && user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { type } = await context.params;
  const body = await req.json();

  if (type === "people") {
    const parsed = z
      .object({
        fullName: z.string().min(2),
        email: z.string().email(),
        phone: z.string().min(7),
        type: z.enum(["STUDENT", "CANDIDATE"]),
        isAdult18Plus: z.literal(true),
        collegeId: z.string().optional().nullable(),
      })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid person data (18+ required)." }, { status: 400 });
    }
    const created = await prisma.person.create({
      data: {
        fullName: parsed.data.fullName.trim(),
        email: parsed.data.email.trim().toLowerCase(),
        phone: parsed.data.phone.trim(),
        type: parsed.data.type,
        isAdult18Plus: true,
        collegeId: parsed.data.collegeId || null,
      },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "PERSON_CREATED",
      entityType: "PERSON",
      entityId: created.id,
    });
    return NextResponse.json({ item: created }, { status: 201 });
  }

  if (type === "colleges") {
    const parsed = z
      .object({
        name: z.string().min(2),
        city: z.string().min(2),
        domain: z.string().min(3),
        affiliationCode: z.string().min(2),
      })
      .safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid college data." }, { status: 400 });
    const created = await prisma.college.create({ data: parsed.data });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "COLLEGE_CREATED",
      entityType: "COLLEGE",
      entityId: created.id,
    });
    return NextResponse.json({ item: created }, { status: 201 });
  }

  if (type === "companies") {
    const parsed = z
      .object({
        legalName: z.string().min(2),
        domain: z.string().min(3),
        registrationNumber: z.string().min(3),
      })
      .safeParse(body);
    if (!parsed.success) return NextResponse.json({ error: "Invalid company data." }, { status: 400 });
    const created = await prisma.company.create({ data: parsed.data });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "COMPANY_CREATED",
      entityType: "COMPANY",
      entityId: created.id,
    });
    return NextResponse.json({ item: created }, { status: 201 });
  }

  return NextResponse.json({ error: "Invalid register type." }, { status: 400 });
}
