"use client";

import React, { useEffect, useState } from "react";
import { ClientProtectedShell } from "@/components/ClientProtectedShell";

export default function SettingsPage() {
  const [me, setMe] = useState<any>(null);
  const [adminData, setAdminData] = useState<any>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [appName, setAppName] = useState("Restricted Engagement Register");
  const [sessionTimeoutMins, setSessionTimeoutMins] = useState(30);
  const [defaultRetentionDays, setDefaultRetentionDays] = useState(365);
  const [newUser, setNewUser] = useState({ name: "", email: "", role: "RECRUITER", password: "" });
  const [msg, setMsg] = useState<string | null>(null);

  async function load() {
    const meRes = await fetch("/api/auth/me").then((r) => r.json());
    setMe(meRes.user);
    if (meRes.config?.appName) setAppName(meRes.config.appName);
    if (meRes.config?.sessionTimeoutMins) setSessionTimeoutMins(meRes.config.sessionTimeoutMins);
    if (meRes.config?.defaultRetentionDays) setDefaultRetentionDays(meRes.config.defaultRetentionDays);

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
    const res = await fetch("/api/auth/2fa-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    const d = await res.json();
    setQrUrl(d.qrDataUrl);
    setTotpSecret(d.secret);
  }

  async function disable2fa() {
    await fetch("/api/auth/2fa-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "disable" }),
    });
    setMsg("Two-factor authentication disabled.");
    load();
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
      body: JSON.stringify({
        action: "update_config",
        appName,
        sessionTimeoutMins,
        defaultRetentionDays,
      }),
    });
    setMsg("System settings & branding updated.");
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

  async function toggleActive(userId: string) {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggle_user_active", userId }),
    });
    const d = await res.json();
    if (!res.ok) setMsg(d.error);
    else {
      setMsg("User status updated.");
      load();
    }
  }

  async function changeRole(userId: string, role: string) {
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update_user_role", userId, role }),
    });
    setMsg("User role updated.");
    load();
  }

  async function resetPassword(userId: string) {
    const pw = window.prompt("Enter new password for this user (min 8 chars):");
    if (!pw || pw.length < 8) return;
    await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_user_password", userId, newPassword: pw }),
    });
    setMsg("Password reset and account unlocked.");
  }

  async function runMaintenance() {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run_maintenance" }),
    });
    const d = await res.json();
    setMsg(`Maintenance complete: ${d.result?.expiredCount ?? 0} cases expired, ${d.result?.reminderCount ?? 0} reminders sent.`);
    load();
  }

  return (
    <ClientProtectedShell>
      <div className="space-y-5">
        <div>
          <h1 className="font-heading text-2xl sm:text-3xl">Admin, Security &amp; Settings</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Two-factor authentication, user management, branding, retention policies &amp; maintenance
          </p>
        </div>

        {msg && <div className="p-3 rounded-xl bg-[#0FA4AF]/15 border border-[#0FA4AF]/40 text-xs">{msg}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
          {/* 2FA Card */}
          <div className="card-mist p-5 space-y-3">
            <h2 className="text-sm font-semibold">Two-Factor Authentication (TOTP)</h2>
            <div>Status: {me?.totpEnabled ? "Enabled" : "Not enabled"}</div>
            {me?.totpEnabled && (
              <button
                onClick={disable2fa}
                className="px-3.5 py-2 rounded-xl border border-[#9F2F4A]/40 text-[#9F2F4A]"
              >
                Disable 2FA
              </button>
            )}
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
                {totpSecret && (
                  <div className="text-[11px] opacity-80">
                    Manual key: <code className="font-mono select-all">{totpSecret}</code>
                  </div>
                )}
                <div className="flex flex-col sm:flex-row gap-2">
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

        {/* Super Admin Controls */}
        {me?.role === "SUPER_ADMIN" && adminData && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
            <form onSubmit={saveConfig} className="card-mist p-5 space-y-3">
              <h2 className="text-sm font-semibold">System Branding &amp; Security Policy</h2>
              <div>
                <label className="block opacity-70 mb-1">Application Name</label>
                <input
                  value={appName}
                  onChange={(e) => setAppName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block opacity-70 mb-1">Session Timeout (mins)</label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={sessionTimeoutMins}
                    onChange={(e) => setSessionTimeoutMins(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  />
                </div>
                <div>
                  <label className="block opacity-70 mb-1">Default Retention (days)</label>
                  <input
                    type="number"
                    min={30}
                    max={3650}
                    value={defaultRetentionDays}
                    onChange={(e) => setDefaultRetentionDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button className="px-4 py-2 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold">
                  Save Settings
                </button>
                <button
                  type="button"
                  onClick={runMaintenance}
                  className="px-4 py-2 rounded-xl border border-[var(--border-mist)] hover:border-[#0FA4AF]"
                >
                  Run Expiry &amp; Retention Sweep
                </button>
                <a
                  href="/api/export"
                  className="px-4 py-2 rounded-xl border border-[var(--border-mist)] hover:border-[#0FA4AF]"
                >
                  Export CSV
                </a>
              </div>
            </form>

            <div className="card-mist p-5 space-y-3">
              <h2 className="text-sm font-semibold">Users &amp; Roles ({adminData.users?.length})</h2>
              <form onSubmit={createUser} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                  <option value="SUPER_ADMIN">Admin</option>
                </select>
                <input
                  required
                  type="password"
                  placeholder="Initial Password"
                  value={newUser.password}
                  onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                  className="px-3 py-2 rounded-xl border border-[var(--border-mist)] bg-[var(--surface-page)]"
                />
                <button className="sm:col-span-2 py-2 rounded-xl bg-[#024950] text-white font-semibold">
                  Add User
                </button>
              </form>
              <div className="divide-y divide-[var(--border-mist)] max-h-72 overflow-y-auto">
                {adminData.users?.map((u: any) => (
                  <div key={u.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-medium">
                        {u.name} {!u.isActive && <span className="text-[#9F2F4A]">(Inactive)</span>}
                      </div>
                      <div className="opacity-70">{u.email}</div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <select
                        value={u.role}
                        onChange={(e) => changeRole(u.id, e.target.value)}
                        className="px-2 py-1 rounded-lg border border-[var(--border-mist)] bg-[var(--surface-page)]"
                      >
                        <option value="RECRUITER">Recruiter</option>
                        <option value="CASE_OFFICER">Case Officer</option>
                        <option value="SUPER_ADMIN">Admin</option>
                      </select>
                      <button
                        onClick={() => resetPassword(u.id)}
                        className="px-2 py-1 rounded-lg border border-[var(--border-mist)]"
                      >
                        Reset PW
                      </button>
                      <button
                        onClick={() => toggleActive(u.id)}
                        className="px-2 py-1 rounded-lg border border-[#9F2F4A]/40 text-[#9F2F4A]"
                      >
                        {u.isActive ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </ClientProtectedShell>
  );
}
