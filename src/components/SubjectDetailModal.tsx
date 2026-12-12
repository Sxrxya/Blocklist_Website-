"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { StatusBadge } from "./ui/StatusBadge";

type TabId = "overview" | "details" | "evidence" | "appeals" | "timeline" | "allcases";

export function SubjectDetailModal({
  open,
  type,
  subjectId,
  role,
  onClose,
  onPrev,
  onNext,
  hasPrev,
  hasNext,
  onMutated,
}: {
  open: boolean;
  type: "people" | "colleges" | "companies";
  subjectId: string | null;
  role: string;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  onMutated?: () => void;
}) {
  const [detail, setDetail] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<TabId>("overview");
  const [noteDraft, setNoteDraft] = useState("");
  const [decisionModal, setDecisionModal] = useState<{
    action: string;
    targetStatus?: string;
    label: string;
  } | null>(null);
  const [decisionReason, setDecisionReason] = useState("");
  const [safetyException, setSafetyException] = useState("");
  const [expiryInput, setExpiryInput] = useState("2027-12-31");
  const [feedback, setFeedback] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !subjectId) return;
    setLoading(true);
    setTab("overview");
    setFeedback(null);
    fetch(`/api/registers/${type}/${subjectId}/detail`)
      .then((r) => r.json())
      .then((d) => setDetail(d))
      .finally(() => setLoading(false));
  }, [open, type, subjectId]);

  useEffect(() => {
    if (open) closeBtnRef.current?.focus();
  }, [open]);

  function attemptClose() {
    if (noteDraft.trim().length > 0 || decisionReason.trim().length > 0) {
      if (!window.confirm("You have unsaved changes. Discard and close?")) return;
    }
    setNoteDraft("");
    setDecisionReason("");
    setDecisionModal(null);
    onClose();
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") attemptClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const primaryCase = detail?.cases?.[0] ?? null;

  async function submitNote() {
    if (!primaryCase || !noteDraft.trim()) return;
    const res = await fetch(`/api/cases/${primaryCase.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "add_note", content: noteDraft }),
    });
    if (res.ok) {
      setNoteDraft("");
      setFeedback("Note recorded.");
      const refreshed = await fetch(`/api/registers/${type}/${subjectId}/detail`).then((r) => r.json());
      setDetail(refreshed);
    }
  }

  async function confirmDecision() {
    if (!primaryCase || !decisionModal) return;
    setFeedback(null);
    if (decisionModal.action === "appeal") {
      const res = await fetch("/api/appeals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId: primaryCase.id, reason: decisionReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Could not log appeal.");
        return;
      }
      setDecisionModal(null);
      setDecisionReason("");
      setFeedback("Appeal logged and assigned to an independent Reviewer.");
    } else if (decisionModal.targetStatus) {
      const res = await fetch(`/api/cases/${primaryCase.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "transition",
          targetStatus: decisionModal.targetStatus,
          decisionReason,
          decision: decisionModal.label,
          expiryDate: expiryInput,
          safetyExceptionWritten: safetyException || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || "Transition blocked by compliance rules.");
        return;
      }
      setDecisionModal(null);
      setDecisionReason("");
      setSafetyException("");
      setFeedback(`Case transitioned to ${decisionModal.targetStatus}.`);
    }
    const refreshed = await fetch(`/api/registers/${type}/${subjectId}/detail`).then((r) => r.json());
    setDetail(refreshed);
    onMutated?.();
  }

  const initials = (detail?.displayName || "??")
    .split(" ")
    .slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-[#001F22]/65 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={attemptClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
            className="card-mist w-full h-full sm:h-auto sm:max-h-[88vh] sm:max-w-3xl overflow-hidden flex flex-col !rounded-none sm:!rounded-2xl"
          >
            {/* Abyss-to-Deep-Teal Header */}
            <div className="bg-gradient-to-r from-[#003135] to-[#024950] text-white p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-full bg-[#0FA4AF] text-[#003135] font-semibold flex items-center justify-center shrink-0">
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-heading text-xl truncate">
                      {loading ? "Loading..." : detail?.displayName ?? "Subject"}
                    </h2>
                    {detail?.screeningOutcome && <StatusBadge tone={detail.screeningOutcome} />}
                  </div>
                  <div className="text-xs text-[#AFDDE5]/85 truncate">
                    {detail?.subtitle ?? ""}
                    {primaryCase?.caseNumber ? ` · ${primaryCase.caseNumber}` : ""}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={onPrev}
                  disabled={!hasPrev}
                  className="p-2 rounded-lg border border-[#AFDDE5]/30 text-[#AFDDE5] hover:bg-[#003135] disabled:opacity-35"
                  aria-label="Previous"
                >
                  ←
                </button>
                <button
                  onClick={onNext}
                  disabled={!hasNext}
                  className="p-2 rounded-lg border border-[#AFDDE5]/30 text-[#AFDDE5] hover:bg-[#003135] disabled:opacity-35"
                  aria-label="Next"
                >
                  →
                </button>
                <button
                  ref={closeBtnRef}
                  onClick={attemptClose}
                  className="p-2 rounded-lg border border-[#AFDDE5]/30 text-[#AFDDE5] hover:bg-[#003135]"
                  aria-label="Close popup"
                >
                  ✕
                </button>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs opacity-70">Loading subject record...</div>
            ) : detail?.redacted ? (
              <div className="p-6 space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#5B4B8A]/10 border border-[#5B4B8A]/30">
                  <strong>Recruiter Access Level:</strong> Per compliance policy, Recruiters see only subject identity and screening status. Case reasons, evidence, and timelines are withheld by the server.
                </div>
                <div className="flex items-center justify-between p-4 rounded-xl border border-[var(--border-mist)]">
                  <div>
                    <div className="text-sm font-semibold">{detail.displayName}</div>
                    <div className="opacity-70">{detail.subtitle}</div>
                  </div>
                  <StatusBadge tone={detail.screeningOutcome} />
                </div>
              </div>
            ) : (
              <>
                {/* Tabs */}
                <div className="flex items-center gap-1 px-5 pt-2 border-b border-[var(--border-mist)] overflow-x-auto text-xs">
                  {(
                    [
                      ["overview", "Overview"],
                      ["details", "Case details"],
                      ["evidence", "Evidence"],
                      ["appeals", "Response & appeals"],
                      ["timeline", "Timeline"],
                      ["allcases", "All cases"],
                    ] as Array<[TabId, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setTab(id)}
                      className={`px-3 py-2.5 border-b-2 whitespace-nowrap transition ${
                        tab === id
                          ? "border-[#0FA4AF] font-semibold text-[var(--text-primary)]"
                          : "border-transparent opacity-70 hover:opacity-100"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {/* Body */}
                <div className="p-5 overflow-y-auto flex-1 text-xs space-y-4">
                  {feedback && (
                    <div className="p-3 rounded-xl bg-[#0FA4AF]/15 border border-[#0FA4AF]/40 font-medium">
                      {feedback}
                    </div>
                  )}

                  {tab === "overview" && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {Object.entries(detail?.overview ?? {}).map(([k, v]) => {
                        const label =
                          k === "isAdult18Plus"
                            ? "Age 18+ Verified"
                            : k === "affiliationCode"
                              ? "Affiliation Code"
                              : k === "registrationNumber"
                                ? "Registration Number"
                                : k;
                        const val = k === "isAdult18Plus" ? (v ? "Yes (18+)" : "No") : String(v);
                        return (
                          <div key={k} className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                            <div className="opacity-65 capitalize">{label}</div>
                            <div className="font-medium mt-0.5 tabular-nums">{val}</div>
                          </div>
                        );
                      })}
                      {primaryCase && (
                        <>
                          <div className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                            <div className="opacity-65">Active / Latest Case</div>
                            <div className="font-medium mt-0.5 tabular-nums">
                              {primaryCase.caseNumber} · {primaryCase.status}
                            </div>
                          </div>
                          <div className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                            <div className="opacity-65">Expiry Date</div>
                            <div className="font-medium mt-0.5 tabular-nums">
                              {primaryCase.expiryDate ? primaryCase.expiryDate.slice(0, 10) : "Not set"}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}

                  {tab === "details" &&
                    (primaryCase ? (
                      <div className="space-y-3">
                        <div>
                          <div className="opacity-65">Category &amp; Level</div>
                          <div className="font-semibold mt-0.5">
                            {primaryCase.category} ({primaryCase.level})
                          </div>
                        </div>
                        <div>
                          <div className="opacity-65">Factual Description</div>
                          <p className="mt-1 leading-relaxed">{primaryCase.factualDescription}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <div className="opacity-65">Incident Date</div>
                            <div className="tabular-nums">{primaryCase.incidentDate.slice(0, 10)}</div>
                          </div>
                          <div>
                            <div className="opacity-65">Reporter</div>
                            <div>{primaryCase.reporterName}</div>
                          </div>
                        </div>
                        {primaryCase.decisionReason && (
                          <div className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
                            <strong>Decision Reason:</strong> {primaryCase.decisionReason}
                          </div>
                        )}
                        <div className="pt-2 space-y-2">
                          <label className="block font-medium">Add Internal Note</label>
                          <div className="flex gap-2">
                            <input
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              placeholder="Record factual follow-up note..."
                              className="flex-1 px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                            />
                            <button
                              onClick={submitNote}
                              className="px-3.5 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
                            >
                              Add Note
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="opacity-70">No documented cases on record for this subject.</div>
                    ))}

                  {tab === "evidence" &&
                    (primaryCase?.evidence?.length ? (
                      <div className="space-y-2">
                        {primaryCase.evidence.map((ev: any) => (
                          <div
                            key={ev.id}
                            className="p-3 rounded-xl border border-[var(--border-mist)] flex items-center justify-between"
                          >
                            <div>
                              <div className="font-medium">{ev.fileName}</div>
                              <div className="opacity-65 tabular-nums">
                                {(ev.sizeBytes / 1024).toFixed(1)} KB · Scan: {ev.scanStatus}
                              </div>
                            </div>
                            <a
                              href={`/api/evidence/${ev.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[#0FA4AF] font-semibold"
                            >
                              Download / Preview
                            </a>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="opacity-70">No evidence files uploaded.</div>
                    ))}

                  {tab === "appeals" &&
                    (primaryCase ? (
                      <div className="space-y-3">
                        <div className="font-semibold">Subject Responses</div>
                        {primaryCase.responses.length === 0 ? (
                          <div className="opacity-70">No subject response recorded.</div>
                        ) : (
                          primaryCase.responses.map((r: any) => (
                            <div key={r.id} className="p-3 rounded-xl border border-[var(--border-mist)]">
                              <div>{r.summary}</div>
                              <div className="opacity-60 mt-1 tabular-nums">{r.submittedAt.slice(0, 10)}</div>
                            </div>
                          ))
                        )}
                        <div className="font-semibold pt-2">Appeals</div>
                        {primaryCase.appeals.length === 0 ? (
                          <div className="opacity-70">No appeals logged.</div>
                        ) : (
                          primaryCase.appeals.map((a: any) => (
                            <div key={a.id} className="p-3 rounded-xl border border-[var(--border-mist)]">
                              <div className="font-medium">Status: {a.status}</div>
                              <div className="mt-1">{a.reason}</div>
                              {a.decisionReason && (
                                <div className="mt-1 opacity-75">Outcome: {a.decisionReason}</div>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    ) : (
                      <div className="opacity-70">No case selected.</div>
                    ))}

                  {tab === "timeline" &&
                    (detail?.timeline?.length ? (
                      <div className="space-y-3 border-l-2 border-[#AFDDE5] pl-3">
                        {detail.timeline.map((t: any) => (
                          <div key={t.id}>
                            <div className="font-medium">{t.action}</div>
                            <div className="opacity-65 tabular-nums">
                              {t.actorName} · {new Date(t.createdAt).toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="opacity-70">No timeline events yet.</div>
                    ))}

                  {tab === "allcases" &&
                    (detail?.cases?.length ? (
                      <div className="space-y-2">
                        {detail.cases.map((c: any) => (
                          <Link
                            key={c.id}
                            href={`/cases/${c.id}`}
                            className="block p-3 rounded-xl border border-[var(--border-mist)] hover:border-[#0FA4AF]"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold tabular-nums">{c.caseNumber}</span>
                              <StatusBadge tone={c.level} />
                            </div>
                            <div className="opacity-75 mt-1">
                              {c.category} · Status: {c.status}
                            </div>
                          </Link>
                        ))}
                      </div>
                    ) : (
                      <div className="opacity-70">No cases found.</div>
                    ))}

                  {/* Confirmation dialog inside popup */}
                  {decisionModal && (
                    <div className="p-4 rounded-xl border-2 border-[#0FA4AF] bg-[var(--surface-page)] space-y-3">
                      <div className="font-semibold">Confirm: {decisionModal.label}</div>
                      <textarea
                        value={decisionReason}
                        onChange={(e) => setDecisionReason(e.target.value)}
                        placeholder="Mandatory written reason..."
                        rows={2}
                        className="w-full p-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-card)]"
                      />
                      {decisionModal.targetStatus === "ACTIVE" && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div>
                            <label className="block opacity-70 mb-1">Expiry Date</label>
                            <input
                              type="date"
                              value={expiryInput}
                              onChange={(e) => setExpiryInput(e.target.value)}
                              className="w-full p-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-card)]"
                            />
                          </div>
                          <div>
                            <label className="block opacity-70 mb-1">Safety Exception (optional)</label>
                            <input
                              value={safetyException}
                              onChange={(e) => setSafetyException(e.target.value)}
                              placeholder="Written override if no response"
                              className="w-full p-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-card)]"
                            />
                          </div>
                        </div>
                      )}
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => setDecisionModal(null)}
                          className="px-3 py-1.5 rounded-lg border border-[var(--border-mist)]"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={confirmDecision}
                          className="px-3.5 py-1.5 rounded-lg bg-[#0FA4AF] text-[#003135] font-semibold"
                        >
                          Confirm Decision
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Actions */}
                <div className="px-5 py-3.5 border-t border-[var(--border-mist)] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap gap-2">
                    {primaryCase && (
                      <Link
                        href={`/cases/${primaryCase.id}`}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-mist)] hover:border-[#0FA4AF]"
                      >
                        Open Full Case Page
                      </Link>
                    )}
                    {(role === "SUPER_ADMIN" || role === "REVIEWER") && (
                      <a
                        href="/api/export"
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-mist)] hover:border-[#0FA4AF]"
                      >
                        Export
                      </a>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {primaryCase && role !== "RECRUITER" && (
                      <button
                        onClick={() => setDecisionModal({ action: "appeal", label: "Log Appeal" })}
                        className="px-3 py-1.5 rounded-lg border border-[var(--border-mist)]"
                      >
                        Log Appeal
                      </button>
                    )}
                    {primaryCase && (role === "REVIEWER" || role === "SUPER_ADMIN") && (
                      <>
                        <button
                          onClick={() =>
                            setDecisionModal({
                              action: "transition",
                              targetStatus: "SUSPENDED",
                              label: "Suspend Case",
                            })
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#5B4B8A] text-white"
                        >
                          Suspend
                        </button>
                        <button
                          onClick={() =>
                            setDecisionModal({
                              action: "transition",
                              targetStatus: "REMOVED",
                              label: "Remove from Register",
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-[#9F2F4A] text-white font-semibold"
                        >
                          Remove
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
