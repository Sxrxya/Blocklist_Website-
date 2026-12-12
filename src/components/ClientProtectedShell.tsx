"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell, ShellConfig, ShellUser } from "./AppShell";

export function ClientProtectedShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<ShellUser | null>(null);
  const [config, setConfig] = useState<ShellConfig>({
    appName: "Restricted Engagement Register",
    logoSvg: null,
  });
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    const cached = sessionStorage.getItem("rer_shell_cache");
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        if (parsed.user) setUser(parsed.user);
        if (parsed.config) setConfig(parsed.config);
      } catch {}
    }

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        if (!d.authenticated || !d.user) {
          sessionStorage.removeItem("rer_shell_cache");
          router.replace("/login");
          return;
        }
        setUser(d.user);
        if (d.config) setConfig(d.config);
        setUnread(d.unreadNotifications ?? 0);
        sessionStorage.setItem(
          "rer_shell_cache",
          JSON.stringify({ user: d.user, config: d.config })
        );
      })
      .catch(() => {});
  }, [router]);

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--surface-page)] text-xs opacity-70">
        Loading workspace...
      </div>
    );
  }

  return (
    <AppShell user={user} config={config} unreadNotifications={unread}>
      {children}
    </AppShell>
  );
}
