"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function BulkUploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  async function loadHistory() {
    const res = await fetch("/api/bulk-import");
    if (res.ok) {
      const d = await res.json();
      setHistory(d.history || []);
    }
  }

  useEffect(() => {
    loadHistory();
  }, []);

  async function runUpload(mode: "preview" | "commit") {
    if (!file) return;
    setMessage(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("mode", mode);
    const res = await fetch("/api/bulk-import", { method: "POST", body: fd });
    const d = await res.json();
    if (!res.ok) {
      setMessage(d.error || "Upload failed.");
      return;
    }
    if (mode === "preview") {
      setPreview(d);
    } else {
      setPreview(null);
      setFile(null);
      setMessage(`Imported ${d.createdCount} Draft cases. (${d.errors?.length ?? 0} rows skipped)`);
      loadHistory();
    }
  }

  async function undoImport(importId: string) {
    const res = await fetch("/api/bulk-import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "undo", importId }),
    });
    if (res.ok) {
      setMessage("Draft cases from that import have been safely undone.");
      loadHistory();
    }
  }

  function downloadTemplate() {
    const csv = [
      "fullName,email,phone,type,category,level,poorPerformanceOnly,incidentDate,reporter,description",
      "Ishaan Verma,ishaan.verma@example.edu,+91 98200 11223,CANDIDATE,Document Falsification,RESTRICTED,false,2026-11-10,Verification Desk,Submitted altered transcript.",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "rer-bulk-template.csv";
    a.click();
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Bulk Upload (CSV / XLSX)</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            All imported cases are saved as Draft · Formula injection blocked · Safe undo supported
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={downloadTemplate}
            className="px-3.5 py-2 rounded-xl border border-[var(--border-mist)] text-xs"
          >
            Download CSV Template
          </button>
          <Link href="/dashboard" className="px-3.5 py-2 rounded-xl text-xs text-[#0FA4AF] font-medium">
            ← Dashboard
          </Link>
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-[#0FA4AF]/15 border border-[#0FA4AF]/40 text-xs">{message}</div>
      )}

      <div className="card-mist p-6 space-y-4 text-xs">
        <div className="border-2 border-dashed border-[#AFDDE5] rounded-2xl p-8 text-center space-y-3">
          <div className="text-sm font-medium">Select or drop a CSV / XLSX file</div>
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-xs"
          />
          {file && <div className="font-semibold text-[#0FA4AF]">Selected: {file.name}</div>}
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => runUpload("preview")}
            disabled={!file}
            className="px-4 py-2 rounded-xl border border-[var(--border-mist)] disabled:opacity-40"
          >
            Validate &amp; Preview
          </button>
          <button
            onClick={() => runUpload("commit")}
            disabled={!file}
            className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold disabled:opacity-40"
          >
            Import as Drafts
          </button>
        </div>

        {preview && (
          <div className="space-y-3 pt-2">
            <div className="font-semibold">
              Preview: {preview.validCount} valid / {preview.errorCount} errors (of {preview.totalRows})
            </div>
            {preview.errors?.length > 0 && (
              <div className="p-3 rounded-xl bg-[#9F2F4A]/12 border border-[#9F2F4A]/35 space-y-1">
                {preview.errors.map((e: any, i: number) => (
                  <div key={i}>
                    Row {e.row}: {e.message}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card-mist p-5 space-y-3 text-xs">
        <h2 className="text-sm font-semibold">Import History</h2>
        {history.length === 0 ? (
          <div className="opacity-70">No bulk imports yet.</div>
        ) : (
          <div className="divide-y divide-[var(--border-mist)]">
            {history.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-medium">{h.fileName}</div>
                  <div className="opacity-70 tabular-nums">
                    Valid: {h.validRows} · Errors: {h.errorRows} · Status: {h.status}
                  </div>
                </div>
                {h.status === "COMPLETED" && (
                  <button
                    onClick={() => undoImport(h.id)}
                    className="px-3 py-1.5 rounded-lg border border-[#9F2F4A]/40 text-[#9F2F4A]"
                  >
                    Undo Drafts
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
