"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function AuditPage() {
  const [logs, setLogs] = useState<any[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [details, setDetails] = useState("");
  const [reqType, setReqType] = useState<"CORRECTION" | "ERASURE">("CORRECTION");
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [aRes, dRes] = await Promise.all([
      fetch("/api/admin?section=audit"),
      fetch("/api/admin?section=data-requests"),
    ]);
    if (!aRes.ok) {
      setError("Audit log is restricted to Super Admins and Reviewers.");
      return;
    }
    setLogs((await aRes.json()).logs || []);
    if (dRes.ok) setRequests((await dRes.json()).requests || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function submitDataRequest(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "create_data_request",
        type: reqType,
        subjectType: "PERSON",
        subjectId,
        details,
      }),
    });
    setSubjectId("");
    setDetails("");
    load();
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Audit Log, Reports &amp; Privacy Requests</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Append-only audit trail · Watermarked restricted exports · Correction &amp; erasure tracking
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/export"
            className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold text-xs"
          >
            Download Restricted CSV Export
          </a>
          <Link href="/dashboard" className="px-3 py-2 text-xs text-[#0FA4AF] font-medium">
            ← Dashboard
          </Link>
        </div>
      </div>

      {error ? (
        <div className="card-mist p-6 text-xs text-[#9F2F4A]">{error}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="card-mist p-5 lg:col-span-2 text-xs space-y-3">
            <h2 className="text-sm font-semibold">Append-Only Audit Log (Latest 100)</h2>
            <div className="divide-y divide-[var(--border-mist)] max-h-[520px] overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">{l.action}</div>
                    <div className="opacity-70">
                      {l.actor?.name ?? "System"} ({l.actorRole ?? "SYSTEM"}) · {l.entityType}
                    </div>
                  </div>
                  <div className="tabular-nums opacity-65 shrink-0">
                    {new Date(l.createdAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card-mist p-5 text-xs space-y-4">
            <h2 className="text-sm font-semibold">Correction &amp; Erasure Requests</h2>
            <form onSubmit={submitDataRequest} className="space-y-2">
              <select
                value={reqType}
                onChange={(e) => setReqType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              >
                <option value="CORRECTION">Correction Request</option>
                <option value="ERASURE">Erasure Request</option>
              </select>
              <input
                required
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                placeholder="Subject ID or Email"
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
              <textarea
                required
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Request details..."
                className="w-full p-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
              <button className="w-full py-2 rounded-xl bg-[#024950] text-white font-semibold">
                Log Privacy Request
              </button>
            </form>
            <div className="divide-y divide-[var(--border-mist)]">
              {requests.map((r) => (
                <div key={r.id} className="py-2">
                  <div className="font-medium">
                    {r.type} · {r.status}
                  </div>
                  <div className="opacity-70">{r.details}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
