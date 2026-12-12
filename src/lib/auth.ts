import { cookies, headers } from "next/headers";
import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { prisma } from "./prisma";
import { randomToken, sha256Hex } from "./crypto";

export const SESSION_COOKIE_NAME = "rer_session";

const DEFAULT_TIMEOUT_MINS = Number(process.env.SESSION_TIMEOUT_MINUTES || 30);

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  totpEnabled: boolean;
  reducedMotion: boolean;
  sessionId: string;
  mfaVerified: boolean;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function verifyTotpCode(secret: string, token: string): boolean {
  authenticator.options = { window: 1 };
  return authenticator.check(token.replace(/\s+/g, ""), secret);
}

export async function createUserSession(params: {
  userId: string;
  mfaVerified: boolean;
  timeoutMins?: number;
}): Promise<{ rawToken: string; expiresAt: Date }> {
  const rawToken = randomToken(32);
  const tokenHash = sha256Hex(rawToken);
  const mins = params.timeoutMins ?? DEFAULT_TIMEOUT_MINS;
  const expiresAt = new Date(Date.now() + mins * 60 * 1000);

  const hdrs = await headers();
  const ip = hdrs.get("x-forwarded-for") || "local";
  const ua = hdrs.get("user-agent") || "unknown";

  await prisma.userSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      mfaVerified: params.mfaVerified,
      expiresAt,
      ipHash: sha256Hex(ip).slice(0, 16),
      userAgent: ua.slice(0, 200),
    },
  });

  return { rawToken, expiresAt };
}

export async function setSessionCookie(rawToken: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(options?: {
  allowPendingMfa?: boolean;
}): Promise<AuthenticatedUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!rawToken) return null;

  const tokenHash = sha256Hex(rawToken);
  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session || !session.user.isActive) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.userSession.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  if (session.user.totpEnabled && !session.mfaVerified && !options?.allowPendingMfa) {
    return null;
  }

  // Sliding session renewal (throttle DB writes to once every 5 minutes)
  const fiveMinsAgo = Date.now() - 5 * 60 * 1000;
  if (session.lastActiveAt.getTime() < fiveMinsAgo) {
    const newExpiry = new Date(Date.now() + DEFAULT_TIMEOUT_MINS * 60 * 1000);
    await prisma.userSession
      .update({
        where: { id: session.id },
        data: { lastActiveAt: new Date(), expiresAt: newExpiry },
      })
      .catch(() => {});
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    totpEnabled: session.user.totpEnabled,
    reducedMotion: session.user.reducedMotion,
    sessionId: session.id,
    mfaVerified: session.mfaVerified,
  };
}
