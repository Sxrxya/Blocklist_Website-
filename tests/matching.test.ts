import { describe, it, expect } from "vitest";
import {
  evaluateScreening,
  isFormulaInjection,
  sanitizeCsvCell,
  ScreenableCaseRecord,
} from "../src/lib/matching";

const sampleRecords: ScreenableCaseRecord[] = [
  {
    caseId: "c1",
    caseNumber: "RER-2026-0142",
    status: "ACTIVE",
    level: "RESTRICTED",
    expiryDate: new Date("2027-06-30"),
    subjectName: "Rohan Deshmukh",
    email: "rohan.deshmukh@example.edu",
    phone: "+91 98200 00142",
  },
  {
    caseId: "c2",
    caseNumber: "RER-2026-0118",
    status: "ACTIVE",
    level: "WATCH",
    expiryDate: new Date("2027-01-15"),
    subjectName: "Meera Krishnan",
    email: "meera.k@example.edu",
    phone: "+91 98200 00118",
  },
  {
    caseId: "c3",
    caseNumber: "RER-2025-0044",
    status: "ACTIVE",
    level: "RESTRICTED",
    expiryDate: new Date("2025-12-31"), // Expired in 2025
    subjectName: "Vikram Joshi",
    email: "vikram.joshi@example.edu",
    phone: "+91 98200 00044",
  },
  {
    caseId: "c4",
    caseNumber: "RER-2026-0150",
    status: "ACTIVE",
    level: "RESTRICTED",
    expiryDate: new Date("2027-08-01"),
    subjectName: "Meridian Tech Solutions Pvt Ltd",
    domain: "meridiantech.example",
    registrationNumber: "U72900MH2020PTC123456",
  },
];

describe("Screening & Matching Engine", () => {
  const now = new Date("2026-12-01T10:00:00Z");

  it("returns RESTRICTED on exact email or phone or registration number match", () => {
    const res = evaluateScreening({ email: "ROHAN.DESHMUKH@example.edu" }, sampleRecords, now);
    expect(res.outcome).toBe("RESTRICTED");
    expect(res.matchedCaseNumbers).toContain("RER-2026-0142");

    const phoneRes = evaluateScreening({ phone: "9820000142" }, sampleRecords, now);
    expect(phoneRes.outcome).toBe("RESTRICTED");

    const regRes = evaluateScreening(
      { registrationNumber: "U72900MH2020PTC123456" },
      sampleRecords,
      now
    );
    expect(regRes.outcome).toBe("RESTRICTED");
  });

  it("returns POSSIBLE_MATCH on similar name or domain for human review", () => {
    const res = evaluateScreening({ name: "Rohan Deshmuk" }, sampleRecords, now);
    expect(res.outcome).toBe("POSSIBLE_MATCH");
    expect(res.matchedCaseNumbers).toContain("RER-2026-0142");
  });

  it("returns WATCH on active Watch exact match", () => {
    const res = evaluateScreening({ email: "meera.k@example.edu" }, sampleRecords, now);
    expect(res.outcome).toBe("WATCH");
  });

  it("stops blocking when an entry is expired", () => {
    const res = evaluateScreening({ email: "vikram.joshi@example.edu" }, sampleRecords, now);
    expect(res.outcome).toBe("CLEAR");
  });

  it("blocks CSV/XLSX formula injection", () => {
    expect(isFormulaInjection("=CMD|'/C calc'!A0")).toBe(true);
    expect(isFormulaInjection("+SUM(A1:A2)")).toBe(true);
    expect(isFormulaInjection("-1+1")).toBe(true);
    expect(isFormulaInjection("@SUM(1,2)")).toBe(true);
    expect(isFormulaInjection("Rohan Deshmukh")).toBe(false);
    expect(sanitizeCsvCell("=1+1")).toBe("'=1+1");
  });
});
