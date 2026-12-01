import { prisma } from "./prisma";
import { recordAudit } from "./audit";

export async function runMaintenanceJobs(): Promise<{
  expiredCount: number;
  reminderCount: number;
}> {
  const now = new Date();

  // 1. Expire active cases past expiryDate
  const expiredCases = await prisma.case.findMany({
    where: {
      status: "ACTIVE",
      expiryDate: { lte: now },
    },
    select: { id: true, caseNumber: true },
  });

  if (expiredCases.length > 0) {
    await prisma.case.updateMany({
      where: { id: { in: expiredCases.map((c) => c.id) } },
      data: { status: "EXPIRED" },
    });

    for (const c of expiredCases) {
      await recordAudit({
        action: "CASE_AUTO_EXPIRED",
        entityType: "CASE",
        entityId: c.id,
        metadata: { caseNumber: c.caseNumber },
      });
    }
  }

  // 2. Retention reminders for cases expiring in <= 30 days
  const thirtyDaysOut = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
  const soonExpiring = await prisma.case.findMany({
    where: {
      status: "ACTIVE",
      expiryDate: { gt: now, lte: thirtyDaysOut },
    },
    select: { id: true, caseNumber: true, expiryDate: true },
  });

  let reminderCount = 0;
  if (soonExpiring.length > 0) {
    const reviewers = await prisma.user.findMany({
      where: { role: { in: ["REVIEWER", "SUPER_ADMIN"] }, isActive: true },
      select: { id: true },
    });

    for (const c of soonExpiring) {
      const title = `Retention review due: ${c.caseNumber}`;
      for (const r of reviewers) {
        const existing = await prisma.notification.findFirst({
          where: { userId: r.id, title, readAt: null },
        });
        if (!existing) {
          await prisma.notification.create({
            data: {
              userId: r.id,
              title,
              body: `Case ${c.caseNumber} expires on ${c.expiryDate?.toISOString().slice(0, 10)}. Review or archive.`,
              link: `/cases/${c.id}`,
            },
          });
          reminderCount++;
        }
      }
    }
  }

  return { expiredCount: expiredCases.length, reminderCount };
}
