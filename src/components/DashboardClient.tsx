"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MountainLakeBackdrop } from "./ui/BrandArtwork";
import { StatusBadge } from "./ui/StatusBadge";

function CountUp({ value }: { value: number }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    let frame = 0;
    const totalFrames = 20;
    const timer = setInterval(() => {
      frame++;
      setDisplay(Math.round((value * frame) / totalFrames));
      if (frame >= totalFrames) clearInterval(timer);
    }, 18);
    return () => clearInterval(timer);
  }, [value]);
  return <span className="tabular-nums">{display.toLocaleString()}</span>;
}

export function DashboardClient({ userName, role }: { userName: string; role: string }) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    setError(null);
    try {
      const r = await fetch("/api/dashboard");
      const text = await r.text();
      const parsed = text ? JSON.parse(text) : null;
      if (!r.ok || !parsed || parsed.error) {
        setError(parsed?.error || "Could not load dashboard data.");
        return;
      }
      setData(parsed);
    } catch {
      setError("Network error while loading dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-32 rounded-2xl bg-[#AFDDE5]/30" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-[#AFDDE5]/25" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="card-mist p-6 text-xs space-y-3">
        <div className="font-semibold text-[#9F2F4A]">{error || "Dashboard unavailable."}</div>
        <button
          onClick={loadDashboard}
          className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const m = data.metrics;

  return (
    <div className="space-y-6">
      {/* Slim Hero Band */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className="relative rounded-2xl overflow-hidden bg-gradient-to-r from-[#003135] to-[#024950] text-white p-6 border border-[#AFDDE5]/30"
      >
        <MountainLakeBackdrop compact />
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-[#AFDDE5]/80">
              Compliance Overview · Role: {role.replace("_", " ")}
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl mt-1">Welcome, {userName}</h1>
            <p className="text-xs text-[#AFDDE5]/85 mt-1">
              {m.pendingApprovals} cases in review · {m.openAppeals} open appeals
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/screening"
              className="px-4 py-2 rounded-xl text-xs font-medium bg-[#003135]/75 border border-[#AFDDE5]/35 text-[#AFDDE5] hover:bg-[#003135] transition"
            >
              Run Screening
            </Link>
            {(role === "CASE_OFFICER" || role === "SUPER_ADMIN") && (
              <Link
                href="/registers/people"
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#0FA4AF] text-[#003135] hover:brightness-105 transition"
              >
                Open People Register
              </Link>
            )}
          </div>
        </div>
      </motion.div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          whileHover={{ y: -2 }}
          className="rounded-2xl p-5 bg-gradient-to-br from-[#003135] to-[#024950] text-white border border-[#AFDDE5]/30 shadow-soft"
        >
          <div className="text-xs text-[#AFDDE5]/80">Active Restricted</div>
          <div className="font-heading text-3xl mt-2">
            <CountUp value={m.activeRestricted} />
          </div>
          <div className="mt-3 text-[11px] text-[#AFDDE5]">
            People {m.breakdown.people} · Colleges {m.breakdown.colleges} · Companies{" "}
            {m.breakdown.companies}
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="card-mist p-5">
          <div className="text-xs text-[var(--text-secondary)]">Active Watch</div>
          <div className="font-heading text-3xl mt-2">
            <CountUp value={m.activeWatch} />
          </div>
          <div className="mt-3 text-xs font-medium text-[#5B4B8A] dark:text-[#D9D0F5]">
            Monitored engagements
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="card-mist p-5">
          <div className="text-xs text-[var(--text-secondary)]">Pending Approvals</div>
          <div className="font-heading text-3xl mt-2">
            <CountUp value={m.pendingApprovals} />
          </div>
          <div className="mt-3 text-xs font-medium text-[#0FA4AF]">
            Under review &amp; awaiting response
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -2 }} className="card-mist p-5">
          <div className="text-xs text-[var(--text-secondary)]">Total Screenings Logged</div>
          <div className="font-heading text-3xl mt-2">
            <CountUp value={m.totalScreenings} />
          </div>
          <div className="mt-3 text-xs font-medium text-[#1F6F54] dark:text-[#B5EAD7]">
            100% audit-recorded
          </div>
        </motion.div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card-mist p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-sm font-semibold">Screening Volume &amp; Flagged Matches</h2>
              <p className="text-xs text-[var(--text-secondary)]">6-month engagement checks</p>
            </div>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.charts.areaSeries}>
                <defs>
                  <linearGradient id="lagoonFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#0FA4AF" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="#0FA4AF" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="month" stroke="#54666B" fontSize={12} />
                <YAxis stroke="#54666B" fontSize={12} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="screenings"
                  stroke="#0FA4AF"
                  strokeWidth={2.5}
                  fill="url(#lagoonFill)"
                />
                <Area
                  type="monotone"
                  dataKey="flagged"
                  stroke="#9F2F4A"
                  strokeWidth={2}
                  fillOpacity={0}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-mist p-5">
          <h2 className="text-sm font-semibold mb-1">Case Distribution</h2>
          <p className="text-xs text-[var(--text-secondary)] mb-2">Restricted vs Watch vs Expired</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.charts.donutSeries}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={45}
                  outerRadius={68}
                  paddingAngle={3}
                >
                  {data.charts.donutSeries.map((entry: any) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-3 text-xs">
            {data.charts.donutSeries.map((d: any) => (
              <span key={d.name} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                {d.name}: <strong className="tabular-nums">{d.value}</strong>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Bar Chart + Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card-mist p-5">
          <h2 className="text-sm font-semibold mb-3">Active Cases by Register</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.charts.barSeries}>
                <XAxis dataKey="category" stroke="#54666B" fontSize={12} />
                <YAxis stroke="#54666B" fontSize={12} />
                <Tooltip />
                <Bar dataKey="restricted" fill="#9F2F4A" radius={[6, 6, 0, 0]} />
                <Bar dataKey="watch" fill="#5B4B8A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-mist p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Pending Approvals &amp; Appeals</h2>
            {role !== "RECRUITER" && (
              <Link href="/registers/people" className="text-xs text-[#0FA4AF] font-medium">
                View Registers
              </Link>
            )}
          </div>
          {role === "RECRUITER" ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Detailed case queues are restricted to Compliance Reviewers and Officers. Use Screening to check candidates and partners.
            </p>
          ) : data.pendingApprovals.length === 0 && data.openAppeals.length === 0 ? (
            <p className="text-xs text-[var(--text-secondary)]">No pending items in queue.</p>
          ) : (
            <div className="divide-y divide-[var(--border-mist)] text-xs">
              {data.pendingApprovals.map((c: any) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="py-2.5 flex items-center justify-between gap-2 hover:text-[#0FA4AF]"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {c.caseNumber} · {c.subjectName}
                    </div>
                    <div className="opacity-70 truncate">{c.category}</div>
                  </div>
                  <StatusBadge tone={c.level} />
                </Link>
              ))}
              {data.openAppeals.map((a: any) => (
                <Link
                  key={a.id}
                  href="/queues"
                  className="py-2.5 flex items-center justify-between gap-2 hover:text-[#0FA4AF]"
                >
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      Appeal · {a.caseNumber}
                    </div>
                    <div className="opacity-70 truncate">{a.subjectName}</div>
                  </div>
                  <StatusBadge tone="WATCH" customLabel="Appeal" />
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card-mist p-5 space-y-3">
          <h2 className="text-sm font-semibold">Upcoming Expiries &amp; Recent Activity</h2>
          {role === "RECRUITER" ? (
            <p className="text-xs text-[var(--text-secondary)]">
              Audit activity is visible to Reviewers and Super Admins.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-mist)] text-xs">
              {data.expiringSoon.map((c: any) => (
                <Link
                  key={c.id}
                  href={`/cases/${c.id}`}
                  className="py-2 flex items-center justify-between gap-2 hover:text-[#0FA4AF]"
                >
                  <span className="truncate">
                    {c.caseNumber} · {c.subjectName}
                  </span>
                  <span className="tabular-nums opacity-75 shrink-0">
                    {new Date(c.expiryDate).toLocaleDateString()}
                  </span>
                </Link>
              ))}
              {data.recentActivity.slice(0, 4).map((a: any) => (
                <div key={a.id} className="py-2 flex items-center justify-between gap-2">
                  <span className="truncate">
                    {a.action} · {a.actorName}
                  </span>
                  <span className="tabular-nums opacity-65 shrink-0">
                    {new Date(a.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
