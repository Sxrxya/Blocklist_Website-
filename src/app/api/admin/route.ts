import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions } from "@/lib/permissions";
import { recordAudit } from "@/lib/audit";
import { runMaintenanceJobs } from "@/lib/jobs";

export async function GET(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const section = req.nextUrl.searchParams.get("section") || "overview";

  if (section === "audit") {
    if (!Permissions.canViewAuditLog(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const logs = await prisma.auditLog.findMany({
      take: 100,
      orderBy: { createdAt: "desc" },
      include: { actor: { select: { name: true, email: true, role: true } } },
    });
    return NextResponse.json({ logs });
  }

  if (section === "data-requests") {
    if (!Permissions.canManageDataRequests(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const requests = await prisma.dataRequest.findMany({ orderBy: { createdAt: "desc" } });
    return NextResponse.json({ requests });
  }

  if (section === "notifications") {
    const notifications = await prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
    });
    return NextResponse.json({ notifications });
  }

  if (!Permissions.canManageUsersAndSettings(user.role)) {
    return NextResponse.json({ error: "Only Super Admin can manage users and settings." }, { status: 403 });
  }

  const [users, config] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        totpEnabled: true,
        createdAt: true,
      },
    }),
    prisma.appConfig.findUnique({ where: { id: "singleton" } }),
  ]);

  return NextResponse.json({ users, config });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();

  if (body.action === "mark_notifications_read") {
    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null },
      data: { readAt: new Date() },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_reduced_motion") {
    await prisma.user.update({
      where: { id: user.id },
      data: { reducedMotion: Boolean(body.reducedMotion) },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "create_data_request") {
    if (!Permissions.canManageDataRequests(user.role)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const dr = await prisma.dataRequest.create({
      data: {
        type: body.type,
        subjectType: body.subjectType,
        subjectId: body.subjectId,
        details: body.details,
        status: "OPEN",
        handledById: user.id,
      },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: `DATA_REQUEST_${body.type}`,
      entityType: body.subjectType,
      entityId: body.subjectId,
    });
    return NextResponse.json({ request: dr }, { status: 201 });
  }

  if (!Permissions.canManageUsersAndSettings(user.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (body.action === "update_config") {
    const config = await prisma.appConfig.upsert({
      where: { id: "singleton" },
      update: {
        appName: String(body.appName || "Restricted Engagement Register"),
        logoSvg: body.logoSvg ? String(body.logoSvg) : null,
        responseWindowDays: Number(body.responseWindowDays || 7),
        sessionTimeoutMins: Number(body.sessionTimeoutMins || 30),
        defaultRetentionDays: Number(body.defaultRetentionDays || 365),
      },
      create: {
        id: "singleton",
        appName: String(body.appName || "Restricted Engagement Register"),
      },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "APP_CONFIG_UPDATED",
      entityType: "SYSTEM",
      entityId: "singleton",
    });
    return NextResponse.json({ config });
  }

  if (body.action === "create_user") {
    const passwordHash = await hashPassword(String(body.password || "Register@2026!"));
    const created = await prisma.user.create({
      data: {
        name: String(body.name),
        email: String(body.email).toLowerCase(),
        role: body.role,
        passwordHash,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_CREATED",
      entityType: "USER",
      entityId: created.id,
      metadata: { role: created.role },
    });
    return NextResponse.json({ user: created }, { status: 201 });
  }

  if (body.action === "toggle_user_active" && body.userId) {
    if (body.userId === user.id) {
      return NextResponse.json({ error: "You cannot deactivate yourself." }, { status: 400 });
    }
    const target = await prisma.user.findUnique({ where: { id: String(body.userId) } });
    if (!target) return NextResponse.json({ error: "User not found." }, { status: 404 });
    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { isActive: !target.isActive },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: updated.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
      entityType: "USER",
      entityId: target.id,
    });
    return NextResponse.json({ user: updated });
  }

  if (body.action === "update_user_role" && body.userId && body.role) {
    const updated = await prisma.user.update({
      where: { id: String(body.userId) },
      data: { role: body.role },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_ROLE_UPDATED",
      entityType: "USER",
      entityId: updated.id,
      metadata: { role: body.role },
    });
    return NextResponse.json({ user: updated });
  }

  if (body.action === "reset_user_password" && body.userId && body.newPassword) {
    const passwordHash = await hashPassword(String(body.newPassword));
    await prisma.user.update({
      where: { id: String(body.userId) },
      data: { passwordHash, failedLoginCount: 0, lockedUntil: null },
    });
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "USER_PASSWORD_RESET",
      entityType: "USER",
      entityId: String(body.userId),
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "run_maintenance") {
    const result = await runMaintenanceJobs();
    await recordAudit({
      actorId: user.id,
      actorRole: user.role,
      action: "MAINTENANCE_SWEEP_RUN",
      entityType: "SYSTEM",
      entityId: "singleton",
      metadata: result,
    });
    return NextResponse.json({ result });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}
