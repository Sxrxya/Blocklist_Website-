import { CaseLevel, CaseStatus, ScreeningOutcome } from "@prisma/client";

const FORMULA_PREFIXES = ["=", "+", "-", "@", "\t", "\r"];

export function isFormulaInjection(value: string): boolean {
  const trimmed = value.trimStart();
  if (!trimmed) return false;
  return FORMULA_PREFIXES.some((prefix) => value.startsWith(prefix) || trimmed.startsWith(prefix));
}

export function sanitizeCsvCell(value: string): string {
  if (isFormulaInjection(value)) {
    return `'${value}`;
  }
  return value;
}

export function normalizePhone(phone: string): string {
  return phone.replace(/[^\d]/g, "").slice(-10);
}

export function normalizeString(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

export function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function similarityScore(a: string, b: string): number {
  const na = normalizeString(a);
  const nb = normalizeString(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;
  const maxLen = Math.max(na.length, nb.length);
  return 1 - levenshtein(na, nb) / maxLen;
}

export interface ScreenableCaseRecord {
  caseId: string;
  caseNumber: string;
  status: CaseStatus;
  level: CaseLevel;
  expiryDate: Date | null;
  subjectName: string;
  email?: string | null;
  phone?: string | null;
  domain?: string | null;
  registrationNumber?: string | null;
  affiliationCode?: string | null;
}

export interface ScreeningQuery {
  name?: string;
  email?: string;
  phone?: string;
  domain?: string;
  registrationNumber?: string;
  affiliationCode?: string;
}

export interface ScreeningResult {
  outcome: ScreeningOutcome;
  matchedCaseIds: string[];
  matchedCaseNumbers: string[];
  reason: string;
}

export function isCaseCurrentlyBlocking(
  record: Pick<ScreenableCaseRecord, "status" | "expiryDate">,
  now: Date = new Date()
): boolean {
  if (record.status !== "ACTIVE") return false;
  if (record.expiryDate && record.expiryDate.getTime() <= now.getTime()) return false;
  return true;
}

export function evaluateScreening(
  query: ScreeningQuery,
  records: ScreenableCaseRecord[],
  now: Date = new Date()
): ScreeningResult {
  const activeRecords = records.filter((r) => isCaseCurrentlyBlocking(r, now));

  const qEmail = query.email ? normalizeString(query.email) : "";
  const qPhone = query.phone ? normalizePhone(query.phone) : "";
  const qReg = query.registrationNumber ? normalizeString(query.registrationNumber) : "";
  const qAffil = query.affiliationCode ? normalizeString(query.affiliationCode) : "";
  const qDomain = query.domain ? normalizeString(query.domain) : "";
  const qName = query.name ? normalizeString(query.name) : "";

  const exactRestricted: ScreenableCaseRecord[] = [];
  const exactWatch: ScreenableCaseRecord[] = [];
  const possibleMatches: ScreenableCaseRecord[] = [];

  for (const rec of activeRecords) {
    const emailMatch = qEmail && rec.email && normalizeString(rec.email) === qEmail;
    const phoneMatch = qPhone && rec.phone && normalizePhone(rec.phone) === qPhone;
    const regMatch =
      qReg && rec.registrationNumber && normalizeString(rec.registrationNumber) === qReg;
    const affilMatch =
      qAffil && rec.affiliationCode && normalizeString(rec.affiliationCode) === qAffil;

    const isExactIdentifier = Boolean(emailMatch || phoneMatch || regMatch || affilMatch);

    if (isExactIdentifier) {
      if (rec.level === "RESTRICTED") exactRestricted.push(rec);
      else exactWatch.push(rec);
      continue;
    }

    const domainExactOrSimilar =
      qDomain && rec.domain && similarityScore(qDomain, rec.domain) >= 0.82;
    const nameSimilar = qName && similarityScore(qName, rec.subjectName) >= 0.78;

    if (domainExactOrSimilar || nameSimilar) {
      possibleMatches.push(rec);
    }
  }

  if (exactRestricted.length > 0) {
    return {
      outcome: "RESTRICTED",
      matchedCaseIds: exactRestricted.map((r) => r.caseId),
      matchedCaseNumbers: exactRestricted.map((r) => r.caseNumber),
      reason: "Exact identifier match on an Active Restricted case.",
    };
  }

  if (possibleMatches.length > 0) {
    return {
      outcome: "POSSIBLE_MATCH",
      matchedCaseIds: possibleMatches.map((r) => r.caseId),
      matchedCaseNumbers: possibleMatches.map((r) => r.caseNumber),
      reason: "Similar name or domain requires human review.",
    };
  }

  if (exactWatch.length > 0) {
    return {
      outcome: "WATCH",
      matchedCaseIds: exactWatch.map((r) => r.caseId),
      matchedCaseNumbers: exactWatch.map((r) => r.caseNumber),
      reason: "Active Watch case match — proceed with documented caution.",
    };
  }

  return {
    outcome: "CLEAR",
    matchedCaseIds: [],
    matchedCaseNumbers: [],
    reason: "No active Restricted, Watch, or possible matches found.",
  };
}
