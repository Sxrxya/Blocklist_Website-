"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";

export default function SettingsPage() {
  const [me, setMe] = useState<any>(null);
  const [adminData, setAdminData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [appName, setAppName] = useState("Restricted Engagement Register");
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "RECRUITER", password: "" });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const meRes = await fetch("/api/auth/me").then((r) => r.json());
    setMe(meRes.user);
    if (meRes.config?.appName) setAppName(meRes.config.appName);

    const nRes = await fetch("/api/admin?section=notifications");
    if (nRes.ok) setNotifications((await nRes.json()).notifications || []);

    if (meRes.user?.role === "SUPER_ADMIN") {
      const aRes = await fetch("/api/admin");
      if (aRes.ok) setAdminData(await aRes.json());
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function start2fa() {
    const res = await fetch("/api/auth/2fa-setup", { method: "POST", body: JSON.stringify({}) });
    const d = await res.json();
    setQrUrl(d.qrDataUrl);
  }

  async function enable2fa() {
    const res = await fetch("/api/auth/2fa-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "enable", code: totpCode }),
    });
    const d = await res.json();
    if (res.ok) {
      setBackupCodes(d.backupCodes || []);
      setQrUrl(null);
      setMsg("Two-factor authentication enabled.");
      load();
    } else {
      setMsg(d.error);
    }
  }

  async function saveConfig(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_config", appName }),
    });
    setMsg("Branding configuration updated.");
    load();
  }

  async function createUser(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "create_user", ...newUser }),
    });
    setNewUser({ name: "", email: "", role: "RECRUITER", password: "" });
    setMsg("User created.");
    load();
  }

  return (
    <div className="min-h-screen bg-[var(--surface-page)] p-4 sm:p-6 max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Settings, Security &amp; Notifications</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Two-factor authentication, retention alerts, and Super Admin user/branding management
          </p>
        </div>
        <Link href="/dashboard" className="text-xs text-[#0FA4AF] font-medium">
          ← Dashboard
        </Link>
      </div>

      {msg && <div className="p-3 rounded-xl bg-[#0FA4AF]/15 border border-[#0FA4AF]/40 text-xs">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        {/* 2FA Card */}
        <div className="card-mist p-5 space-y-3">
          <h2 className="text-sm font-semibold">Two-Factor Authentication (TOTP)</h2>
          <div>Status: {me?.totpEnabled ? "Enabled" : "Not enabled"}</div>
          {!me?.totpEnabled && !qrUrl && (
            <button
              onClick={start2fa}
              className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
            >
              Configure 2FA
            </button>
          )}
          {qrUrl && (
            <div className="space-y-3">
              <img src={qrUrl} alt="2FA QR Code" className="w-36 h-36 rounded-xl border border-[var(--border-mist)]" />
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
                <button
                  onClick={enable2fa}
                  className="px-3.5 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold"
                >
                  Verify &amp; Enable
                </button>
              </div>
            </div>
          )}
          {backupCodes.length > 0 && (
            <div className="p-3 rounded-xl bg-[var(--surface-page)] border border-[var(--border-mist)]">
              <div className="font-semibold mb-1">Save your one-time backup codes:</div>
              <div className="font-mono grid grid-cols-2 gap-1">{backupCodes.map((b) => <span key={b}>{b}</span>)}</div>
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="card-mist p-5 space-y-3">
          <h2 className="text-sm font-semibold">Notifications &amp; Retention Reminders</h2>
          {notifications.length === 0 ? (
            <div className="opacity-70">No notifications.</div>
          ) : (
            <div className="divide-y divide-[var(--border-mist)] max-h-56 overflow-y-auto">
              {notifications.map((n) => (
                <div key={n.id} className="py-2">
                  <div className="font-medium">{n.title}</div>
                  <div className="opacity-70">{n.body}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Super Admin Section */}
      {me?.role === "SUPER_ADMIN" && adminData && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          <form onSubmit={saveConfig} className="card-mist p-5 space-y-3">
            <h2 className="text-sm font-semibold">Configurable Application Name</h2>
            <input
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
            />
            <button className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold">
              Save Branding
            </button>
          </form>

          <div className="card-mist p-5 space-y-3">
            <h2 className="text-sm font-semibold">Users &amp; Roles ({adminData.users?.length})</h2>
            <form onSubmit={createUser} className="grid grid-cols-2 gap-2">
              <input
                required
                placeholder="Full Name"
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
              <input
                required
                type="email"
                placeholder="Email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              >
                <option value="RECRUITER">Recruiter</option>
                <option value="CASE_OFFICER">Case Officer</option>
                <option value="REVIEWER">Reviewer</option>
                <option value="SUPER_ADMIN">Super Admin</option>
              </select>
              <input
                required
                type="password"
                placeholder="Initial Password"
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
              />
              <button className="col-span-2 py-2 rounded-xl bg-[#024950] text-white font-semibold">
                Add User
              </button>
            </form>
            <div className="divide-y divide-[var(--border-mist)]">
              {adminData.users?.map((u: any) => (
                <div key={u.id} className="py-2 flex items-center justify-between">
                  <span>{u.name} ({u.email})</span>
                  <span className="font-semibold">{u.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
