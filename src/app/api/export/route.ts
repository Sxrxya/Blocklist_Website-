import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions } from "@/lib/permissions";
import { sanitizeCsvCell } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canExportRestricted(user.role)) {
    return NextResponse.json({ error: "Exports are restricted to Super Admins and Reviewers." }, { status: 403 });
  }

  const cases = await prisma.case.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      person: { select: { fullName: true } },
      college: { select: { name: true } },
      company: { select: { legalName: true } },
    },
  });

  const header = ["CaseNumber", "SubjectType", "SubjectName", "Level", "Status", "Category", "ExpiryDate", "Watermark"].join(",");
  const watermark = sanitizeCsvCell(`CONFIDENTIAL-EXPORTED-BY-${user.email}-${new Date().toISOString()}`);

  const lines = cases.map((c) => {
    const name = c.person?.fullName ?? c.college?.name ?? c.company?.legalName ?? "";
    return [
      sanitizeCsvCell(c.caseNumber),
      sanitizeCsvCell(c.subjectType),
      sanitizeCsvCell(`"${name.replace(/"/g, '""')}"`),
      sanitizeCsvCell(c.level),
      sanitizeCsvCell(c.status),
      sanitizeCsvCell(`"${c.category.replace(/"/g, '""')}"`),
      sanitizeCsvCell(c.expiryDate ? c.expiryDate.toISOString().slice(0, 10) : ""),
      watermark,
    ].join(",");
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "RESTRICTED_EXPORT_GENERATED",
    entityType: "EXPORT",
    entityId: "cases-csv",
    metadata: { rowCount: cases.length },
  });

  return new NextResponse([header, ...lines].join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="restricted-register-export-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
