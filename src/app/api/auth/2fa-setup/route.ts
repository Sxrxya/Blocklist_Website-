import { NextRequest, NextResponse } from "next/server";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { getCurrentUser, verifyTotpCode } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { decryptText, encryptText, randomToken, sha256Hex } from "@/lib/crypto";
import { recordAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));

  if (body.action === "disable") {
    await prisma.twoFactorBackupCode.deleteMany({ where: { userId: user.id } });
    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: false, totpSecretEnc: null },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "TWO_FACTOR_DISABLED",
      entityType: "USER",
      entityId: user.id,
    });
    return NextResponse.json({ disabled: true });
  }

  if (body.action === "enable" && typeof body.code === "string") {
    const dbUser = await prisma.user.findUnique({ where: { id: user.id } });
    if (!dbUser?.totpSecretEnc) {
      return NextResponse.json({ error: "Generate a 2FA secret first." }, { status: 400 });
    }
    const secret = decryptText(dbUser.totpSecretEnc);
    if (!verifyTotpCode(secret, body.code)) {
      return NextResponse.json({ error: "Invalid TOTP code." }, { status: 400 });
    }

    const plainBackupCodes = Array.from({ length: 6 }, () =>
      randomToken(4).toUpperCase()
    );
    await prisma.twoFactorBackupCode.deleteMany({ where: { userId: user.id } });
    await prisma.twoFactorBackupCode.createMany({
      data: plainBackupCodes.map((c) => ({
        userId: user.id,
        codeHash: sha256Hex(c),
      })),
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { totpEnabled: true },
    });

    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "TWO_FACTOR_ENABLED",
      entityType: "USER",
      entityId: user.id,
    });

    return NextResponse.json({ enabled: true, backupCodes: plainBackupCodes });
  }

  // Generate new secret + QR
  const secret = authenticator.generateSecret();
  const config = await prisma.appConfig.findUnique({ where: { id: "singleton" } });
  const issuer = config?.appName ?? "Restricted Engagement Register";
  const otpauth = authenticator.keyuri(user.email, issuer, secret);
  const qrDataUrl = await QRCode.toDataURL(otpauth);

  await prisma.user.update({
    where: { id: user.id },
    data: { totpSecretEnc: encryptText(secret) },
  });

  return NextResponse.json({ secret, qrDataUrl });
}
