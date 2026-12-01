import React from "react";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AppShell } from "./AppShell";

export async function ProtectedShell({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [config, unreadNotifications] = await Promise.all([
    prisma.appConfig.findUnique({ where: { id: "singleton" } }).catch(() => null),
    prisma.notification.count({ where: { userId: user.id, readAt: null } }).catch(() => 0),
  ]);

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        reducedMotion: user.reducedMotion,
      }}
      config={{
        appName: config?.appName ?? "Restricted Engagement Register",
        logoSvg: config?.logoSvg ?? null,
      }}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </AppShell>
  );
}
