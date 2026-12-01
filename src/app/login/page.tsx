"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { MountainLakeBackdrop } from "@/components/ui/BrandArtwork";
import { CrestShieldIcon } from "@/components/ui/Icons";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [totpCode, setTotpCode] = useState("");
  const [step, setStep] = useState<"credentials" | "2fa">("credentials");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed.");
        return;
      }
      if (data.requiresTwoFactor) {
        setStep("2fa");
      } else {
        router.push("/dashboard");
        router.refresh();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify2fa(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/verify-2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: totpCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid verification code.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while verifying 2FA.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="relative min-h-screen flex items-center justify-center p-4 sm:p-6 bg-[#003135] overflow-hidden">
      <MountainLakeBackdrop />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md frosted-hero rounded-2xl p-7 text-white shadow-2xl"
      >
        <div className="flex items-center gap-3.5 mb-6">
          <div className="w-11 h-11 rounded-xl bg-[#0FA4AF]/20 border border-[#AFDDE5]/35 flex items-center justify-center text-[#AFDDE5]">
            <CrestShieldIcon size={22} />
          </div>
          <div>
            <h1 className="font-heading text-2xl text-white">Restricted Engagement Register</h1>
            <p className="text-xs text-[#AFDDE5]/80">Private Internal Compliance Portal</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-[#9F2F4A]/35 border border-[#F6C4D0]/40 text-xs text-[#F6C4D0]">
            {error}
          </div>
        )}

        {step === "credentials" ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#AFDDE5] mb-1.5">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@register.internal"
                className="w-full rounded-xl bg-[#003135]/75 border border-[#AFDDE5]/30 px-3.5 py-2.5 text-sm text-white placeholder-[#AFDDE5]/45 focus:outline-none focus:border-[#0FA4AF]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#AFDDE5] mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full rounded-xl bg-[#003135]/75 border border-[#AFDDE5]/30 px-3.5 py-2.5 text-sm text-white placeholder-[#AFDDE5]/45 focus:outline-none focus:border-[#0FA4AF]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold text-sm hover:brightness-105 transition disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify2fa} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#003135]/65 border border-[#AFDDE5]/25 text-xs text-[#AFDDE5]">
              Enter the 6-digit authenticator code or an 8-character backup code.
            </div>
            <div>
              <label className="block text-xs font-medium text-[#AFDDE5] mb-1.5">
                Verification Code
              </label>
              <input
                type="text"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                placeholder="123456"
                className="w-full rounded-xl bg-[#003135]/75 border border-[#AFDDE5]/30 px-3.5 py-2.5 text-sm text-white tracking-widest tabular-nums focus:outline-none focus:border-[#0FA4AF]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-[#0FA4AF] text-[#003135] font-semibold text-sm hover:brightness-105 transition disabled:opacity-60"
            >
              {loading ? "Verifying..." : "Verify & Continue"}
            </button>
          </form>
        )}

        <p className="mt-5 text-[11px] text-[#AFDDE5]/70 text-center">
          Authorized personnel only · No public indexing · All actions audit-logged
        </p>
      </motion.div>
    </div>
  );
}
