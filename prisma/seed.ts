import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { encryptText } from "../src/lib/crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding Restricted Engagement Register (fictional data)...");

  await prisma.appConfig.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      appName: "Restricted Engagement Register",
      responseWindowDays: 7,
      sessionTimeoutMins: 30,
      defaultRetentionDays: 365,
    },
  });

  const passwordHash = await bcrypt.hash("Register@2026!", 12);

  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@register.internal" },
    update: {},
    create: {
      email: "admin@register.internal",
      name: "Siddharth Verma",
      passwordHash,
      role: "SUPER_ADMIN",
      totpEnabled: false,
    },
  });

  const reviewer1 = await prisma.user.upsert({
    where: { email: "ananya.mehta@register.internal" },
    update: {},
    create: {
      email: "ananya.mehta@register.internal",
      name: "Ananya Mehta",
      passwordHash,
      role: "REVIEWER",
      totpEnabled: false,
    },
  });

  const reviewer2 = await prisma.user.upsert({
    where: { email: "devika.rao@register.internal" },
    update: {},
    create: {
      email: "devika.rao@register.internal",
      name: "Devika Rao",
      passwordHash,
      role: "REVIEWER",
      totpEnabled: false,
    },
  });

  const officer = await prisma.user.upsert({
    where: { email: "karthik.nair@register.internal" },
    update: {},
    create: {
      email: "karthik.nair@register.internal",
      name: "Karthik Nair",
      passwordHash,
      role: "CASE_OFFICER",
      totpEnabled: false,
    },
  });

  const recruiter = await prisma.user.upsert({
    where: { email: "priya.sharma@register.internal" },
    update: {},
    create: {
      email: "priya.sharma@register.internal",
      name: "Priya Sharma",
      passwordHash,
      role: "RECRUITER",
      totpEnabled: false,
    },
  });

  // Colleges
  const col1 = await prisma.college.upsert({
    where: { domain: "deccanvalley.example.edu" },
    update: {},
    create: {
      name: "Deccan Valley Institute of Technology",
      city: "Pune",
      domain: "deccanvalley.example.edu",
      affiliationCode: "MH-DVIT-401",
    },
  });

  const col2 = await prisma.college.upsert({
    where: { domain: "westerncoast.example.edu" },
    update: {},
    create: {
      name: "Western Coast College of Engineering",
      city: "Mumbai",
      domain: "westerncoast.example.edu",
      affiliationCode: "MH-WCCE-209",
    },
  });

  const col3 = await prisma.college.upsert({
    where: { domain: "northbridge.example.edu" },
    update: {},
    create: {
      name: "Northbridge Polytechnic",
      city: "Bengaluru",
      domain: "northbridge.example.edu",
      affiliationCode: "KA-NBP-118",
    },
  });

  // People (18+)
  const p1 = await prisma.person.upsert({
    where: { email: "rohan.deshmukh@example.edu" },
    update: {},
    create: {
      fullName: "Rohan Deshmukh",
      email: "rohan.deshmukh@example.edu",
      phone: "+91 98200 00142",
      type: "CANDIDATE",
      isAdult18Plus: true,
      collegeId: col1.id,
    },
  });

  const p2 = await prisma.person.upsert({
    where: { email: "meera.k@example.edu" },
    update: {},
    create: {
      fullName: "Meera Krishnan",
      email: "meera.k@example.edu",
      phone: "+91 98200 00118",
      type: "STUDENT",
      isAdult18Plus: true,
      collegeId: col2.id,
    },
  });

  const p3 = await prisma.person.upsert({
    where: { email: "kabir.sengupta@example.edu" },
    update: {},
    create: {
      fullName: "Kabir Sengupta",
      email: "kabir.sengupta@example.edu",
      phone: "+91 98200 00099",
      type: "CANDIDATE",
      isAdult18Plus: true,
      collegeId: col3.id,
    },
  });

  const p4 = await prisma.person.upsert({
    where: { email: "aarav.kulkarni@example.edu" },
    update: {},
    create: {
      fullName: "Aarav Kulkarni",
      email: "aarav.kulkarni@example.edu",
      phone: "+91 98200 00088",
      type: "STUDENT",
      isAdult18Plus: true,
      collegeId: col1.id,
    },
  });

  // Companies
  const comp1 = await prisma.company.upsert({
    where: { domain: "meridiantech.example" },
    update: {},
    create: {
      legalName: "Meridian Tech Solutions Pvt Ltd",
      domain: "meridiantech.example",
      registrationNumber: "U72900MH2020PTC123456",
    },
  });

  const comp2 = await prisma.company.upsert({
    where: { domain: "crestlineinfra.example" },
    update: {},
    create: {
      legalName: "Crestline Infra Services LLP",
      domain: "crestlineinfra.example",
      registrationNumber: "AAZ-4910-IN",
    },
  });

  // Cases
  const c1 = await prisma.case.upsert({
    where: { caseNumber: "RER-2026-0142" },
    update: {},
    create: {
      caseNumber: "RER-2026-0142",
      subjectType: "PERSON",
      personId: p1.id,
      category: "Document Falsification",
      isPoorPerformanceOnly: false,
      factualDescription:
        "Candidate submitted an internship completion certificate with a non-existent signatory ID. Verification with the issuing HR desk confirmed no record of engagement.",
      incidentDate: new Date("2026-10-14"),
      reporterName: "Placement Verification Desk",
      level: "RESTRICTED",
      status: "ACTIVE",
      decision: "Approved",
      decisionReason: "Evidence verified and 7-day response window lapsed without rebuttal.",
      reviewDate: new Date("2026-11-14"),
      expiryDate: new Date("2027-06-30"),
      responseWindowEndsAt: new Date("2026-11-12"),
      activatedAt: new Date("2026-11-14"),
      createdById: officer.id,
      approvedById: reviewer1.id,
    },
  });

  await prisma.case.upsert({
    where: { caseNumber: "RER-2026-0118" },
    update: {},
    create: {
      caseNumber: "RER-2026-0118",
      subjectType: "PERSON",
      personId: p2.id,
      category: "Repeated Interview No-Show",
      isPoorPerformanceOnly: true,
      factualDescription:
        "Missed three consecutive final-round interviews without prior notice across two partner drives.",
      incidentDate: new Date("2026-09-20"),
      reporterName: "Campus Coordination Team",
      level: "WATCH",
      status: "ACTIVE",
      decision: "Approved as Watch",
      decisionReason: "Pattern documented; Watch level assigned with 4-month review.",
      reviewDate: new Date("2026-10-05"),
      expiryDate: new Date("2027-01-15"),
      activatedAt: new Date("2026-10-05"),
      createdById: officer.id,
      approvedById: reviewer1.id,
    },
  });

  await prisma.case.upsert({
    where: { caseNumber: "RER-2026-0139" },
    update: {},
    create: {
      caseNumber: "RER-2026-0139",
      subjectType: "COMPANY",
      companyId: comp1.id,
      category: "Unpaid Placement Fee & Offer Revocation",
      isPoorPerformanceOnly: false,
      factualDescription:
        "Partner rescinded 6 signed campus offers 48 hours before joining without notice or settlement.",
      incidentDate: new Date("2026-10-02"),
      reporterName: "Enterprise Partnerships",
      level: "RESTRICTED",
      status: "ACTIVE",
      decision: "Approved",
      decisionReason: "Written offer letters and revocation emails verified.",
      reviewDate: new Date("2026-10-20"),
      expiryDate: new Date("2027-10-20"),
      activatedAt: new Date("2026-10-20"),
      createdById: officer.id,
      approvedById: reviewer1.id,
    },
  });

  await prisma.case.upsert({
    where: { caseNumber: "RER-2026-0155" },
    update: {},
    create: {
      caseNumber: "RER-2026-0155",
      subjectType: "PERSON",
      personId: p4.id,
      category: "Assessment Proxy Suspicion",
      isPoorPerformanceOnly: false,
      factualDescription:
        "Proctoring log flagged dual-screen remote desktop session during technical assessment.",
      incidentDate: new Date("2026-11-22"),
      reporterName: "Assessment Ops",
      level: "RESTRICTED",
      status: "UNDER_REVIEW",
      expiryDate: new Date("2027-08-30"),
      createdById: officer.id,
    },
  });

  await prisma.case.upsert({
    where: { caseNumber: "RER-2026-0160" },
    update: {},
    create: {
      caseNumber: "RER-2026-0160",
      subjectType: "COMPANY",
      companyId: comp2.id,
      category: "Contractual Compliance Breach",
      isPoorPerformanceOnly: false,
      factualDescription: "Draft case awaiting supporting invoice documentation.",
      incidentDate: new Date("2026-11-26"),
      reporterName: "Accounts Desk",
      level: "WATCH",
      status: "DRAFT",
      createdById: officer.id,
    },
  });

  // Appeal on RER-2026-0139 assigned to reviewer2 (different from reviewer1!)
  const existingAppeal = await prisma.appeal.findFirst({ where: { case: { caseNumber: "RER-2026-0139" } } });
  if (!existingAppeal) {
    const compCase = await prisma.case.findUnique({ where: { caseNumber: "RER-2026-0139" } });
    if (compCase) {
      await prisma.appeal.create({
        data: {
          caseId: compCase.id,
          reason: "Company states 4 of 6 candidates were re-accommodated in the December cohort.",
          status: "OPEN",
          assignedReviewerId: reviewer2.id,
        },
      });
    }
  }

  // Initial Audit Log entry
  await prisma.auditLog.create({
    data: {
      actorId: superAdmin.id,
      actorRole: "SUPER_ADMIN",
      action: "SYSTEM_SEEDED",
      entityType: "SYSTEM",
      entityId: "singleton",
      metadata: { note: "Initial fictional seed data loaded", caseId: c1.id },
    },
  });

  // Silence unused warning for recruiter/encryptText
  void recruiter;
  void encryptText;

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
