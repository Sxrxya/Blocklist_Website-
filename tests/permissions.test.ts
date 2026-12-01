import { describe, it, expect } from "vitest";
import {
  Permissions,
  redactSubjectDetailForRole,
  validateAppealDecision,
  validateCaseLevelRule,
  validateCaseTransition,
} from "../src/lib/permissions";

describe("Role Permissions", () => {
  it("enforces Super Admin vs Reviewer vs Case Officer vs Recruiter", () => {
    expect(Permissions.canManageUsersAndSettings("SUPER_ADMIN")).toBe(true);
    expect(Permissions.canManageUsersAndSettings("REVIEWER")).toBe(false);

    expect(Permissions.canDecideCase("REVIEWER")).toBe(true);
    expect(Permissions.canDecideCase("CASE_OFFICER")).toBe(false);
    expect(Permissions.canDecideCase("RECRUITER")).toBe(false);

    expect(Permissions.canCreateDraftCase("CASE_OFFICER")).toBe(true);
    expect(Permissions.canCreateDraftCase("REVIEWER")).toBe(false);
    expect(Permissions.canCreateDraftCase("RECRUITER")).toBe(false);

    expect(Permissions.canRunScreening("RECRUITER")).toBe(true);
    expect(Permissions.canSeeFullCaseDetails("RECRUITER")).toBe(false);
  });

  it("redacts Candidate Detail Popup for Recruiter on the server", () => {
    const fullDetail = {
      id: "p1",
      subjectType: "PERSON" as const,
      displayName: "Rohan Deshmukh",
      subtitle: "Candidate · Deccan Valley Institute",
      screeningOutcome: "RESTRICTED" as const,
      overview: { email: "rohan@example.edu", phone: "+91 98200 00142" },
      cases: [
        {
          id: "c1",
          caseNumber: "RER-2026-0142",
          createdById: "officer1",
          status: "ACTIVE" as const,
          level: "RESTRICTED" as const,
          category: "Document Falsification",
          factualDescription: "Submitted forged certificate",
          incidentDate: "2026-10-14",
          reporterName: "HR Desk",
          decision: "Approved",
          decisionReason: "Verified forgery",
          reviewDate: "2026-11-14",
          expiryDate: "2027-06-30",
          evidence: [{ id: "e1", fileName: "cert.pdf", mimeType: "application/pdf", sizeBytes: 1024, scanStatus: "CLEAN" }],
          responses: [],
          appeals: [],
          notes: [{ id: "n1", authorName: "A. Mehta", content: "Internal note", createdAt: "2026-11-14" }],
        },
      ],
      timeline: [{ id: "t1", action: "CASE_APPROVED", actorName: "A. Mehta", createdAt: "2026-11-14" }],
    };

    const recruiterView = redactSubjectDetailForRole(fullDetail, "RECRUITER", "rec1");
    expect(recruiterView.redacted).toBe(true);
    expect(recruiterView.screeningOutcome).toBe("RESTRICTED");
    expect(recruiterView.overview).toBeNull();
    expect(recruiterView.cases).toHaveLength(0);
    expect(recruiterView.timeline).toHaveLength(0);

    const reviewerView = redactSubjectDetailForRole(fullDetail, "REVIEWER", "rev1");
    expect(reviewerView.redacted).toBe(false);
    expect(reviewerView.cases).toHaveLength(1);
    expect(reviewerView.cases[0].evidence).toHaveLength(1);

    const otherOfficerView = redactSubjectDetailForRole(fullDetail, "CASE_OFFICER", "officer2");
    expect(otherOfficerView.cases).toHaveLength(0);

    const ownerOfficerView = redactSubjectDetailForRole(fullDetail, "CASE_OFFICER", "officer1");
    expect(ownerOfficerView.cases).toHaveLength(1);
  });
});

describe("Case Lifecycle & Domain Rules", () => {
  it("blocks poor performance alone from being Restricted", () => {
    expect(validateCaseLevelRule({ isPoorPerformanceOnly: true, level: "RESTRICTED" }).ok).toBe(false);
    expect(validateCaseLevelRule({ isPoorPerformanceOnly: true, level: "WATCH" }).ok).toBe(true);
  });

  it("prevents creator from approving their own case", () => {
    const res = validateCaseTransition({
      actorId: "u1",
      actorRole: "REVIEWER",
      currentStatus: "UNDER_REVIEW",
      targetStatus: "ACTIVE",
      createdById: "u1",
      evidenceCount: 1,
      expiryDate: new Date("2027-06-30"),
      responseCount: 1,
      responseWindowEndsAt: null,
      safetyExceptionWritten: null,
      decisionReason: "Verified evidence",
    });
    expect(res.ok).toBe(false);
    expect(res.error).toContain("Creator cannot approve");
  });

  it("requires evidence, expiry, and response/lapsed window/safety exception for activation", () => {
    const noEvidence = validateCaseTransition({
      actorId: "rev1",
      actorRole: "REVIEWER",
      currentStatus: "AWAITING_RESPONSE",
      targetStatus: "ACTIVE",
      createdById: "off1",
      evidenceCount: 0,
      expiryDate: new Date("2027-06-30"),
      responseCount: 1,
      responseWindowEndsAt: null,
      safetyExceptionWritten: null,
      decisionReason: "Verified",
    });
    expect(noEvidence.ok).toBe(false);

    const noResponseWindowNotLapsed = validateCaseTransition({
      actorId: "rev1",
      actorRole: "REVIEWER",
      currentStatus: "AWAITING_RESPONSE",
      targetStatus: "ACTIVE",
      createdById: "off1",
      evidenceCount: 1,
      expiryDate: new Date("2027-06-30"),
      responseCount: 0,
      responseWindowEndsAt: new Date(Date.now() + 86400_000),
      safetyExceptionWritten: null,
      decisionReason: "Verified",
    });
    expect(noResponseWindowNotLapsed.ok).toBe(false);

    const withSafetyException = validateCaseTransition({
      actorId: "rev1",
      actorRole: "REVIEWER",
      currentStatus: "UNDER_REVIEW",
      targetStatus: "ACTIVE",
      createdById: "off1",
      evidenceCount: 1,
      expiryDate: new Date("2027-06-30"),
      responseCount: 0,
      responseWindowEndsAt: new Date(Date.now() + 86400_000),
      safetyExceptionWritten: "Immediate client safety risk documented by compliance committee.",
      decisionReason: "Immediate safety activation",
    });
    expect(withSafetyException.ok).toBe(true);
  });

  it("requires appeals to be decided by a different Reviewer than the original approver", () => {
    const sameReviewer = validateAppealDecision({
      actorId: "rev1",
      actorRole: "REVIEWER",
      caseApprovedById: "rev1",
      decisionReason: "Upheld after review",
    });
    expect(sameReviewer.ok).toBe(false);

    const diffReviewer = validateAppealDecision({
      actorId: "rev2",
      actorRole: "REVIEWER",
      caseApprovedById: "rev1",
      decisionReason: "Overturned due to new verified letter",
    });
    expect(diffReviewer.ok).toBe(true);
  });
});
