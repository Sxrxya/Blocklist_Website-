import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { evaluateScreening, ScreenableCaseRecord } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";

async function loadScreenableRecords(): Promise<ScreenableCaseRecord[]> {
  const cases = await prisma.case.findMany({
    where: { status: "ACTIVE" },
    include: {
      person: true,
      college: true,
      company: true,
    },
  });

  return cases.map((c) => ({
    caseId: c.id,
    caseNumber: c.caseNumber,
    status: c.status,
    level: c.level,
    expiryDate: c.expiryDate,
    subjectName: c.person?.fullName ?? c.college?.name ?? c.company?.legalName ?? "",
    email: c.person?.email ?? null,
    phone: c.person?.phone ?? null,
    domain: c.college?.domain ?? c.company?.domain ?? null,
    registrationNumber: c.company?.registrationNumber ?? null,
    affiliationCode: c.college?.affiliationCode ?? null,
  }));
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const records = await loadScreenableRecords();
  const isRecruiter = user.role === "RECRUITER";

  // Bulk array check
  if (Array.isArray(body.rows)) {
    const results = [];
    for (const row of body.rows.slice(0, 200)) {
      const res = evaluateScreening(
        {
          name: row.name,
          email: row.email,
          phone: row.phone,
          domain: row.domain,
          registrationNumber: row.registrationNumber,
        },
        records
      );
      await prisma.screeningLog.create({
        data: {
          queryType: "BULK",
          querySummary: String(row.email || row.name || row.registrationNumber || "row").slice(0, 64),
          outcome: res.outcome,
          matchedCaseIds: res.matchedCaseIds,
          performedById: user.id,
        },
      });
      results.push({
        input: row,
        outcome: res.outcome,
        matchedCaseNumbers: isRecruiter ? [] : res.matchedCaseNumbers,
        reason: isRecruiter
          ? res.outcome === "CLEAR"
            ? "Clear"
            : res.outcome === "POSSIBLE_MATCH"
              ? "Possible match — escalate to Compliance Reviewer"
              : res.outcome === "WATCH"
                ? "Watch — contact Compliance"
                : "Restricted — do not engage"
          : res.reason,
      });
    }
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "SCREENING_BULK_RUN",
      entityType: "SCREENING",
      entityId: "bulk",
      metadata: { count: results.length },
    });
    return NextResponse.json({ results });
  }

  // Single check
  const res = evaluateScreening(
    {
      name: body.name,
      email: body.email,
      phone: body.phone,
      domain: body.domain,
      registrationNumber: body.registrationNumber,
      affiliationCode: body.affiliationCode,
    },
    records
  );

  const log = await prisma.screeningLog.create({
    data: {
      queryType: "SINGLE",
      querySummary: String(body.email || body.phone || body.registrationNumber || body.name || "query").slice(0, 80),
      outcome: res.outcome,
      matchedCaseIds: res.matchedCaseIds,
      performedById: user.id,
    },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "SCREENING_SINGLE_RUN",
    entityType: "SCREENING",
    entityId: log.id,
    metadata: { outcome: res.outcome },
  });

  return NextResponse.json({
    outcome: res.outcome,
    matchedCaseNumbers: isRecruiter ? [] : res.matchedCaseNumbers,
    reason: isRecruiter
      ? res.outcome === "CLEAR"
        ? "Clear — no active restriction found."
        : res.outcome === "POSSIBLE_MATCH"
          ? "Possible match — escalate for human compliance review."
          : res.outcome === "WATCH"
            ? "Watch — check with Compliance before proceeding."
            : "Restricted — engagement blocked."
      : res.reason,
  });
}
