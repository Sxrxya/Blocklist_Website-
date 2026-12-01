"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function QueuesPage() {
  const [cases, setCases] = useState<any[]>([]);
  const [appeals, setAppeals] = useState<any[]>([]);
  const [appealReason, setAppealReason] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  async function load() {
    const [cRes, aRes] = await Promise.all([fetch("/api/cases"), fetch("/api/appeals")]);
    if (cRes.ok) {
      const cd = await cRes.json();
      setCases((cd.cases || []).filter((c: any) => c.status === "UNDER_REVIEW" || c.status === "AWAITING_RESPONSE"));
    }
    if (aRes.ok) {
      const ad = await aRes.json();
      setAppeals(ad.appeals || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function decideAppeal(appealId: string, status: "UPHELD" | "OVERTURNED" | "DISMISSED") {
    setFeedback(null);
    const res = await fetch("/api/appeals", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ appealId, status, decisionReason: appealReason }),
    });
    const d = await res.json();
    if (!res.ok) setFeedback(d.error || "Appeal decision blocked.");
    else {
      setAppealReason("");
      setFeedback(`Appeal marked ${status}.`);
      load();
    }
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Approval &amp; Appeal Queues</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Side-by-side compliance review · Creators cannot approve own cases · Appeals require an independent Reviewer
          </p>
        </div>
        <Link href="/dashboard" className="text-xs text-[#0FA4AF] font-medium">
          ← Dashboard
        </Link>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-[#0FA4AF]/15 border border-[#0FA4AF]/40 text-xs">{feedback}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="card-mist p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Pending Case Approvals ({cases.length})</h2>
          {cases.length === 0 ? (
            <div className="opacity-70">No cases awaiting review.</div>
          ) : (
            cases.map((c) => (
              <Link
                key={c.id}
                href={`/cases/${c.id}`}
                className="block p-3.5 rounded-xl border border-[var(--border-mist)] hover:border-[#0FA4AF] space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold tabular-nums">{c.caseNumber}</span>
                  <StatusBadge tone={c.level} />
                </div>
                <div className="font-medium">
                  {c.person?.fullName ?? c.college?.name ?? c.company?.legalName}
                </div>
                <div className="opacity-70">
                  {c.category} · Submitted by {c.createdBy?.name} · {c.status}
                </div>
              </Link>
            ))
          )}
        </div>

        <div className="card-mist p-5 space-y-3 text-xs">
          <h2 className="text-sm font-semibold">Appeal Queue ({appeals.length})</h2>
          <input
            value={appealReason}
            onChange={(e) => setAppealReason(e.target.value)}
            placeholder="Written appeal decision reason..."
            className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          {appeals.length === 0 ? (
            <div className="opacity-70">No appeals logged.</div>
          ) : (
            appeals.map((a) => (
              <div key={a.id} className="p-3.5 rounded-xl border border-[var(--border-mist)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold tabular-nums">{a.case?.caseNumber}</span>
                  <StatusBadge tone="WATCH" customLabel={a.status} />
                </div>
                <div>{a.reason}</div>
                <div className="opacity-70">
                  Original Approver: {a.case?.approvedBy?.name ?? "None"}
                </div>
                {a.status === "OPEN" && (
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => decideAppeal(a.id, "UPHELD")}
                      className="px-3 py-1.5 rounded-lg border border-[var(--border-mist)]"
                    >
                      Uphold
                    </button>
                    <button
                      onClick={() => decideAppeal(a.id, "OVERTURNED")}
                      className="px-3 py-1.5 rounded-lg bg-[#1F6F54] text-white"
                    >
                      Overturn &amp; Remove
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
