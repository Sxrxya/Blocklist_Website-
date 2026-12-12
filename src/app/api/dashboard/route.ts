import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { runMaintenanceJobs } from "@/lib/jobs";

let lastMaintenanceRun = 0;

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    if (Date.now() - lastMaintenanceRun > 15 * 60 * 1000) {
      lastMaintenanceRun = Date.now();
      void runMaintenanceJobs().catch(() => {});
    }

    const activeCases = await prisma.case.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        caseNumber: true,
        subjectType: true,
        level: true,
        expiryDate: true,
        person: { select: { fullName: true } },
        college: { select: { name: true } },
        company: { select: { legalName: true } },
      },
      orderBy: { expiryDate: "asc" },
    });

    const activeRestricted = activeCases.filter((c) => c.level === "RESTRICTED").length;
    const activeWatch = activeCases.filter((c) => c.level === "WATCH").length;

    const peopleRestricted = activeCases.filter((c) => c.subjectType === "PERSON" && c.level === "RESTRICTED").length;
    const peopleWatch = activeCases.filter((c) => c.subjectType === "PERSON" && c.level === "WATCH").length;
    const collegeRestricted = activeCases.filter((c) => c.subjectType === "COLLEGE" && c.level === "RESTRICTED").length;
    const collegeWatch = activeCases.filter((c) => c.subjectType === "COLLEGE" && c.level === "WATCH").length;
    const companyRestricted = activeCases.filter((c) => c.subjectType === "COMPANY" && c.level === "RESTRICTED").length;
    const companyWatch = activeCases.filter((c) => c.subjectType === "COMPANY" && c.level === "WATCH").length;

    const expiredCount = await prisma.case.count({ where: { status: "EXPIRED" } });
    const pendingCasesList = await prisma.case.findMany({
      where: { status: { in: ["UNDER_REVIEW", "AWAITING_RESPONSE"] } },
      take: 5,
      orderBy: { updatedAt: "desc" },
      include: {
        createdBy: { select: { name: true } },
        person: { select: { fullName: true } },
        college: { select: { name: true } },
        company: { select: { legalName: true } },
      },
    });

    const openAppealsList = await prisma.appeal.findMany({
      where: { status: { in: ["OPEN", "UNDER_REVIEW"] } },
      take: 5,
      orderBy: { createdAt: "desc" },
      include: {
        case: {
          select: {
            id: true,
            caseNumber: true,
            person: { select: { fullName: true } },
            college: { select: { name: true } },
            company: { select: { legalName: true } },
          },
        },
      },
    });

    const totalScreenings = await prisma.screeningLog.count();
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
    sixMonthsAgo.setDate(1);
    sixMonthsAgo.setHours(0, 0, 0, 0);

    const screeningRows = await prisma.screeningLog.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { outcome: true, createdAt: true },
    });

    const recentAudit = await prisma.auditLog.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, role: true } } },
    });

    // Build real 6-month series strictly from Supabase ScreeningLog rows
    const monthBuckets: Array<{ key: string; month: string; screenings: number; flagged: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const month = d.toLocaleString("en-US", { month: "short" });
      monthBuckets.push({ key, month, screenings: 0, flagged: 0 });
    }

    for (const row of screeningRows) {
      const d = row.createdAt;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthBuckets.find((b) => b.key === key);
      if (bucket) {
        bucket.screenings += 1;
        if (row.outcome !== "CLEAR") bucket.flagged += 1;
      }
    }

    const areaSeries = monthBuckets.map(({ month, screenings, flagged }) => ({
      month,
      screenings,
      flagged,
    }));

    const barSeries = [
      { category: "People", restricted: peopleRestricted, watch: peopleWatch },
      { category: "Colleges", restricted: collegeRestricted, watch: collegeWatch },
      { category: "Companies", restricted: companyRestricted, watch: companyWatch },
    ];

    const donutSeries = [
      { name: "Restricted", value: activeRestricted, color: "#9F2F4A" },
      { name: "Watch", value: activeWatch, color: "#5B4B8A" },
      { name: "Expired", value: expiredCount, color: "#1F6F54" },
    ];

    const nowMs = Date.now();
    const fortyFiveDaysMs = 45 * 24 * 60 * 60 * 1000;
    const expiringSoon = activeCases
      .filter((c) => c.expiryDate && c.expiryDate.getTime() > nowMs && c.expiryDate.getTime() - nowMs <= fortyFiveDaysMs)
      .slice(0, 5);

    const isRecruiter = user.role === "RECRUITER";

    return NextResponse.json({
      metrics: {
        activeRestricted,
        activeWatch,
        pendingApprovals: pendingCasesList.length,
        openAppeals: openAppealsList.length,
        totalScreenings,
        breakdown: {
          people: peopleRestricted,
          colleges: collegeRestricted,
          companies: companyRestricted,
        },
      },
      charts: { areaSeries, barSeries, donutSeries },
      pendingApprovals: isRecruiter
        ? []
        : pendingCasesList.map((c) => ({
            id: c.id,
            caseNumber: c.caseNumber,
            subjectName: c.person?.fullName ?? c.college?.name ?? c.company?.legalName ?? "Subject",
            category: c.category,
            level: c.level,
            status: c.status,
            submittedBy: c.createdBy.name,
          })),
      openAppeals: isRecruiter
        ? []
        : openAppealsList.map((a) => ({
            id: a.id,
            caseId: a.case.id,
            caseNumber: a.case.caseNumber,
            subjectName:
              a.case.person?.fullName ??
              a.case.college?.name ??
              a.case.company?.legalName ??
              "Subject",
            status: a.status,
            createdAt: a.createdAt,
          })),
      expiringSoon: isRecruiter
        ? []
        : expiringSoon.map((c) => ({
            id: c.id,
            caseNumber: c.caseNumber,
            subjectName: c.person?.fullName ?? c.college?.name ?? c.company?.legalName ?? "Subject",
            level: c.level,
            expiryDate: c.expiryDate,
          })),
      recentActivity: isRecruiter
        ? []
        : recentAudit.map((a) => ({
            id: a.id,
            action: a.action,
            entityType: a.entityType,
            actorName: a.actor?.name ?? "System",
            createdAt: a.createdAt,
          })),
    });
  } catch (err) {
    console.error("Dashboard API error:", err);
    return NextResponse.json({ error: "Failed to load dashboard data from database." }, { status: 500 });
  }
}
