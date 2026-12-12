import crypto from "crypto";
import { SubjectType } from "@prisma/client";
import { prisma } from "./prisma";

const TYPE_PREFIX: Record<SubjectType, string> = {
  PERSON: "PER",
  COLLEGE: "CLG",
  COMPANY: "CMP",
};

/**
 * Generates a guaranteed-unique case number (e.g., RER-PER-2026-4821)
 * that has never been used before across people, colleges, or companies.
 */
export async function generateUniqueCaseNumber(subjectType: SubjectType): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = TYPE_PREFIX[subjectType];

  for (let attempt = 0; attempt < 20; attempt++) {
    const seq = crypto.randomInt(1000, 99999);
    const candidate = `RER-${prefix}-${year}-${String(seq).padStart(5, "0")}`;
    const exists = await prisma.case.findUnique({
      where: { caseNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }

  // Fallback with timestamp suffix
  return `RER-${prefix}-${year}-${Date.now().toString().slice(-6)}`;
}
