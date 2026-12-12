"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { ClientProtectedShell } from "@/components/ClientProtectedShell";

const STEPS = ["DRAFT", "UNDER_REVIEW", "AWAITING_RESPONSE", "ACTIVE"];

export default function CaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [role, setRole] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const [expiry, setExpiry] = useState("2027-12-31");
  const [safetyException, setSafetyException] = useState("");
  const [responseSummary, setResponseSummary] = useState("");

  async function load() {
    const [meRes, caseRes] = await Promise.all([
      fetch("/api/auth/me").then((r) => r.json()),
      fetch(`/api/cases/${id}`),
    ]);
    setRole(meRes.user?.role ?? "");
    if (!caseRes.ok) {
      const err = await caseRes.json();
      setError(err.error || "Unable to load case.");
      return;
    }
    setData(await caseRes.json());
  }

  useEffect(() => {
    load();
  }, [id]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/cases/${id}/evidence`, { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) setError(d.error);
    else load();
  }

  async function transition(targetStatus: string) {
    setError(null);
    const res = await fetch(`/api/cases/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "transition",
        targetStatus,
        decisionReason: reason || undefined,
        expiryDate: expiry || undefined,
        safetyExceptionWritten: safetyException || undefined,
      }),
    });
    const d = await res.json();
    if (!res.ok) setError(d.error);
    else {
      setReason("");
      load();
    }
  }

  async function addNote() {
    if (!note.trim()) return;
    await fetch(`/api/cases/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_note", content: note }),
    });
    setNote("");
    load();
  }

  async function addResponse() {
    if (!responseSummary.trim()) return;
    await fetch(`/api/cases/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_response", summary: responseSummary }),
    });
    setResponseSummary("");
    load();
  }

  if (error && !data) {
    return <ClientProtectedShell><div className="p-6 card-mist text-xs text-[#9F2F4A]">{error}</div></ClientProtectedShell>;
  }
  if (!data) {
    return <ClientProtectedShell><div className="p-6 card-mist text-xs opacity-70">Loading case...</div></ClientProtectedShell>;
  }

  const c = data.case;
  const subjectName = c.person?.fullName ?? c.college?.name ?? c.company?.legalName ?? "Subject";

  return (
    <ClientProtectedShell>
    <div className="space-y-5">
      <div className="rounded-2xl bg-gradient-to-r from-[#003135] to-[#024950] text-white p-6 border border-[#AFDDE5]/30 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs tabular-nums px-2.5 py-0.5 rounded-full bg-[#0FA4AF]/20 border border-[#AFDDE5]/30 text-[#AFDDE5]">
                {c.caseNumber}
              </span>
              <StatusBadge tone={c.level} />
              <StatusBadge tone="DRAFT" customLabel={c.status} />
            </div>
            <h1 className="font-heading text-2xl sm:text-3xl mt-2">
              {subjectName} — {c.category}
            </h1>
            <p className="text-xs text-[#AFDDE5]/80 mt-1">
              Incident: {c.incidentDate.slice(0, 10)} · Reporter: {c.reporterName} · Expiry:{" "}
              {c.expiryDate ? c.expiryDate.slice(0, 10) : "Not set"}
            </p>
          </div>
          <a
            href="/dashboard"
            className="px-3.5 py-2 rounded-xl text-xs border border-[#AFDDE5]/30 text-[#AFDDE5] hover:bg-[#003135]"
          >
            ← Back to Dashboard
          </a>
        </div>

        {/* Status Stepper */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {STEPS.map((st, idx) => {
            const reached = STEPS.indexOf(c.status) >= idx || c.status === st;
            return (
              <div
                key={st}
                className={`p-2.5 rounded-xl border ${
                  reached
                    ? "bg-[#0FA4AF]/20 border-[#0FA4AF] text-white"
                    : "bg-[#003135]/50 border-[#AFDDE5]/20 text-[#AFDDE5]/60"
                }`}
              >
                <div className="font-semibold">
                  {idx + 1}. {st.replace("_", " ")}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#9F2F4A]/15 border border-[#9F2F4A]/40 text-xs text-[#9F2F4A] dark:text-[#F6C4D0]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card-mist p-5 lg:col-span-2 space-y-4 text-xs">
          <h2 className="text-sm font-semibold">Factual Description</h2>
          <p className="leading-relaxed">{c.factualDescription}</p>
          {c.decisionReason && (
            <div className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
              <strong>Decision Reason:</strong> {c.decisionReason}
            </div>
          )}

          {/* Evidence Gallery */}
          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Evidence Gallery (Encrypted)</h3>
              {role === "CASE_OFFICER" && (
                <label className="cursor-pointer px-3 py-1.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold">
                  + Upload Evidence
                  <input type="file" className="hidden" onChange={handleUpload} />
                </label>
              )}
            </div>
            {c.evidence.length === 0 ? (
              <div className="opacity-70">No evidence uploaded yet.</div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {c.evidence.map((ev: any) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-xl border border-[var(--border-mist)] flex items-center justify-between"
                  >
                    <div>
                      <div className="font-medium">{ev.fileName}</div>
                      <div className="opacity-65 tabular-nums">
                        {(ev.sizeBytes / 1024).toFixed(1)} KB · {ev.scanStatus}
                      </div>
                    </div>
                    <a
                      href={`/api/evidence/${ev.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[#0FA4AF] font-semibold"
                    >
                      Open
                    </a>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Workflow Actions */}
          <div className="pt-3 border-t border-[var(--border-mist)] space-y-3">
            <h3 className="text-sm font-semibold">Workflow Actions</h3>
            {role === "CASE_OFFICER" && c.status === "DRAFT" && (
              <button
                onClick={() => transition("UNDER_REVIEW")}
                className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
              >
                Submit Draft for Review
              </button>
            )}

            {role === "REVIEWER" && (
              <div className="space-y-3">
                <input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Written decision reason (mandatory)..."
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={expiry}
                    onChange={(e) => setExpiry(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  />
                  <input
                    value={safetyException}
                    onChange={(e) => setSafetyException(e.target.value)}
                    placeholder="Optional written safety exception..."
                    className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  {c.status === "UNDER_REVIEW" && (
                    <button
                      onClick={() => transition("AWAITING_RESPONSE")}
                      className="px-3.5 py-2 rounded-xl border border-[var(--border-mist)]"
                    >
                      Request Subject Response
                    </button>
                  )}
                  {(c.status === "UNDER_REVIEW" || c.status === "AWAITING_RESPONSE" || c.status === "SUSPENDED") && (
                    <button
                      onClick={() => transition("ACTIVE")}
                      className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
                    >
                      Approve &amp; Activate
                    </button>
                  )}
                  {c.status === "ACTIVE" && (
                    <button
                      onClick={() => transition("SUSPENDED")}
                      className="px-3.5 py-2 rounded-xl bg-[#5B4B8A] text-white"
                    >
                      Suspend
                    </button>
                  )}
                  {(c.status === "UNDER_REVIEW" || c.status === "AWAITING_RESPONSE") && (
                    <button
                      onClick={() => transition("REJECTED")}
                      className="px-3.5 py-2 rounded-xl bg-[#9F2F4A] text-white"
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Subject Response */}
          <div className="pt-3 border-t border-[var(--border-mist)] space-y-2">
            <h3 className="text-sm font-semibold">Subject Responses</h3>
            {c.responses.map((r: any) => (
              <div key={r.id} className="p-2.5 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                {r.summary}
              </div>
            ))}
            {(role === "CASE_OFFICER" || role === "REVIEWER") && (
              <div className="flex gap-2">
                <input
                  value={responseSummary}
                  onChange={(e) => setResponseSummary(e.target.value)}
                  placeholder="Record subject's written response..."
                  className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
                <button
                  onClick={addResponse}
                  className="px-3.5 py-2 rounded-xl border border-[var(--border-mist)]"
                >
                  Save Response
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Timeline & Notes */}
        <div className="card-mist p-5 space-y-4 text-xs">
          <h2 className="text-sm font-semibold">Notes &amp; Audit Timeline</h2>
          <div className="flex gap-2">
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add note..."
              className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
            />
            <button onClick={addNote} className="px-3 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold">
              Add
            </button>
          </div>
          <div className="space-y-2">
            {c.notes.map((n: any) => (
              <div key={n.id} className="p-2.5 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                <div className="font-medium">{n.author.name}</div>
                <div className="mt-0.5">{n.content}</div>
              </div>
            ))}
          </div>
          <div className="space-y-3 border-l-2 border-[#AFDDE5] pl-3 pt-2">
            {data.timeline.map((t: any) => (
              <div key={t.id}>
                <div className="font-medium">{t.action}</div>
                <div className="opacity-65 tabular-nums">
                  {t.actor?.name ?? "System"} · {new Date(t.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
    </ClientProtectedShell>
  );
}
