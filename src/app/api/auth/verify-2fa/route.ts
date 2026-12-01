import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, verifyTotpCode } from "@/lib/auth";
import { decryptText, sha256Hex } from "@/lib/crypto";
import { recordAudit } from "@/lib/audit";

const schema = z.object({
  code: z.string().min(6).max(16),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser({ allowPendingMfa: true });
  if (!user) {
    return NextResponse.json({ error: "Session expired. Please sign in again." }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid verification code." }, { status: 400 });
  }

  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    include: { backupCodes: { where: { usedAt: null } } },
  });

  if (!dbUser || !dbUser.totpSecretEnc) {
    return NextResponse.json({ error: "Two-factor not configured." }, { status: 400 });
  }

  const secret = decryptText(dbUser.totpSecretEnc);
  const code = parsed.data.code.trim();
  let verified = verifyTotpCode(secret, code);

  if (!verified) {
    const codeHash = sha256Hex(code.toUpperCase());
    const match = dbUser.backupCodes.find((b) => b.codeHash === codeHash);
    if (match) {
      verified = true;
      await prisma.twoFactorBackupCode.update({
        where: { id: match.id },
        data: { usedAt: new Date() },
      });
    }
  }

  if (!verified) {
    return NextResponse.json({ error: "Invalid authenticator or backup code." }, { status: 401 });
  }

  await prisma.userSession.update({
    where: { id: user.sessionId },
    data: { mfaVerified: true },
  });

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "LOGIN_MFA_VERIFIED",
    entityType: "USER",
    entityId: user.id,
  });

  return NextResponse.json({ ok: true });
}
