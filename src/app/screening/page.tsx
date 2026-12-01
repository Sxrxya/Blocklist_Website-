"use client";

import React, { useState } from "react";
import Link from "next/link";
import { StatusBadge } from "@/components/ui/StatusBadge";

export default function ScreeningPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [domain, setDomain] = useState("");
  const [registrationNumber, setRegistrationNumber] = useState("");
  const [result, setResult] = useState<any>(null);
  const [bulkInput, setBulkInput] = useState("");
  const [bulkResults, setBulkResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  async function runSingle(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/screening", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, domain, registrationNumber }),
    });
    setResult(await res.json());
    setLoading(false);
  }

  async function runBulk() {
    const rows = bulkInput
      .split(/\r?\n/)
      .filter((l) => l.trim())
      .map((line) => {
        const [bName, bEmail, bPhone, bReg] = line.split(",").map((s) => s?.trim());
        return { name: bName, email: bEmail, phone: bPhone, registrationNumber: bReg };
      });
    if (rows.length === 0) return;
    setLoading(true);
    const res = await fetch("/api/screening", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rows }),
    });
    const d = await res.json();
    setBulkResults(d.results || []);
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Engagement Screening</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Every check is logged · Expired, Suspended, and Draft cases never block
          </p>
        </div>
        <Link href="/dashboard" className="text-xs text-[#0FA4AF] font-medium">
          ← Dashboard
        </Link>
      </div>

      {/* Large Central Search */}
      <form onSubmit={runSingle} className="card-mist p-6 space-y-4 text-xs">
        <h2 className="text-sm font-semibold">Single Candidate, College, or Company Check</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full Name / Legal Name"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          <input
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="Phone number"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="College / Company Domain"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          <input
            value={registrationNumber}
            onChange={(e) => setRegistrationNumber(e.target.value)}
            placeholder="Company Registration #"
            className="px-3.5 py-2.5 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
          >
            {loading ? "Screening..." : "Screen Now"}
          </button>
        </div>

        {result && (
          <div className="p-4 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)] flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="font-semibold">Screening Outcome</div>
              <div>{result.reason}</div>
              {result.matchedCaseNumbers?.length > 0 && (
                <div className="tabular-nums opacity-75">
                  Matched Cases: {result.matchedCaseNumbers.join(", ")}
                </div>
              )}
            </div>
            <StatusBadge tone={result.outcome} />
          </div>
        )}
      </form>

      {/* Bulk Screening */}
      <div className="card-mist p-6 space-y-3 text-xs">
        <h2 className="text-sm font-semibold">Bulk Screening Check (CSV lines: Name, Email, Phone, Reg#)</h2>
        <textarea
          rows={4}
          value={bulkInput}
          onChange={(e) => setBulkInput(e.target.value)}
          placeholder="Rohan Deshmukh, rohan.deshmukh@example.edu, , &#10;Kabir Sengupta, kabir.sengupta@example.edu, , "
          className="w-full p-3 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)] font-mono"
        />
        <button
          onClick={runBulk}
          className="px-4 py-2 rounded-xl bg-[#024950] text-white font-semibold"
        >
          Run Bulk Screening
        </button>

        {bulkResults.length > 0 && (
          <div className="divide-y divide-[var(--border-mist)] pt-2">
            {bulkResults.map((r, i) => (
              <div key={i} className="py-2 flex items-center justify-between gap-2">
                <span>
                  {r.input.name || r.input.email || "Row"} — {r.reason}
                </span>
                <StatusBadge tone={r.outcome} />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
