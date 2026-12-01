import { NextResponse } from "next/server";
import { clearSessionCookie, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAudit } from "@/lib/audit";

export async function POST() {
  const user = await getCurrentUser({ allowPendingMfa: true });
  if (user) {
    await prisma.userSession.delete({ where: { id: user.sessionId } }).catch(() => {});
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "LOGOUT",
      entityType: "USER",
      entityId: user.id,
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
