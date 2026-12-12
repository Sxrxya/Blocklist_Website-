"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ClientProtectedShell } from "@/components/ClientProtectedShell";

export default function NewCasePage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [subjectType, setSubjectType] = useState<"PERSON" | "COLLEGE" | "COMPANY">("PERSON");
  const [subjectMode, setSubjectMode] = useState<"new" | "existing">("new");
  const [subjects, setSubjects] = useState<any[]>([]);
  const [colleges, setColleges] = useState<any[]>([]);
  const [subjectId, setSubjectId] = useState("");

  // New subject fields (matched 1:1 with Detail Popup Overview)
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [personType, setPersonType] = useState<"STUDENT" | "CANDIDATE">("CANDIDATE");
  const [collegeId, setCollegeId] = useState("");
  const [isAdult18Plus, setIsAdult18Plus] = useState(true);
  const [city, setCity] = useState("");
  const [domain, setDomain] = useState("");
  const [affiliationCode, setAffiliationCode] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");

  // Case & Evidence fields (matched 1:1 with Detail Popup Case Details & Evidence tabs)
  const [category, setCategory] = useState("Document Falsification");
  const [isPoorPerformanceOnly, setIsPoorPerformanceOnly] = useState(false);
  const [level, setLevel] = useState<"WATCH" | "RESTRICTED">("RESTRICTED");
  const [incidentDate, setIncidentDate] = useState("2026-12-01");
  const [reporterName, setReporterName] = useState("");
  const [factualDescription, setFactualDescription] = useState("");
  const [expiryDate, setExpiryDate] = useState("2027-12-01");
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch("/api/registers/colleges?level=ALL")
      .then((r) => r.json())
      .then((d) => setColleges(d.items || []));
  }, []);

  useEffect(() => {
    const endpoint =
      subjectType === "PERSON" ? "people" : subjectType === "COLLEGE" ? "colleges" : "companies";
    fetch(`/api/registers/${endpoint}?level=ALL`)
      .then((r) => r.json())
      .then((d) => {
        setSubjects(d.items || []);
        setSubjectId(d.items?.[0]?.id ?? "");
      });
  }, [subjectType]);

  async function submitCase() {
    setError(null);
    if (subjectType === "PERSON" && subjectMode === "new" && !isAdult18Plus) {
      setError("Person must be confirmed 18+ years old.");
      return;
    }
    setSubmitting(true);
    try {
      const payload: any = {
        subjectType,
        category,
        isPoorPerformanceOnly,
        level: isPoorPerformanceOnly ? "WATCH" : level,
        incidentDate,
        reporterName,
        factualDescription,
        expiryDate,
      };

      if (subjectMode === "existing") {
        payload.subjectId = subjectId;
      } else {
        payload.newSubject = {
          name,
          email,
          phone,
          personType,
          collegeId: collegeId || null,
          isAdult18Plus,
          city,
          domain,
          affiliationCode,
          registrationNumber,
        };
      }

      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Could not create case.");
        return;
      }

      // Upload any attached evidence files to the new case
      for (const file of evidenceFiles) {
        const fd = new FormData();
        fd.append("file", file);
        await fetch(`/api/cases/${d.case.id}/evidence`, { method: "POST", body: fd });
      }

      const targetRegister =
        subjectType === "PERSON" ? "people" : subjectType === "COLLEGE" ? "colleges" : "companies";
      router.push(`/registers/${targetRegister}`);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ClientProtectedShell>
      <div className="max-w-3xl space-y-5">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Add Restricted / Watch Case</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            All fields match the register detail popup and add the entry directly to the table.
          </p>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-[#9F2F4A]/15 border border-[#9F2F4A]/40 text-xs text-[#9F2F4A]">
            {error}
          </div>
        )}

        <div className="card-mist p-6 space-y-5 text-xs">
          <div className="flex gap-2">
            {[1, 2].map((s) => (
              <button
                key={s}
                onClick={() => setStep(s)}
                className={`px-3.5 py-1.5 rounded-xl font-medium ${
                  step === s ? "bg-[#0FA4AF] text-[#003135]" : "border border-[var(--border-mist)]"
                }`}
              >
                {s === 1 ? "1. Subject Overview" : "2. Case Details & Evidence"}
              </button>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(["PERSON", "COLLEGE", "COMPANY"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSubjectType(t)}
                    className={`px-4 py-2 rounded-xl font-semibold transition ${
                      subjectType === t
                        ? "bg-[#0FA4AF] text-[#003135]"
                        : "border border-[var(--border-mist)]"
                    }`}
                  >
                    {t === "PERSON" ? "Person (18+)" : t === "COLLEGE" ? "College" : "Company"}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium mb-1">Entry Mode</label>
                  <select
                    value={subjectMode}
                    onChange={(e) => setSubjectMode(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  >
                    <option value="new">Add New {subjectType.toLowerCase()}</option>
                    <option value="existing">Select Existing {subjectType.toLowerCase()}</option>
                  </select>
                </div>
              </div>

              {subjectMode === "existing" ? (
                <div>
                  <label className="block font-medium mb-1">Select Existing Subject</label>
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
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">
                      {subjectType === "COMPANY" ? "Legal Name" : "Full Name"}
                    </label>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter name..."
                      className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                    />
                  </div>
                  {subjectType === "PERSON" && (
                    <>
                      <div>
                        <label className="block font-medium mb-1">Type</label>
                        <select
                          value={personType}
                          onChange={(e) => setPersonType(e.target.value as any)}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        >
                          <option value="CANDIDATE">Candidate</option>
                          <option value="STUDENT">Student</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Email</label>
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@example.edu"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Phone</label>
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+91 98200 00000"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">College</label>
                        <select
                          value={collegeId}
                          onChange={(e) => setCollegeId(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        >
                          <option value="">Independent / None</option>
                          {colleges.map((col) => (
                            <option key={col.id} value={col.id}>
                              {col.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className="flex items-center gap-2 pt-5">
                        <input
                          type="checkbox"
                          checked={isAdult18Plus}
                          onChange={(e) => setIsAdult18Plus(e.target.checked)}
                        />
                        <span>Confirmed aged 18+</span>
                      </label>
                    </>
                  )}
                  {subjectType === "COLLEGE" && (
                    <>
                      <div>
                        <label className="block font-medium mb-1">City</label>
                        <input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          placeholder="Pune"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Domain</label>
                        <input
                          value={domain}
                          onChange={(e) => setDomain(e.target.value)}
                          placeholder="college.edu"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Affiliation Code</label>
                        <input
                          value={affiliationCode}
                          onChange={(e) => setAffiliationCode(e.target.value)}
                          placeholder="MH-COL-101"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                    </>
                  )}
                  {subjectType === "COMPANY" && (
                    <>
                      <div>
                        <label className="block font-medium mb-1">Domain</label>
                        <input
                          value={domain}
                          onChange={(e) => setDomain(e.target.value)}
                          placeholder="company.example"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium mb-1">Registration Number</label>
                        <input
                          value={registrationNumber}
                          onChange={(e) => setRegistrationNumber(e.target.value)}
                          placeholder="U72900MH2020PTC123456"
                          className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                        />
                      </div>
                    </>
                  )}
                </div>
              )}

              <button
                onClick={() => setStep(2)}
                className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
              >
                Next: Case Details &amp; Evidence →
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
                  <label className="block font-medium mb-1">Level</label>
                  <select
                    value={isPoorPerformanceOnly ? "WATCH" : level}
                    disabled={isPoorPerformanceOnly}
                    onChange={(e) => setLevel(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  >
                    <option value="RESTRICTED">Restricted</option>
                    <option value="WATCH">Watch</option>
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
                <span>Poor performance alone (locked to Watch only)</span>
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
                  <label className="block font-medium mb-1">Expiry Date</label>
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
                  placeholder="Objective, verifiable facts..."
                  className="w-full p-3 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>

              <div>
                <label className="block font-medium mb-1">Attach Evidence Files (Encrypted)</label>
                <input
                  type="file"
                  multiple
                  onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []))}
                  className="w-full text-xs"
                />
                {evidenceFiles.length > 0 && (
                  <div className="mt-1 opacity-75">
                    {evidenceFiles.length} file(s) ready: {evidenceFiles.map((f) => f.name).join(", ")}
                  </div>
                )}
              </div>

              <button
                onClick={submitCase}
                disabled={submitting}
                className="px-5 py-2.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold disabled:opacity-50"
              >
                {submitting ? "Adding to Register..." : "Add Directly to Register"}
              </button>
            </div>
          )}
        </div>
      </div>
    </ClientProtectedShell>
  );
}
