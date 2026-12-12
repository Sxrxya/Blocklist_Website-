"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AuditLedgerIcon,
  BulkImportIcon,
  CollegePillarIcon,
  CompanyTowerIcon,
  CrestShieldIcon,
  DashboardCompassIcon,
  QueueScaleIcon,
  RegisterPeopleIcon,
  ScreeningRadarIcon,
  SettingsOrbitIcon,
} from "./ui/Icons";

export interface ShellUser {
  id: string;
  name: string;
  email: string;
  role: "SUPER_ADMIN" | "REVIEWER" | "CASE_OFFICER" | "RECRUITER";
  reducedMotion: boolean;
}

export interface ShellConfig {
  appName: string;
  logoSvg?: string | null;
}

export function AppShell({
  user,
  config,
  unreadNotifications = 0,
  children,
}: {
  user: ShellUser;
  config: ShellConfig;
  unreadNotifications?: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(user.reducedMotion);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");

  useEffect(() => {
    // Light mode is default; dark mode styling remains available for future toggle
    setDarkMode(false);
    document.documentElement.classList.remove("dark");
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("reduced-motion", reducedMotion);
  }, [reducedMotion]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setCmdOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function toggleDark() {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("rer_dark_mode", String(next));
    document.documentElement.classList.toggle("dark", next);
  }

  async function toggleReducedMotion() {
    const next = !reducedMotion;
    setReducedMotion(next);
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_reduced_motion", reducedMotion: next }),
    }).catch(() => {});
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const navItems =
    user.role === "RECRUITER"
      ? [{ href: "/registers/people", label: "People Register", Icon: RegisterPeopleIcon, show: true }]
      : [
          { href: "/dashboard", label: "Dashboard", Icon: DashboardCompassIcon, show: true },
          { href: "/screening", label: "Screening", Icon: ScreeningRadarIcon, show: true },
          { href: "/registers/people", label: "People Register", Icon: RegisterPeopleIcon, show: true },
          { href: "/registers/colleges", label: "Colleges", Icon: CollegePillarIcon, show: true },
          { href: "/registers/companies", label: "Companies", Icon: CompanyTowerIcon, show: true },
          {
            href: "/bulk-upload",
            label: "Bulk Upload",
            Icon: BulkImportIcon,
            show: true,
          },
          {
            href: "/audit",
            label: "Audit & Reports",
            Icon: AuditLedgerIcon,
            show: user.role === "SUPER_ADMIN",
          },
          {
            href: "/settings",
            label: "Admin & Settings",
            Icon: SettingsOrbitIcon,
            show: true,
          },
        ].filter((item) => item.show);

  const quickResults = navItems.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen flex bg-[var(--surface-page)] text-[var(--text-primary)] overflow-x-hidden">
      {/* Mobile Sidebar Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#001F22]/60 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen bg-[#003135] text-[#AFDDE5] border-r border-[#AFDDE5]/20 flex flex-col transition-all duration-200 ${
          collapsed ? "w-20" : "w-64"
        } ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="p-4 flex items-center justify-between border-b border-[#AFDDE5]/15">
          <Link href="/dashboard" className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#024950] border border-[#AFDDE5]/30 flex items-center justify-center shrink-0 text-[#AFDDE5]">
              {config.logoSvg ? (
                <span dangerouslySetInnerHTML={{ __html: config.logoSvg }} />
              ) : (
                <CrestShieldIcon size={20} />
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="text-sm font-semibold text-white truncate">{config.appName}</div>
                <div className="text-[11px] text-[#AFDDE5]/70 truncate">Internal Compliance</div>
              </div>
            )}
          </Link>
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="hidden lg:inline-flex p-1.5 rounded-lg hover:bg-[#024950] text-[#AFDDE5]/80"
            aria-label="Toggle sidebar"
          >
            {collapsed ? "»" : "«"}
          </button>
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 rounded-lg hover:bg-[#024950] text-[#AFDDE5]/80"
            aria-label="Close menu"
          >
            ✕
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            const Icon = item.Icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors duration-150 ${
                  active
                    ? "bg-[#0FA4AF] text-[#003135] font-semibold"
                    : "text-[#AFDDE5]/85 hover:bg-[#024950] hover:text-white"
                }`}
              >
                <Icon size={18} className="shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-[#AFDDE5]/15 space-y-2 text-xs">
          {!collapsed && (
            <div className="px-2 py-1.5 rounded-xl bg-[#024950]/70 border border-[#AFDDE5]/20">
              <div className="font-semibold text-white truncate">{user.name}</div>
              <div className="text-[11px] text-[#AFDDE5]/80">{user.role.replace("_", " ")}</div>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full px-3 py-2 rounded-xl border border-[#AFDDE5]/25 text-[#AFDDE5] hover:bg-[#024950] transition text-left"
          >
            {collapsed ? "Out" : "Sign out"}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-[var(--surface-card)]/90 backdrop-blur-md border-b border-[var(--border-mist)] px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden px-2.5 py-1.5 rounded-lg border border-[var(--border-mist)] text-xs"
            >
              Menu
            </button>
            <button
              onClick={() => setCmdOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)] text-xs text-[var(--text-secondary)] hover:border-[#0FA4AF] transition"
            >
              <ScreeningRadarIcon size={14} />
              <span className="hidden sm:inline">Quick search &amp; jump...</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[#AFDDE5]/30 text-[10px] font-semibold">Ctrl+K</kbd>
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 shrink-0">
            {user.role !== "RECRUITER" && (
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-mist)] text-xs font-medium hover:border-[#0FA4AF] transition"
              >
                <span>Alerts</span>
                {unreadNotifications > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#9F2F4A] text-white text-[10px] leading-none tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </Link>
            )}
            <button
              onClick={toggleReducedMotion}
              className="hidden"
              title="Toggle reduced motion"
            >
              {reducedMotion ? "Motion: Reduced" : "Motion: Smooth"}
            </button>
            <button
              onClick={toggleDark}
              className="hidden"
            >
              {darkMode ? "Light Mode" : "Dark Mode"}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Command Search Modal (Ctrl/Cmd + K) */}
      <AnimatePresence>
        {cmdOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-[#001F22]/65 backdrop-blur-sm flex items-start justify-center pt-20 p-4"
            onClick={() => setCmdOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              className="card-mist w-full max-w-lg p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Jump to screen (Dashboard, Screening, People, Queues...)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)] text-sm focus:outline-none focus:border-[#0FA4AF]"
              />
              <div className="divide-y divide-[var(--border-mist)] max-h-64 overflow-y-auto">
                {quickResults.map((item) => (
                  <button
                    key={item.href}
                    onClick={() => {
                      setCmdOpen(false);
                      router.push(item.href);
                    }}
                    className="w-full text-left px-3 py-2.5 text-xs hover:bg-[#0FA4AF]/15 rounded-lg flex items-center justify-between"
                  >
                    <span className="font-medium">{item.label}</span>
                    <span className="opacity-60">{item.href}</span>
                  </button>
                ))}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
