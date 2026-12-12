"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

export function AddCaseModal({
  open,
  type,
  onClose,
  onCreated,
}: {
  open: boolean;
  type: "people" | "colleges" | "companies";
  onClose: () => void;
  onCreated: () => void;
}) {
  const subjectType =
    type === "people" ? "PERSON" : type === "colleges" ? "COLLEGE" : "COMPANY";

  const [colleges, setColleges] = useState<any[]>([]);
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

  const [category, setCategory] = useState(
    type === "people"
      ? "Document Falsification"
      : type === "colleges"
        ? "Poor Placement Coordination"
        : "Unpaid Placement Fee"
  );
  const [incidentDate, setIncidentDate] = useState("2026-12-01");
  const [expiryDate, setExpiryDate] = useState("2027-12-01");
  const [reporterName, setReporterName] = useState("");
  const [factualDescription, setFactualDescription] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open && type === "people") {
      fetch("/api/registers/colleges?level=ALL")
        .then((r) => r.json())
        .then((d) => setColleges(d.items || []));
    }
  }, [open, type]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (type === "people" && !isAdult18Plus) {
      setError("Person must be confirmed aged 18+.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectType,
          category,
          isPoorPerformanceOnly: false,
          level: "RESTRICTED",
          incidentDate,
          expiryDate,
          reporterName,
          factualDescription,
          newSubject: {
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
          },
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || "Could not add entry.");
        return;
      }

      for (const file of evidenceFiles) {
        const fd = new FormData();
        fd.append("file", file);
        const evRes = await fetch(`/api/cases/${d.case.id}/evidence`, { method: "POST", body: fd });
        if (!evRes.ok) {
          const evErr = await evRes.json().catch(() => ({}));
          setError(`Case ${d.case.caseNumber} saved, but evidence "${file.name}" failed: ${evErr.error || "Upload error"}`);
          onCreated();
          return;
        }
      }

      setName("");
      setEmail("");
      setPhone("");
      setCity("");
      setDomain("");
      setAffiliationCode("");
      setRegistrationNumber("");
      setReporterName("");
      setFactualDescription("");
      setEvidenceFiles([]);
      onCreated();
      onClose();
    } finally {
      setSubmitting(false);
    }
  }

  const title =
    type === "people"
      ? "Add Restricted Person"
      : type === "colleges"
        ? "Add Restricted College"
        : "Add Restricted Company";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-6 bg-[#001F22]/65 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="card-mist w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-2xl overflow-hidden flex flex-col !rounded-none sm:!rounded-2xl"
          >
            <div className="bg-gradient-to-r from-[#003135] to-[#024950] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="font-heading text-xl">{title}</h2>
                <p className="text-xs text-[#AFDDE5]/80">
                  Auto-generates a unique case number and adds directly to the register.
                </p>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg border border-[#AFDDE5]/30 text-[#AFDDE5] hover:bg-[#003135]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
              {error && (
                <div className="p-3 rounded-xl bg-[#9F2F4A]/15 border border-[#9F2F4A]/40 text-[#9F2F4A]">
                  {error}
                </div>
              )}

              {type === "people" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">Full Name</label>
                    <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Type</label>
                    <select value={personType} onChange={(e) => setPersonType(e.target.value as any)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]">
                      <option value="CANDIDATE">Candidate</option>
                      <option value="STUDENT">Student</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Email</label>
                    <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Phone</label>
                    <input required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">College</label>
                    <select value={collegeId} onChange={(e) => setCollegeId(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]">
                      <option value="">Independent / None</option>
                      {colleges.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <label className="flex items-center gap-2 pt-5">
                    <input type="checkbox" checked={isAdult18Plus} onChange={(e) => setIsAdult18Plus(e.target.checked)} />
                    <span>Confirmed aged 18+</span>
                  </label>
                </div>
              )}

              {type === "colleges" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium mb-1">College Name</label>
                    <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">City</label>
                    <input required value={city} onChange={(e) => setCity(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">College Domain</label>
                    <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="college.edu" className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Affiliation Code</label>
                    <input required value={affiliationCode} onChange={(e) => setAffiliationCode(e.target.value)} placeholder="MH-COL-101" className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                </div>
              )}

              {type === "companies" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block font-medium mb-1">Company Legal Name</label>
                    <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Company Domain</label>
                    <input required value={domain} onChange={(e) => setDomain(e.target.value)} placeholder="company.example" className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                  <div>
                    <label className="block font-medium mb-1">Registration Number</label>
                    <input required value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="U72900MH2020PTC123456" className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-mist)]">
                <div>
                  <label className="block font-medium mb-1">Category</label>
                  <input required value={category} onChange={(e) => setCategory(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Reporter</label>
                  <input required value={reporterName} onChange={(e) => setReporterName(e.target.value)} placeholder="e.g. Placement Desk" className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Incident Date</label>
                  <input required type="date" value={incidentDate} onChange={(e) => setIncidentDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                </div>
                <div>
                  <label className="block font-medium mb-1">Expiry Date</label>
                  <input required type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
                </div>
              </div>

              <div>
                <label className="block font-medium mb-1">Factual Description</label>
                <textarea required rows={3} value={factualDescription} onChange={(e) => setFactualDescription(e.target.value)} placeholder="Objective, verifiable facts..." className="w-full p-3 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]" />
              </div>

              <div>
                <label className="block font-medium mb-1">Attach Evidence (Encrypted)</label>
                <input type="file" multiple onChange={(e) => setEvidenceFiles(Array.from(e.target.files || []))} className="w-full text-xs" />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-[var(--border-mist)]">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-5 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold disabled:opacity-50">
                  {submitting ? "Saving..." : "Save to Register"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
