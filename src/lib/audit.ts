import { Prisma, Role } from "@prisma/client";
import { prisma } from "./prisma";
import { sha256Hex } from "./crypto";

export async function recordAudit(params: {
  actorId?: string | null;
  actorRole?: Role | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Prisma.InputJsonValue;
  ip?: string | null;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId ?? null,
        actorRole: params.actorRole ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: params.metadata ?? undefined,
        ipHash: params.ip ? sha256Hex(params.ip).slice(0, 16) : null,
      },
    });
  } catch (err) {
    console.error("Audit log write failed:", err);
  }
}
