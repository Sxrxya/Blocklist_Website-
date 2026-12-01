import { CaseLevel, CaseStatus, Role } from "@prisma/client";

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  REVIEWER: "Reviewer",
  CASE_OFFICER: "Case Officer",
  RECRUITER: "Recruiter",
};

export const Permissions = {
  canManageUsersAndSettings: (role: Role) => role === "SUPER_ADMIN",
  canViewAuditLog: (role: Role) => role === "SUPER_ADMIN" || role === "REVIEWER",
  canManageDataRequests: (role: Role) => role === "SUPER_ADMIN" || role === "REVIEWER",
  canCreateDraftCase: (role: Role) => role === "CASE_OFFICER",
  canUploadEvidence: (role: Role) => role === "CASE_OFFICER",
  canBulkUpload: (role: Role) => role === "CASE_OFFICER",
  canDecideCase: (role: Role) => role === "REVIEWER",
  canDecideAppeal: (role: Role) => role === "REVIEWER",
  canExportRestricted: (role: Role) => role === "SUPER_ADMIN" || role === "REVIEWER",
  canRunScreening: (role: Role) =>
    role === "SUPER_ADMIN" ||
    role === "REVIEWER" ||
    role === "CASE_OFFICER" ||
    role === "RECRUITER",
  canSeeFullCaseDetails: (role: Role) =>
    role === "SUPER_ADMIN" || role === "REVIEWER" || role === "CASE_OFFICER",
};

export interface CaseRuleInput {
  isPoorPerformanceOnly: boolean;
  level: CaseLevel;
}

export function validateCaseLevelRule(input: CaseRuleInput): { ok: boolean; error?: string } {
  if (input.isPoorPerformanceOnly && input.level === "RESTRICTED") {
    return {
      ok: false,
      error: "Poor performance alone can only be recorded as Watch, never Restricted.",
    };
  }
  return { ok: true };
}

export interface TransitionContext {
  actorId: string;
  actorRole: Role;
  currentStatus: CaseStatus;
  targetStatus: CaseStatus;
  createdById: string;
  evidenceCount: number;
  expiryDate: Date | null;
  responseCount: number;
  responseWindowEndsAt: Date | null;
  safetyExceptionWritten: string | null;
  decisionReason: string | null;
  now?: Date;
}

const ALLOWED_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  DRAFT: ["UNDER_REVIEW"],
  UNDER_REVIEW: ["AWAITING_RESPONSE", "ACTIVE", "REJECTED"],
  AWAITING_RESPONSE: ["ACTIVE", "REJECTED"],
  ACTIVE: ["SUSPENDED", "EXPIRED", "REMOVED"],
  REJECTED: [],
  SUSPENDED: ["ACTIVE", "REMOVED"],
  EXPIRED: [],
  REMOVED: [],
};

export function validateCaseTransition(ctx: TransitionContext): { ok: boolean; error?: string } {
  const allowed = ALLOWED_TRANSITIONS[ctx.currentStatus] || [];
  if (!allowed.includes(ctx.targetStatus)) {
    return {
      ok: false,
      error: `Invalid status transition from ${ctx.currentStatus} to ${ctx.targetStatus}.`,
    };
  }

  if (ctx.targetStatus === "UNDER_REVIEW") {
    if (ctx.actorRole !== "CASE_OFFICER") {
      return { ok: false, error: "Only a Case Officer can submit a draft for review." };
    }
    return { ok: true };
  }

  // Reviewer decisions
  if (
    ["AWAITING_RESPONSE", "ACTIVE", "REJECTED", "SUSPENDED", "REMOVED"].includes(
      ctx.targetStatus
    )
  ) {
    if (ctx.actorRole !== "REVIEWER") {
      return { ok: false, error: "Only a Reviewer can decide or change active case status." };
    }
    if (ctx.createdById === ctx.actorId) {
      return { ok: false, error: "Creator cannot approve or decide their own case." };
    }
    if (!ctx.decisionReason || ctx.decisionReason.trim().length < 5) {
      return { ok: false, error: "A written decision reason is required." };
    }
  }

  if (ctx.targetStatus === "ACTIVE") {
    if (ctx.evidenceCount < 1) {
      return { ok: false, error: "Activation requires at least one uploaded evidence file." };
    }
    if (!ctx.expiryDate) {
      return { ok: false, error: "Activation requires an expiry date." };
    }
    const now = ctx.now ?? new Date();
    const hasResponse = ctx.responseCount > 0;
    const windowLapsed =
      ctx.responseWindowEndsAt !== null && now.getTime() > ctx.responseWindowEndsAt.getTime();
    const hasSafetyException =
      Boolean(ctx.safetyExceptionWritten && ctx.safetyExceptionWritten.trim().length >= 10);

    if (!hasResponse && !windowLapsed && !hasSafetyException) {
      return {
        ok: false,
        error:
          "Activation requires a subject response, a lapsed response window, or a written safety exception by the Reviewer.",
      };
    }
  }

  return { ok: true };
}

export function validateAppealDecision(params: {
  actorId: string;
  actorRole: Role;
  caseApprovedById: string | null;
  decisionReason: string | null;
}): { ok: boolean; error?: string } {
  if (params.actorRole !== "REVIEWER") {
    return { ok: false, error: "Only a Reviewer can decide an appeal." };
  }
  if (params.caseApprovedById && params.caseApprovedById === params.actorId) {
    return {
      ok: false,
      error: "Appeals must be decided by a Reviewer who did not approve the original case.",
    };
  }
  if (!params.decisionReason || params.decisionReason.trim().length < 5) {
    return { ok: false, error: "A written decision reason is required for appeal outcomes." };
  }
  return { ok: true };
}

export interface RedactableSubjectDetail {
  id: string;
  subjectType: "PERSON" | "COLLEGE" | "COMPANY";
  displayName: string;
  subtitle: string;
  screeningOutcome: "RESTRICTED" | "WATCH" | "CLEAR";
  overview: Record<string, unknown>;
  cases: Array<{
    id: string;
    caseNumber: string;
    createdById: string;
    status: CaseStatus;
    level: CaseLevel;
    category: string;
    factualDescription: string;
    incidentDate: string;
    reporterName: string;
    decision: string | null;
    decisionReason: string | null;
    reviewDate: string | null;
    expiryDate: string | null;
    evidence: Array<{ id: string; fileName: string; mimeType: string; sizeBytes: number; scanStatus: string }>;
    responses: Array<{ id: string; summary: string; submittedAt: string }>;
    appeals: Array<{ id: string; reason: string; status: string; decisionReason: string | null; createdAt: string }>;
    notes: Array<{ id: string; authorName: string; content: string; createdAt: string }>;
  }>;
  timeline: Array<{ id: string; action: string; actorName: string; createdAt: string }>;
}

export function redactSubjectDetailForRole(
  detail: RedactableSubjectDetail,
  role: Role,
  userId: string
) {
  if (role === "RECRUITER") {
    return {
      redacted: true,
      id: detail.id,
      subjectType: detail.subjectType,
      displayName: detail.displayName,
      subtitle: detail.subtitle,
      screeningOutcome: detail.screeningOutcome,
      overview: null,
      cases: [],
      timeline: [],
    };
  }

  if (role === "CASE_OFFICER") {
    const visibleCases = detail.cases.filter((c) => c.createdById === userId);
    return {
      redacted: false,
      id: detail.id,
      subjectType: detail.subjectType,
      displayName: detail.displayName,
      subtitle: detail.subtitle,
      screeningOutcome: detail.screeningOutcome,
      overview: detail.overview,
      cases: visibleCases,
      timeline: detail.timeline,
    };
  }

  // SUPER_ADMIN & REVIEWER see full details
  return {
    redacted: false,
    ...detail,
  };
}
