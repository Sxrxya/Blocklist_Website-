"use client";

import React, { useEffect, useState } from "react";
import { StatusBadge } from "./ui/StatusBadge";
import { SubjectDetailModal } from "./SubjectDetailModal";
import { AddCaseModal } from "./AddCaseModal";

export function RegisterClient({
  type,
  role,
}: {
  type: "people" | "colleges" | "companies";
  role: string;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    params.set("level", "RESTRICTED");
    if (q) params.set("q", q);
    const res = await fetch(`/api/registers/${type}?${params.toString()}`);
    const data = await res.json();
    setItems(data.items || []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, [type]);

  async function deleteRecord(item: any) {
    setMenuOpenId(null);
    if (!window.confirm(`Delete "${item.name}" and its case record permanently?`)) return;
    const res = await fetch(`/api/registers/${type}/${item.id}/detail`, { method: "DELETE" });
    if (res.ok) {
      load();
    }
  }

  const title =
    type === "people" ? "People Register" : type === "colleges" ? "Colleges Register" : "Companies Register";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">{title}</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Click any row or card to inspect the centred detail popup.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {role !== "RECRUITER" && (
            <button
              onClick={() => setAddOpen(true)}
              className="px-4 py-1.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold text-xs hover:brightness-105 transition"
            >
              + Add {type === "people" ? "Person" : type === "colleges" ? "College" : "Company"}
            </button>
          )}
          <button
            onClick={() => setViewMode((v) => (v === "table" ? "cards" : "table"))}
            className="px-3 py-1.5 rounded-xl border border-[var(--border-mist)] text-xs"
          >
            {viewMode === "table" ? "Card View" : "Table View"}
          </button>
        </div>
      </div>

      {/* Filters */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          load();
        }}
        className="card-mist p-3.5 flex flex-wrap items-center gap-3"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, domain, code..."
          className="flex-1 min-w-0 w-full sm:w-auto px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)] text-xs focus:outline-none focus:border-[#0FA4AF]"
        />
        <button
          type="submit"
          className="w-full sm:w-auto px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold text-xs"
        >
          Search
        </button>
      </form>

      {loading ? (
        <div className="card-mist p-8 text-center text-xs opacity-70">Loading register...</div>
      ) : items.length === 0 ? (
        <div className="card-mist p-10 text-center space-y-2">
          <div className="text-sm font-semibold">No matching entries</div>
          <p className="text-xs opacity-70">Adjust your search or status filter.</p>
        </div>
      ) : viewMode === "table" ? (
        <div className="card-mist overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[var(--border-mist)] text-[11px] uppercase tracking-wider opacity-70">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Details</th>
                <th className="py-3 px-4">Case #</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Expiry</th>
                {role !== "RECRUITER" && <th className="py-3 px-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-mist)]">
              {items.map((item, idx) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedIdx(idx)}
                  className="cursor-pointer hover:bg-[#0FA4AF]/10 transition"
                >
                  <td className="py-3 px-4 font-semibold">{item.name}</td>
                  <td className="py-3 px-4 opacity-80">
                    {type === "people"
                      ? `${item.type} · ${item.collegeName}`
                      : type === "colleges"
                        ? `${item.city} · ${item.affiliationCode}`
                        : `${item.domain} · ${item.registrationNumber}`}
                  </td>
                  <td className="py-3 px-4 tabular-nums">{item.caseNumber ?? "—"}</td>
                  <td className="py-3 px-4">
                    <StatusBadge tone={item.outcome} />
                  </td>
                  <td className="py-3 px-4 tabular-nums">
                    {item.expiryDate ? item.expiryDate.slice(0, 10) : "—"}
                  </td>
                  {role !== "RECRUITER" && (
                    <td className="py-3 px-3 text-right relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => setMenuOpenId(menuOpenId === item.id ? null : item.id)}
                        className="px-2 py-1 rounded-lg hover:bg-[#AFDDE5]/30 text-sm font-bold"
                        aria-label={`Actions for ${item.name}`}
                      >
                        ⋮
                      </button>
                      {menuOpenId === item.id && (
                        <div className="absolute right-3 top-10 z-20 w-36 rounded-xl bg-[var(--surface-card)] border border-[var(--border-mist)] shadow-lg py-1 text-left">
                          <button
                            type="button"
                            onClick={() => deleteRecord(item)}
                            className="w-full px-3 py-2 text-xs text-[#9F2F4A] font-semibold hover:bg-[#9F2F4A]/10 text-left"
                          >
                            Delete Record
                          </button>
                        </div>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item, idx) => (
            <button
              key={item.id}
              onClick={() => setSelectedIdx(idx)}
              className="card-mist p-4 text-left hover:border-[#0FA4AF] transition space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold text-sm">{item.name}</div>
                <StatusBadge tone={item.outcome} />
              </div>
              <div className="text-xs opacity-75">
                {type === "people"
                  ? `${item.type} · ${item.collegeName}`
                  : type === "colleges"
                    ? `${item.city} · ${item.domain}`
                    : item.domain}
              </div>
              <div className="text-[11px] tabular-nums opacity-65">
                Case: {item.caseNumber ?? "None"}
              </div>
            </button>
          ))}
        </div>
      )}

      <SubjectDetailModal
        open={selectedIdx !== null}
        type={type}
        subjectId={selectedIdx !== null ? items[selectedIdx]?.id ?? null : null}
        role={role}
        onClose={() => setSelectedIdx(null)}
        onPrev={() => setSelectedIdx((i) => (i !== null && i > 0 ? i - 1 : i))}
        onNext={() => setSelectedIdx((i) => (i !== null && i < items.length - 1 ? i + 1 : i))}
        hasPrev={selectedIdx !== null && selectedIdx > 0}
        hasNext={selectedIdx !== null && selectedIdx < items.length - 1}
        onMutated={load}
      />

      <AddCaseModal
        open={addOpen}
        type={type}
        onClose={() => setAddOpen(false)}
        onCreated={load}
      />
    </div>
  );
}
