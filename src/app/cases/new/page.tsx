"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function NewCasePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [subjectType, setSubjectType] = useState<"PERSON" | "COLLEGE" | "COMPANY">("PERSON");
  const [subjects, setSubjects] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [category, setCategory] = useState("Document Falsification");
  const [isPoorPerformanceOnly, setIsPoorPerformanceOnly] = useState(false);
  const [level, setLevel] = useState<"WATCH" | "RESTRICTED">("WATCH");
  const [incidentDate, setIncidentDate] = useState("2026-11-15");
  const [reporterName, setReporterName] = useState("");
  const [factualDescription, setFactualDescription] = useState("");
  const [expiryDate, setExpiryDate] = useState("2027-11-15");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("rer_draft_autosave");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.category) setCategory(parsed.category);
        if (parsed.factualDescription) setFactualDescription(parsed.factualDescription);
        if (parsed.reporterName) setReporterName(parsed.reporterName);
      } catch {}
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(
      "rer_draft_autosave",
      JSON.stringify({ category, factualDescription, reporterName })
    );
  }, [category, factualDescription, reporterName]);

  useEffect(() => {
    const endpoint =
      subjectType === "PERSON" ? "people" : subjectType === "COLLEGE" ? "colleges" : "companies";
    fetch(`/api/registers/${endpoint}`)
      .then((r) => r.json())
      .then((d) => {
        setSubjects(d.items || []);
        setSubjectId(d.items?.[0]?.id ?? "");
      });
  }, [subjectType]);

  async function submitDraft() {
    setError(null);
    const res = await fetch("/api/cases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subjectType,
        subjectId,
        category,
        isPoorPerformanceOnly,
        level: isPoorPerformanceOnly ? "WATCH" : level,
        incidentDate,
        reporterName,
        factualDescription,
        expiryDate,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || "Could not create draft.");
      return;
    }
    localStorage.removeItem("rer_draft_autosave");
    router.push(`/cases/${d.case.id}`);
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-3xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">New Draft Case</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Guided 3-step intake · Autosaved locally · Drafts require Reviewer approval
          </p>
        </div>
        <a href="/dashboard" className="text-xs text-[#0FA4AF] font-medium">
          ← Dashboard
        </a>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-[#9F2F4A]/15 border border-[#9F2F4A]/40 text-xs text-[#9F2F4A]">
          {error}
        </div>
      )}

      <div className="card-mist p-6 space-y-5 text-xs">
        <div className="flex gap-2">
          {[1, 2, 3].map((s) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`px-3 py-1.5 rounded-xl font-medium ${
                step === s ? "bg-[#0FA4AF] text-[#003135]" : "border border-[var(--border-mist)]"
              }`}
            >
              Step {s}
            </button>
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-4">
            <div>
              <label className="block font-medium mb-1">Subject Type</label>
              <select
                value={subjectType}
                onChange={(e) => setSubjectType(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              >
                <option value="PERSON">Person (18+ Student / Candidate)</option>
                <option value="COLLEGE">College</option>
                <option value="COMPANY">Company</option>
              </select>
            </div>
            <div>
              <label className="block font-medium mb-1">Select Subject</label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
            >
              Next: Incident Details →
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">Category</label>
                <input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Proposed Level</label>
                <select
                  value={isPoorPerformanceOnly ? "WATCH" : level}
                  disabled={isPoorPerformanceOnly}
                  onChange={(e) => setLevel(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                >
                  <option value="WATCH">Watch</option>
                  <option value="RESTRICTED">Restricted</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={isPoorPerformanceOnly}
                onChange={(e) => {
                  setIsPoorPerformanceOnly(e.target.checked);
                  if (e.target.checked) setLevel("WATCH");
                }}
              />
              <span>Poor performance alone (locked to Watch only per policy)</span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium mb-1">Incident Date</label>
                <input
                  type="date"
                  value={incidentDate}
                  onChange={(e) => setIncidentDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Proposed Expiry</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>
              <div>
                <label className="block font-medium mb-1">Reporter</label>
                <input
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="e.g. Verification Desk"
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium mb-1">Factual Description</label>
              <textarea
                rows={4}
                value={factualDescription}
                onChange={(e) => setFactualDescription(e.target.value)}
                placeholder="Objective, verifiable facts only..."
                className="w-full p-3 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
            </div>

            <button
              onClick={() => setStep(3)}
              className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
            >
              Next: Review &amp; Save →
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)] space-y-1">
              <div><strong>Category:</strong> {category}</div>
              <div><strong>Level:</strong> {isPoorPerformanceOnly ? "WATCH" : level}</div>
              <div><strong>Reporter:</strong> {reporterName}</div>
              <div><strong>Description:</strong> {factualDescription}</div>
            </div>
            <button
              onClick={submitDraft}
              className="px-5 py-2.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
            >
              Create Draft Case
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
