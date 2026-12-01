import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  const config = await prisma.appConfig.findUnique({ where: { id: "singleton" } }).catch(() => null);

  if (!user) {
    return NextResponse.json({
      authenticated: false,
      config: {
        appName: config?.appName ?? "Restricted Engagement Register",
        logoSvg: config?.logoSvg ?? null,
      },
    });
  }

  const unreadNotifications = await prisma.notification.count({
    where: { userId: user.id, readAt: null },
  });

  return NextResponse.json({
    authenticated: true,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      totpEnabled: user.totpEnabled,
      reducedMotion: user.reducedMotion,
    },
    unreadNotifications,
    config: {
      appName: config?.appName ?? "Restricted Engagement Register",
      logoSvg: config?.logoSvg ?? null,
      sessionTimeoutMins: config?.sessionTimeoutMins ?? 30,
      responseWindowDays: config?.responseWindowDays ?? 7,
      defaultRetentionDays: config?.defaultRetentionDays ?? 365,
    },
  });
}
