import fs from "fs/promises";
import path from "path";
import { decryptBuffer, encryptBuffer, randomToken, sha256Hex } from "./crypto";

const STORAGE_ROOT = path.resolve(
  process.cwd(),
  process.env.EVIDENCE_STORAGE_DIR || "./storage/evidence"
);

const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/plain",
  "text/csv",
  "message/rfc822",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

const MAX_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export function validateEvidenceFile(fileName: string, mimeType: string, sizeBytes: number): {
  ok: boolean;
  error?: string;
} {
  if (sizeBytes <= 0 || sizeBytes > MAX_FILE_BYTES) {
    return { ok: false, error: "File size must be between 1 byte and 15 MB." };
  }
  const ext = path.extname(fileName).toLowerCase();
  const dangerousExts = [".exe", ".bat", ".cmd", ".ps1", ".sh", ".js", ".vbs", ".dll"];
  if (dangerousExts.includes(ext)) {
    return { ok: false, error: "Executable or script files are blocked by security policy." };
  }
  if (!ALLOWED_MIME_TYPES.has(mimeType) && ext !== ".eml") {
    return { ok: false, error: `Unsupported file type: ${mimeType}` };
  }
  return { ok: true };
}

export async function saveEncryptedEvidence(buffer: Buffer): Promise<{
  storageKey: string;
  sha256: string;
  scanStatus: "CLEAN" | "INFECTED";
}> {
  await fs.mkdir(STORAGE_ROOT, { recursive: true });
  const sha256 = sha256Hex(buffer);

  // EICAR / basic signature check
  const head = buffer.subarray(0, 128).toString("utf8");
  const isEicar = head.includes("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
  if (isEicar) {
    return { storageKey: "", sha256, scanStatus: "INFECTED" };
  }

  const storageKey = `${randomToken(24)}.enc`;
  const encrypted = encryptBuffer(buffer);
  await fs.writeFile(path.join(STORAGE_ROOT, storageKey), encrypted);

  return { storageKey, sha256, scanStatus: "CLEAN" };
}

export async function readEncryptedEvidence(storageKey: string): Promise<Buffer> {
  const safeName = path.basename(storageKey);
  const fullPath = path.join(STORAGE_ROOT, safeName);
  const encrypted = await fs.readFile(fullPath);
  return decryptBuffer(encrypted);
}
