import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createUserSession, setSessionCookie, verifyPassword } from "@/lib/auth";
import { recordAudit } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password format." }, { status: 400 });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const user = await prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive) {
      await recordAudit({
        action: "LOGIN_FAILED",
        entityType: "USER",
        entityId: email,
        metadata: { reason: "unknown_or_inactive" },
      });
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      return NextResponse.json(
        { error: "Account temporarily locked due to repeated failed attempts. Try again later." },
        { status: 429 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      const nextCount = user.failedLoginCount + 1;
      const lockedUntil = nextCount >= 5 ? new Date(Date.now() + 15 * 60 * 1000) : null;
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: nextCount, lockedUntil },
      });
      await recordAudit({
        actorId: user.id,
        actorRole: user.role,
        action: "LOGIN_FAILED",
        entityType: "USER",
        entityId: user.id,
        metadata: { failedLoginCount: nextCount },
      });
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null },
    });

    const config = await prisma.appConfig.findUnique({ where: { id: "singleton" } });
    const session = await createUserSession({
      userId: user.id,
      mfaVerified: !user.totpEnabled,
      timeoutMins: config?.sessionTimeoutMins ?? 30,
    });

    await setSessionCookie(session.rawToken, session.expiresAt);

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: user.totpEnabled ? "LOGIN_PASSWORD_OK_MFA_PENDING" : "LOGIN_SUCCESS",
      entityType: "USER",
      entityId: user.id,
    });

    return NextResponse.json({
      requiresTwoFactor: user.totpEnabled,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Authentication service error." }, { status: 500 });
  }
}
