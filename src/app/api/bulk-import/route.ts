import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { validateCaseLevelRule } from "@/lib/permissions";
import { isFormulaInjection } from "@/lib/matching";
import { recordAudit } from "@/lib/audit";
import { generateUniqueCaseNumber } from "@/lib/caseNumber";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "RECRUITER") {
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
  if (user.role === "RECRUITER") {
    return NextResponse.json({ error: "Recruiters cannot run bulk imports." }, { status: 403 });
  }

  const contentType = req.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const body = await req.json();
    if (body.action === "undo" && body.importId) {
      const imp = await prisma.bulkImport.findUnique({ where: { id: body.importId } });
      if (!imp || imp.status === "UNDONE") {
        return NextResponse.json({ error: "Import not found or already undone." }, { status: 400 });
      }
      await prisma.case.deleteMany({
        where: { bulkImportId: imp.id },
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
  const mode = String(formData.get("mode") || "preview");
  const entityType = (String(formData.get("entityType") || "PERSON").toUpperCase()) as
    | "PERSON"
    | "COLLEGE"
    | "COMPANY";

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
  const seenKeys = new Set<string>();

  rows.forEach((r, idx) => {
    const rowNumber = idx + 2;
    if (Object.values(r).some((cell) => isFormulaInjection(cell))) {
      errors.push({ row: rowNumber, message: "Formula injection blocked (=, +, -, @)." });
      return;
    }

    const level = (r.level || "RESTRICTED").toUpperCase() === "WATCH" ? "WATCH" : "RESTRICTED";
    const poorPerf = r.poorperformanceonly === "true";
    const rule = validateCaseLevelRule({ isPoorPerformanceOnly: poorPerf, level });
    if (!rule.ok) {
      errors.push({ row: rowNumber, message: rule.error || "Invalid level rule." });
      return;
    }

    if (entityType === "PERSON") {
      const name = r.fullname || r.name || "";
      const email = (r.email || "").toLowerCase();
      const phone = r.phone || "";
      if (!name || !email || !phone) {
        errors.push({ row: rowNumber, message: "Missing required fullName, email, or phone." });
        return;
      }
      if (seenKeys.has(email)) {
        errors.push({ row: rowNumber, message: `Duplicate email in file: ${email}` });
        return;
      }
      seenKeys.add(email);
      validRows.push({ ...r, fullname: name, email, phone, level });
    } else if (entityType === "COLLEGE") {
      const name = r.name || "";
      const city = r.city || "";
      const domain = (r.domain || "").toLowerCase();
      const affiliationCode = r.affiliationcode || "";
      if (!name || !city || !domain || !affiliationCode) {
        errors.push({
          row: rowNumber,
          message: "Missing required name, city, domain, or affiliationCode.",
        });
        return;
      }
      if (seenKeys.has(domain)) {
        errors.push({ row: rowNumber, message: `Duplicate college domain in file: ${domain}` });
        return;
      }
      seenKeys.add(domain);
      validRows.push({ ...r, name, city, domain, affiliationcode: affiliationCode, level });
    } else if (entityType === "COMPANY") {
      const legalName = r.legalname || r.name || "";
      const domain = (r.domain || "").toLowerCase();
      const registrationNumber = r.registrationnumber || "";
      if (!legalName || !domain || !registrationNumber) {
        errors.push({
          row: rowNumber,
          message: "Missing required legalName, domain, or registrationNumber.",
        });
        return;
      }
      if (seenKeys.has(domain)) {
        errors.push({ row: rowNumber, message: `Duplicate company domain in file: ${domain}` });
        return;
      }
      seenKeys.add(domain);
      validRows.push({ ...r, legalname: legalName, domain, registrationnumber: registrationNumber, level });
    }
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

  const bulkImport = await prisma.bulkImport.create({
    data: {
      fileName: file.name,
      entityType,
      totalRows: rows.length,
      validRows: validRows.length,
      errorRows: errors.length,
      errorReportJson: errors,
      status: "COMPLETED",
      uploadedById: user.id,
    },
  });

  let createdCount = 0;
  const defaultExpiry = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  for (const vr of validRows) {
    let personId: string | null = null;
    let collegeId: string | null = null;
    let companyId: string | null = null;

    if (entityType === "PERSON") {
      const person = await prisma.person.upsert({
        where: { email: vr.email },
        update: { fullName: vr.fullname, phone: vr.phone },
        create: {
          fullName: vr.fullname,
          email: vr.email,
          phone: vr.phone,
          type: vr.type?.toUpperCase() === "STUDENT" ? "STUDENT" : "CANDIDATE",
          isAdult18Plus: true,
        },
      });
      personId = person.id;
    } else if (entityType === "COLLEGE") {
      const college = await prisma.college.upsert({
        where: { domain: vr.domain },
        update: { name: vr.name, city: vr.city },
        create: {
          name: vr.name,
          city: vr.city,
          domain: vr.domain,
          affiliationCode: vr.affiliationcode,
        },
      });
      collegeId = college.id;
    } else {
      const company = await prisma.company.upsert({
        where: { domain: vr.domain },
        update: { legalName: vr.legalname },
        create: {
          legalName: vr.legalname,
          domain: vr.domain,
          registrationNumber: vr.registrationnumber,
        },
      });
      companyId = company.id;
    }

    const caseNumber = await generateUniqueCaseNumber(entityType);
    await prisma.case.create({
      data: {
        caseNumber,
        subjectType: entityType,
        personId,
        collegeId,
        companyId,
        category: vr.category || "Bulk Imported Case",
        isPoorPerformanceOnly: vr.poorperformanceonly === "true",
        factualDescription: vr.description || "Imported via bulk CSV/XLSX upload.",
        incidentDate: vr.incidentdate ? new Date(vr.incidentdate) : new Date(),
        reporterName: vr.reporter || user.name,
        level: vr.level as "WATCH" | "RESTRICTED",
        status: "ACTIVE",
        activatedAt: new Date(),
        reviewDate: new Date(),
        expiryDate: defaultExpiry,
        createdById: user.id,
        approvedById: user.id,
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
    metadata: { entityType, createdCount, errorCount: errors.length },
  });

  return NextResponse.json({ bulkImport, createdCount, errors }, { status: 201 });
}
