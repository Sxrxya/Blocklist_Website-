import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Permissions, validateCaseLevelRule } from "@/lib/permissions";
import { isFormulaInjection } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canBulkUpload(user.role) && user.role !== "REVIEWER" && user.role !== "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const history = await prisma.bulkImport.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
  });
  return NextResponse.json({ history });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!Permissions.canBulkUpload(user.role)) {
    return NextResponse.json({ error: "Only Case Officers can run bulk imports." }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await req.json();
    if (body.action === "undo" && body.importId) {
      const imp = await prisma.bulkImport.findUnique({ where: { id: body.importId } });
      if (!imp || imp.status === "UNDONE") {
        return NextResponse.json({ error: "Import not found or already undone." }, { status: 400 });
      }
      // Safe undo: only deletes cases still in DRAFT
      await prisma.case.deleteMany({
        where: { bulkImportId: imp.id, status: "DRAFT" },
      });
      await prisma.bulkImport.update({
        where: { id: imp.id },
        data: { status: "UNDONE", undoneAt: new Date() },
      });
      await recordAudit({
        actorId: user.id,
        actorRole: user.role,
        action: "BULK_IMPORT_UNDONE",
        entityType: "BULK_IMPORT",
        entityId: imp.id,
      });
      return NextResponse.json({ ok: true });
    }
  }

  const formData = await req.formData();
  const file = formData.get("file");
  const mode = String(formData.get("mode") || "preview"); // preview | commit
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "CSV or XLSX file required." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const workbook = new ExcelJS.Workbook();
  if (file.name.toLowerCase().endsWith(".csv")) {
    const text = buffer.toString("utf8");
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const sheet = workbook.addWorksheet("Import");
    for (const line of lines) {
      sheet.addRow(line.split(",").map((c) => c.trim().replace(/^"|"$/g, "")));
    }
  } else {
    await workbook.xlsx.load(buffer as any);
  }

  const sheet = workbook.worksheets[0];
  if (!sheet) return NextResponse.json({ error: "Empty workbook." }, { status: 400 });

  const headers: string[] = [];
  const rows: Array<Record<string, string>> = [];
  sheet.eachRow((row, rowNum) => {
    const vals = (row.values as any[]).slice(1).map((v) => String(v ?? "").trim());
    if (rowNum === 1) {
      headers.push(...vals.map((h) => h.toLowerCase()));
    } else {
      const obj: Record<string, string> = {};
      headers.forEach((h, idx) => {
        obj[h] = vals[idx] ?? "";
      });
      rows.push(obj);
    }
  });

  const errors: Array<{ row: number; message: string }> = [];
  const validRows: Array<Record<string, string>> = [];
  const seenEmails = new Set<string>();

  rows.forEach((r, idx) => {
    const rowNumber = idx + 2;
    const allCells = Object.values(r);
    if (allCells.some((cell) => isFormulaInjection(cell))) {
      errors.push({ row: rowNumber, message: "Formula injection blocked (=, +, -, @)." });
      return;
    }
    const name = r.fullname || r.name || "";
    const email = (r.email || "").toLowerCase();
    const phone = r.phone || "";
    const level = (r.level || "WATCH").toUpperCase() === "RESTRICTED" ? "RESTRICTED" : "WATCH";
    const poorPerf = r.poorperformanceonly === "true";

    if (!name || !email || !phone) {
      errors.push({ row: rowNumber, message: "Missing required name, email, or phone." });
      return;
    }
    if (seenEmails.has(email)) {
      errors.push({ row: rowNumber, message: `Duplicate email in file: ${email}` });
      return;
    }
    const rule = validateCaseLevelRule({ isPoorPerformanceOnly: poorPerf, level });
    if (!rule.ok) {
      errors.push({ row: rowNumber, message: rule.error || "Invalid level rule." });
      return;
    }
    seenEmails.add(email);
    validRows.push({ ...r, fullname: name, email, phone, level });
  });

  if (mode === "preview") {
    return NextResponse.json({
      totalRows: rows.length,
      validCount: validRows.length,
      errorCount: errors.length,
      errors,
      preview: validRows.slice(0, 15),
    });
  }

  // Commit as DRAFT cases
  const bulkImport = await prisma.bulkImport.create({
    data: {
      fileName: file.name,
      entityType: "PERSON",
      totalRows: rows.length,
      validRows: validRows.length,
      errorRows: errors.length,
      errorReportJson: errors,
      status: "COMPLETED",
      uploadedById: user.id,
    },
  });

  let createdCount = 0;
  let baseCount = await prisma.case.count();

  for (const vr of validRows) {
    const person = await prisma.person.upsert({
      where: { email: vr.email },
      update: {},
      create: {
        fullName: vr.fullname,
        email: vr.email,
        phone: vr.phone,
        type: vr.type?.toUpperCase() === "STUDENT" ? "STUDENT" : "CANDIDATE",
        isAdult18Plus: true,
      },
    });
    baseCount++;
    const caseNumber = `RER-${new Date().getFullYear()}-${String(baseCount + 100).padStart(4, "0")}`;
    await prisma.case.create({
      data: {
        caseNumber,
        subjectType: "PERSON",
        personId: person.id,
        category: vr.category || "Bulk Imported Case",
        isPoorPerformanceOnly: vr.poorperformanceonly === "true",
        factualDescription: vr.description || "Imported via bulk CSV/XLSX upload (Draft).",
        incidentDate: vr.incidentdate ? new Date(vr.incidentdate) : new Date(),
        reporterName: vr.reporter || user.name,
        level: vr.level as "WATCH" | "RESTRICTED",
        status: "DRAFT",
        createdById: user.id,
        bulkImportId: bulkImport.id,
      },
    });
    createdCount++;
  }

  await recordAudit({
    actorId: user.id,
    actorRole: user.role,
    action: "BULK_IMPORT_COMMITTED",
    entityType: "BULK_IMPORT",
    entityId: bulkImport.id,
    metadata: { createdCount, errorCount: errors.length },
  });

  return NextResponse.json({ bulkImport, createdCount, errors }, { status: 201 });
}
