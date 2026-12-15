import crypto from "node:crypto";
import { DEMO_USERS, DEMO_PASSWORD_HINT } from "@/data/demo-users";
import { SCHEMES } from "@/data/schemes.seed";
import { getLocalDb } from "./local-sqlite";
import type { AnswerValue, Application, ProfileAnswers, VaultDocument } from "@/lib/types";

export function hashPasswordScrypt(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt ?? crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, s, 64).toString("hex");
  return { salt: s, hash };
}

export function verifyPasswordScrypt(password: string, salt: string, expectedHex: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function mkAnswers(obj: Record<string, AnswerValue>, ts: string): ProfileAnswers {
  const out: ProfileAnswers = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = { value: v, status: "known", provenance: "self-reported", updatedAt: ts };
  }
  return out;
}

export const PERSONA_ANSWERS: Record<string, { answers: Record<string, AnswerValue>; completed: boolean; mode: "manual" | "voice" }> = {
  "demo-ramesh": {
    completed: true,
    mode: "voice",
    answers: {
      fullName: "Ramesh Patil",
      dob: "1964-04-18",
      gender: "male",
      mobile: "9000000001",
      state: "Maharashtra",
      district: "Wardha",
      residence: "rural",
      address: "Post Hinganghat, Wardha, Maharashtra 442301",
      maritalStatus: "married",
      employment: "self_employed",
      occupation: "farmer",
      isStudent: false,
      isFarmer: true,
      landStatus: "owner",
      landholdingHa: 1.4,
      householdIncome: 75000,
      individualIncome: 75000,
      householdSize: 4,
      isBpl: true,
      category: "obc",
      hasDisability: false,
      ownsPuccaHouse: false,
      hasLpg: false,
      paysIncomeTax: false,
      isPensioner: false,
      hasBankAccount: true,
    },
  },
  "demo-savitri": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Savitri Deshmukh",
      dob: "1957-06-12",
      gender: "female",
      mobile: "9000000002",
      state: "Maharashtra",
      district: "Nashik",
      residence: "rural",
      address: "Wadner Road, Sinnar, Nashik, Maharashtra 422103",
      maritalStatus: "widowed",
      employment: "retired",
      isStudent: false,
      isFarmer: false,
      householdIncome: 84000,
      individualIncome: 0,
      householdSize: 2,
      isBpl: true,
      category: "general",
      hasDisability: false,
      hasBankAccount: true,
      hasLpg: true,
      ownsPuccaHouse: false,
      paysIncomeTax: false,
      isPensioner: false,
      pregnantOrLactating: false,
    },
  },
  "demo-priya": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Priya Patil",
      dob: "1992-03-21",
      gender: "female",
      mobile: "9000000003",
      state: "Maharashtra",
      district: "Pune",
      residence: "urban",
      address: "Kothrud, Pune, Maharashtra 411038",
      maritalStatus: "married",
      employment: "employed",
      occupation: "office_staff",
      isStudent: false,
      isFarmer: false,
      householdIncome: 260000,
      individualIncome: 220000,
      householdSize: 3,
      isBpl: false,
      category: "general",
      hasDisability: false,
      hasBankAccount: true,
      hasLpg: true,
      paysIncomeTax: false,
      pregnantOrLactating: false,
    },
  },
  "demo-aarav": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Aarav Kulkarni",
      dob: "2006-08-14",
      gender: "male",
      mobile: "9000000004",
      state: "Maharashtra",
      district: "Pune",
      residence: "urban",
      address: "Shivajinagar Hostel, Pune, Maharashtra 411005",
      maritalStatus: "single",
      isStudent: true,
      educationLevel: "graduate",
      institution: "COEP Technological University, Pune",
      employment: "unemployed",
      isFarmer: false,
      householdIncome: 195000,
      individualIncome: 0,
      householdSize: 4,
      isBpl: false,
      category: "obc",
      hasDisability: false,
      hasBankAccount: true,
      hasLpg: true,
      paysIncomeTax: false,
    },
  },
  "demo-sunita": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Sunita Jadhav",
      dob: "1992-05-10",
      gender: "female",
      mobile: "9000000005",
      state: "Maharashtra",
      district: "Satara",
      residence: "rural",
      address: "At Post Wai, Satara, Maharashtra 412803",
      maritalStatus: "married",
      employment: "self_employed",
      occupation: "tailoring",
      isStudent: false,
      isFarmer: false,
      householdIncome: 110000,
      individualIncome: 65000,
      householdSize: 4,
      isBpl: true,
      category: "general",
      hasDisability: false,
      hasBankAccount: true,
      hasLpg: false,
      paysIncomeTax: false,
      ownsPuccaHouse: false,
      pregnantOrLactating: false,
    },
  },
  "demo-vikram": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Vikram Shinde",
      dob: "1988-09-04",
      gender: "male",
      mobile: "9000000006",
      state: "Maharashtra",
      district: "Solapur",
      residence: "rural",
      address: "Barshi Road, Solapur, Maharashtra 413401",
      maritalStatus: "married",
      employment: "self_employed",
      occupation: "artisan",
      isStudent: false,
      isFarmer: false,
      householdIncome: 135000,
      individualIncome: 135000,
      householdSize: 3,
      isBpl: false,
      category: "obc",
      hasDisability: true,
      disabilityPercent: 50,
      ownsPuccaHouse: false,
      hasLpg: true,
      paysIncomeTax: false,
      hasBankAccount: true,
    },
  },
  "demo-ananya": {
    completed: true,
    mode: "manual",
    answers: {
      fullName: "Ananya Verma",
      dob: "2000-11-22",
      gender: "female",
      mobile: "9000000007",
      state: "Maharashtra",
      district: "Nagpur",
      residence: "urban",
      address: "Dharampeth, Nagpur, Maharashtra 440010",
      maritalStatus: "married",
      employment: "unemployed",
      isStudent: false,
      isFarmer: false,
      householdIncome: 150000,
      individualIncome: 0,
      householdSize: 3,
      isBpl: false,
      category: "sc",
      hasDisability: false,
      hasLpg: true,
      paysIncomeTax: false,
      hasBankAccount: true,
      pregnantOrLactating: true,
    },
  },
};

const isoOffset = (daysAgo: number, hourUtc = 10, minUtc = 15): string => {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  d.setUTCHours(hourUtc, minUtc, 0, 0);
  return d.toISOString();
};

export function buildDemoApplications(): Application[] {
  const now = new Date().toISOString();
  const d35 = isoOffset(35, 9, 15);
  const d30 = isoOffset(30, 14, 20);
  const d22 = isoOffset(22, 11, 45);
  const d18 = isoOffset(18, 10, 5);
  const d14 = isoOffset(14, 15, 30);
  const d11 = isoOffset(11, 9, 50);
  const d10 = isoOffset(10, 11, 10);
  const d8 = isoOffset(8, 16, 0);
  const d6 = isoOffset(6, 13, 15);
  const d4 = isoOffset(4, 17, 5);
  const d3 = isoOffset(3, 12, 25);
  const d2 = isoOffset(2, 10, 40);
  const d1 = isoOffset(1, 14, 15);
  const deadline15 = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);

  return [
    {
      id: "DEMO-APP-2026-RAMESH1",
      ownerId: "demo-ramesh",
      subjectId: "demo-ramesh",
      schemeId: "pm-kisan",
      schemeVersion: 1,
      mode: "ai",
      status: "benefit_received",
      currentVersionId: "av_demo_ramesh_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d30,
      updatedAt: d3,
      versions: [{
        id: "av_demo_ramesh_1",
        version: 1,
        form: {
          fullName: "Ramesh Patil", dob: "1964-04-18", gender: "male", mobile: "9000000001",
          address: "Post Hinganghat, Wardha, Maharashtra 442301", district: "Wardha", state: "Maharashtra",
          residence: "rural", landStatus: "owner", landholdingHa: 1.4, surveyNumber: "Gat 118/2",
          paysIncomeTax: "no", aadhaarNumber: "234567890101", bankAccount: "310022445511", ifsc: "SBIN0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported", landholdingHa: "self-reported" },
        createdAt: d30, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_ramesh1",
      }],
      consents: [{
        id: "cons_demo_ramesh1", applicationId: "DEMO-APP-2026-RAMESH1", versionId: "av_demo_ramesh_1",
        actorId: "demo-ramesh", purpose: "PM-KISAN sandbox application consent", snapshotHash: "demo_snap_ramesh1",
        timestamp: d30, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_ramesh1", applicationId: "DEMO-APP-2026-RAMESH1", versionId: "av_demo_ramesh_1",
        mode: "sandbox", idempotencyKey: "idem_demo_ramesh1", externalRef: "DEMO-SUB-2026-RMK1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-RMK1", createdAt: d30,
      }],
      statusEvents: [
        { id: "se_r1", applicationId: "DEMO-APP-2026-RAMESH1", rawStatus: "Voice-assisted application draft validated & citizen consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(30, 14, 15) },
        { id: "se_r2", applicationId: "DEMO-APP-2026-RAMESH1", rawStatus: "DEMO sandbox: submitted to PM-KISAN sandbox queue (Ref DEMO-SUB-2026-RMK1).", normalizedStatus: "submitted", source: "demo", observedAt: d30 },
        { id: "se_r3", applicationId: "DEMO-APP-2026-RAMESH1", rawStatus: "DEMO: Wardha 7/12 landholding record (1.4 ha) and bank Aadhaar seeding verified.", normalizedStatus: "verification", source: "demo", observedAt: d22 },
        { id: "se_r4", applicationId: "DEMO-APP-2026-RAMESH1", rawStatus: "DEMO: Approved for quarterly ₹2,000 instalment release.", normalizedStatus: "approved", source: "demo", observedAt: d14 },
        { id: "se_r5", applicationId: "DEMO-APP-2026-RAMESH1", rawStatus: "DEMO sandbox: ₹2,000 instalment marked disbursed to seeded bank account.", normalizedStatus: "benefit_received", source: "demo", observedAt: d3 },
      ],
      notices: [],
      benefitRecords: [{
        id: "ben_demo_ramesh1", kind: "instalment", amount: 2000, date: d3.slice(0, 10), source: "official",
        note: "Demo sandbox instalment #1 (DEMO-RCPT-2026-RMK1)",
      }],
    },
    {
      id: "DEMO-APP-2026-SAVITRI1",
      ownerId: "demo-savitri",
      subjectId: "demo-savitri",
      schemeId: "ignoaps",
      schemeVersion: 1,
      mode: "manual",
      status: "approved",
      currentVersionId: "av_demo_savitri_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d18,
      updatedAt: d2,
      versions: [{
        id: "av_demo_savitri_1",
        version: 1,
        form: {
          fullName: "Savitri Deshmukh", dob: "1957-06-12", gender: "female", mobile: "9000000002",
          address: "Wadner Road, Sinnar, Nashik, Maharashtra 422103", district: "Nashik", state: "Maharashtra",
          residence: "rural", maritalStatus: "widowed", householdIncome: 84000, isBpl: "yes",
          otherPension: "no", aadhaarNumber: "234567890102", bankAccount: "310022445512", ifsc: "SBIN0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported", householdIncome: "extracted" },
        createdAt: d18, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_savitri1",
      }],
      consents: [{
        id: "cons_demo_savitri1", applicationId: "DEMO-APP-2026-SAVITRI1", versionId: "av_demo_savitri_1",
        actorId: "demo-savitri", purpose: "IGNOAPS old-age pension sandbox consent", snapshotHash: "demo_snap_savitri1",
        timestamp: d18, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_savitri1", applicationId: "DEMO-APP-2026-SAVITRI1", versionId: "av_demo_savitri_1",
        mode: "sandbox", idempotencyKey: "idem_demo_savitri1", externalRef: "DEMO-SUB-2026-SAV1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-SAV1", createdAt: d18,
      }],
      statusEvents: [
        { id: "se_s1", applicationId: "DEMO-APP-2026-SAVITRI1", rawStatus: "Application pre-audit passed & explicit consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(18, 9, 55) },
        { id: "se_s2", applicationId: "DEMO-APP-2026-SAVITRI1", rawStatus: "DEMO sandbox: submitted to District Social Welfare Office (Ref DEMO-SUB-2026-SAV1).", normalizedStatus: "submitted", source: "demo", observedAt: d18 },
        { id: "se_s3", applicationId: "DEMO-APP-2026-SAVITRI1", rawStatus: "DEMO: Age (69) and Nashik BPL income certificate verified in sandbox.", normalizedStatus: "verification", source: "demo", observedAt: d11 },
        { id: "se_s4", applicationId: "DEMO-APP-2026-SAVITRI1", rawStatus: "DEMO: Pension sanctioned; scheduled for next monthly DBT disbursement batch.", normalizedStatus: "approved", source: "demo", observedAt: d2 },
      ],
      notices: [],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-PRIYA1",
      ownerId: "demo-priya",
      subjectId: "demo-priya",
      schemeId: "apy",
      schemeVersion: 1,
      mode: "manual",
      status: "verification",
      currentVersionId: "av_demo_priya_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d8,
      updatedAt: d2,
      versions: [{
        id: "av_demo_priya_1",
        version: 1,
        form: {
          fullName: "Priya Patil", dob: "1992-03-21", gender: "female", mobile: "9000000003",
          address: "Kothrud, Pune, Maharashtra 411038", district: "Pune", state: "Maharashtra",
          residence: "urban", maritalStatus: "married", householdIncome: 260000, isBpl: "no",
          otherPension: "no", aadhaarNumber: "234567890103", bankAccount: "310022445513", ifsc: "HDFC0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported" },
        createdAt: d8, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_priya1",
      }],
      consents: [{
        id: "cons_demo_priya1", applicationId: "DEMO-APP-2026-PRIYA1", versionId: "av_demo_priya_1",
        actorId: "demo-priya", purpose: "Atal Pension Yojana sandbox consent", snapshotHash: "demo_snap_priya1",
        timestamp: d8, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_priya1", applicationId: "DEMO-APP-2026-PRIYA1", versionId: "av_demo_priya_1",
        mode: "sandbox", idempotencyKey: "idem_demo_priya1", externalRef: "DEMO-SUB-2026-PRI1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-PRI1", createdAt: d8,
      }],
      statusEvents: [
        { id: "se_p1", applicationId: "DEMO-APP-2026-PRIYA1", rawStatus: "Deterministic pre-submission audit completed (100% readiness).", normalizedStatus: "ready_for_review", source: "citizen", observedAt: isoOffset(8, 15, 45) },
        { id: "se_p2", applicationId: "DEMO-APP-2026-PRIYA1", rawStatus: "Explicit citizen consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(8, 15, 52) },
        { id: "se_p3", applicationId: "DEMO-APP-2026-PRIYA1", rawStatus: "DEMO sandbox: application transmitted (Ref DEMO-SUB-2026-PRI1).", normalizedStatus: "submitted", source: "demo", observedAt: d8 },
        { id: "se_p4", applicationId: "DEMO-APP-2026-PRIYA1", rawStatus: "DEMO: Bank auto-debit & PRAN allocation check underway.", normalizedStatus: "verification", source: "demo", observedAt: d2 },
      ],
      notices: [],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-AARAV1",
      ownerId: "demo-aarav",
      subjectId: "demo-aarav",
      schemeId: "rajarshi-shahu-mahadbt",
      schemeVersion: 1,
      mode: "ai",
      status: "department_review",
      currentVersionId: "av_demo_aarav_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d14,
      updatedAt: d4,
      versions: [{
        id: "av_demo_aarav_1",
        version: 1,
        form: {
          fullName: "Aarav Kulkarni", dob: "2006-08-14", gender: "male", mobile: "9000000004",
          address: "Shivajinagar Hostel, Pune, Maharashtra 411005", district: "Pune", state: "Maharashtra",
          residence: "urban", institution: "COEP Technological University, Pune", course: "B.Tech Computer Engineering",
          educationLevel: "graduate", lastPercentage: 84.5, academicYear: "2026-27", category: "obc",
          householdIncome: 195000, aadhaarNumber: "234567890104", bankAccount: "310022445514", ifsc: "MAHB0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", institution: "self-reported", lastPercentage: "extracted" },
        createdAt: d14, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_aarav1",
      }],
      consents: [{
        id: "cons_demo_aarav1", applicationId: "DEMO-APP-2026-AARAV1", versionId: "av_demo_aarav_1",
        actorId: "demo-aarav", purpose: "MahaDBT scholarship sandbox consent", snapshotHash: "demo_snap_aarav1",
        timestamp: d14, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_aarav1", applicationId: "DEMO-APP-2026-AARAV1", versionId: "av_demo_aarav_1",
        mode: "sandbox", idempotencyKey: "idem_demo_aarav1", externalRef: "DEMO-SUB-2026-AAR1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-AAR1", createdAt: d14,
      }],
      statusEvents: [
        { id: "se_a1", applicationId: "DEMO-APP-2026-AARAV1", rawStatus: "Scholarship application audited & citizen consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(14, 15, 20) },
        { id: "se_a2", applicationId: "DEMO-APP-2026-AARAV1", rawStatus: "DEMO sandbox: submitted to MahaDBT sandbox desk (Ref DEMO-SUB-2026-AAR1).", normalizedStatus: "submitted", source: "demo", observedAt: d14 },
        { id: "se_a3", applicationId: "DEMO-APP-2026-AARAV1", rawStatus: "DEMO: COEP Pune nodal cell verified marksheet (84.5%) and fee receipt.", normalizedStatus: "verification", source: "demo", observedAt: d10 },
        { id: "se_a4", applicationId: "DEMO-APP-2026-AARAV1", rawStatus: "DEMO: Assigned to Directorate of Technical Education scrutiny queue.", normalizedStatus: "department_review", source: "demo", observedAt: d4 },
      ],
      notices: [],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-DELAY1",
      ownerId: "demo-sunita",
      subjectId: "demo-sunita",
      schemeId: "ladki-bahin-mh-demo",
      schemeVersion: 1,
      mode: "manual",
      status: "department_review",
      currentVersionId: "av_demo_delay_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d35,
      updatedAt: d10,
      versions: [{
        id: "av_demo_delay_1",
        version: 1,
        form: {
          fullName: "Sunita Jadhav", dob: "1992-05-10", gender: "female", mobile: "9000000005",
          address: "At Post Wai, Taluka Wai, Satara 412803", district: "Satara", state: "Maharashtra",
          residence: "rural", householdIncome: 110000, declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported", state: "self-reported" },
        createdAt: d35, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_delay1",
      }],
      consents: [{
        id: "cons_demo_delay1", applicationId: "DEMO-APP-2026-DELAY1", versionId: "av_demo_delay_1",
        actorId: "demo-sunita", purpose: "Demo sandbox submission consent", snapshotHash: "demo_snap_delay1",
        timestamp: d35, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_delay1", applicationId: "DEMO-APP-2026-DELAY1", versionId: "av_demo_delay_1",
        mode: "sandbox", idempotencyKey: "idem_demo_delay1", externalRef: "DEMO-SUB-2026-DELAY1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-DELAY1", createdAt: d35,
      }],
      statusEvents: [
        { id: "se_d0", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "Application checked & citizen consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(35, 9, 5) },
        { id: "se_d1", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "DEMO sandbox: application received. Reference DEMO-SUB-2026-DELAY1", normalizedStatus: "submitted", source: "demo", observedAt: d35 },
        { id: "se_d2", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "DEMO: Satara Anganwadi KYC and bank seeding passed.", normalizedStatus: "verification", source: "demo", observedAt: isoOffset(25, 14, 0) },
        { id: "se_d3", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "DEMO: Queued for department review (backlog delay beyond expected window).", normalizedStatus: "department_review", source: "demo", observedAt: d10, reason: "department_backlog" },
      ],
      notices: [],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-CORR1",
      ownerId: "demo-sunita",
      subjectId: "demo-sunita",
      schemeId: "pmuy",
      schemeVersion: 1,
      mode: "ai",
      status: "correction_requested",
      currentVersionId: "av_demo_corr_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d10,
      updatedAt: now,
      versions: [{
        id: "av_demo_corr_1",
        version: 1,
        form: {
          fullName: "Sunita Jadhav", dob: "1992-05-10", gender: "female", mobile: "9000000005",
          address: "At Post Wai, Satara 412803", district: "Satara", state: "Maharashtra",
          residence: "rural", householdIncome: 110000, isBpl: "yes", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported" },
        createdAt: d10, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_corr1",
      }],
      consents: [{
        id: "cons_demo_corr1", applicationId: "DEMO-APP-2026-CORR1", versionId: "av_demo_corr_1",
        actorId: "demo-sunita", purpose: "Demo sandbox submission consent", snapshotHash: "demo_snap_corr1",
        timestamp: d10, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_corr1", applicationId: "DEMO-APP-2026-CORR1", versionId: "av_demo_corr_1",
        mode: "sandbox", idempotencyKey: "idem_demo_corr1", externalRef: "DEMO-SUB-2026-CORR1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-CORR1", createdAt: d10,
      }],
      statusEvents: [
        { id: "se_c0", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "AI-assisted draft completed & consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(10, 11, 0) },
        { id: "se_c1", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "DEMO sandbox: application received. Reference DEMO-SUB-2026-CORR1", normalizedStatus: "submitted", source: "demo", observedAt: d10 },
        { id: "se_c2", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "DEMO: Assigned to OMC LPG distributor verification queue.", normalizedStatus: "verification", source: "demo", observedAt: d6 },
        { id: "se_c3", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "DEMO: Returned for correction — income certificate name mismatch and missing BPL proof.", normalizedStatus: "correction_requested", source: "demo", observedAt: now, reason: "name_mismatch" },
      ],
      notices: [{
        id: "nt_demo_corr1",
        applicationId: "DEMO-APP-2026-CORR1",
        source: "demo-official",
        rawText: `DEMO NOTICE (synthetic): Returned for correction. The name on the income certificate differs from the application and BPL card copy is missing. Submit corrected version before ${deadline15}.`,
        reasonSummary: "Name mismatch on income certificate; missing BPL proof",
        deadline: deadline15,
        missingFields: ["fullName", "doc:bpl_card"],
        receivedAt: now,
      }],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-VIKRAM1",
      ownerId: "demo-vikram",
      subjectId: "demo-vikram",
      schemeId: "mgnrega",
      schemeVersion: 1,
      mode: "manual",
      status: "disbursement_pending",
      currentVersionId: "av_demo_vikram_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d22,
      updatedAt: d1,
      versions: [{
        id: "av_demo_vikram_1",
        version: 1,
        form: {
          fullName: "Vikram Shinde", dob: "1988-09-04", gender: "male", mobile: "9000000006",
          address: "Barshi Road, Solapur, Maharashtra 413401", district: "Solapur", state: "Maharashtra",
          residence: "rural", householdIncome: 135000, isBpl: "no",
          aadhaarNumber: "234567890106", bankAccount: "310022445516", ifsc: "BKID0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", residence: "self-reported" },
        createdAt: d22, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_vikram1",
      }],
      consents: [{
        id: "cons_demo_vikram1", applicationId: "DEMO-APP-2026-VIKRAM1", versionId: "av_demo_vikram_1",
        actorId: "demo-vikram", purpose: "MGNREGA job card & work application sandbox consent", snapshotHash: "demo_snap_vikram1",
        timestamp: d22, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_vikram1", applicationId: "DEMO-APP-2026-VIKRAM1", versionId: "av_demo_vikram_1",
        mode: "sandbox", idempotencyKey: "idem_demo_vikram1", externalRef: "DEMO-SUB-2026-VIK1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-VIK1", createdAt: d22,
      }],
      statusEvents: [
        { id: "se_v1", applicationId: "DEMO-APP-2026-VIKRAM1", rawStatus: "MGNREGA work request & job card consent recorded.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(22, 11, 30) },
        { id: "se_v2", applicationId: "DEMO-APP-2026-VIKRAM1", rawStatus: "DEMO sandbox: submitted to Gram Panchayat muster register (Ref DEMO-SUB-2026-VIK1).", normalizedStatus: "submitted", source: "demo", observedAt: d22 },
        { id: "se_v3", applicationId: "DEMO-APP-2026-VIKRAM1", rawStatus: "DEMO: Solapur Gram Sevak verified rural household & disability accommodation.", normalizedStatus: "verification", source: "demo", observedAt: d18 },
        { id: "se_v4", applicationId: "DEMO-APP-2026-VIKRAM1", rawStatus: "DEMO: Approved; muster wages verified after 14 workdays.", normalizedStatus: "approved", source: "demo", observedAt: d6 },
        { id: "se_v5", applicationId: "DEMO-APP-2026-VIKRAM1", rawStatus: "DEMO: FTO generated; DBT wage disbursement queued to bank account.", normalizedStatus: "disbursement_pending", source: "demo", observedAt: d1 },
      ],
      notices: [],
      benefitRecords: [],
    },
    {
      id: "DEMO-APP-2026-ANANYA1",
      ownerId: "demo-ananya",
      subjectId: "demo-ananya",
      schemeId: "pmmvy",
      schemeVersion: 1,
      mode: "ai",
      status: "verification",
      currentVersionId: "av_demo_ananya_1",
      draftRevision: 2,
      parentApplicationId: null,
      isDemo: true,
      createdAt: d6,
      updatedAt: d1,
      versions: [{
        id: "av_demo_ananya_1",
        version: 1,
        form: {
          fullName: "Ananya Verma", dob: "2000-11-22", gender: "female", mobile: "9000000007",
          address: "Dharampeth, Nagpur, Maharashtra 440010", district: "Nagpur", state: "Maharashtra",
          residence: "urban", householdIncome: 150000, isBpl: "no",
          aadhaarNumber: "234567890107", bankAccount: "310022445517", ifsc: "CNRB0001234", declaration: true,
        },
        docRefs: {},
        fieldProvenance: { fullName: "self-reported", dob: "self-reported" },
        createdAt: d6, reason: "initial", supersedes: null, locked: true, snapshotHash: "demo_snap_ananya1",
      }],
      consents: [{
        id: "cons_demo_ananya1", applicationId: "DEMO-APP-2026-ANANYA1", versionId: "av_demo_ananya_1",
        actorId: "demo-ananya", purpose: "PMMVY maternal benefit sandbox application consent", snapshotHash: "demo_snap_ananya1",
        timestamp: d6, valid: true, invalidatedAt: null,
      }],
      submissions: [{
        id: "sub_demo_ananya1", applicationId: "DEMO-APP-2026-ANANYA1", versionId: "av_demo_ananya_1",
        mode: "sandbox", idempotencyKey: "idem_demo_ananya1", externalRef: "DEMO-SUB-2026-ANA1",
        status: "confirmed", receiptId: "DEMO-RCPT-2026-ANA1", createdAt: d6,
      }],
      statusEvents: [
        { id: "se_an1", applicationId: "DEMO-APP-2026-ANANYA1", rawStatus: "Pre-submission audit passed (100% readiness).", normalizedStatus: "ready_for_review", source: "citizen", observedAt: isoOffset(6, 13, 0) },
        { id: "se_an2", applicationId: "DEMO-APP-2026-ANANYA1", rawStatus: "Citizen consent recorded for PMMVY sandbox submission.", normalizedStatus: "consent_recorded", source: "citizen", observedAt: isoOffset(6, 13, 8) },
        { id: "se_an3", applicationId: "DEMO-APP-2026-ANANYA1", rawStatus: "DEMO sandbox: submitted to ICDS Urban Cell Nagpur (Ref DEMO-SUB-2026-ANA1).", normalizedStatus: "submitted", source: "demo", observedAt: d6 },
        { id: "se_an4", applicationId: "DEMO-APP-2026-ANANYA1", rawStatus: "DEMO: Mother & Child Protection (MCP) card registration check underway.", normalizedStatus: "verification", source: "demo", observedAt: d1 },
      ],
      notices: [],
      benefitRecords: [],
    },
  ];
}

export function ensureRuntimeSeeded(forceDemoReset = false): void {
  const db = getLocalDb();
  const already = db.prepare("SELECT value_json FROM admin_config WHERE key = 'runtime_seeded'").get();
  if (already && !forceDemoReset) return;

  const now = new Date().toISOString();
  const thirtyFiveDaysAgo = new Date(Date.now() - 35 * 86_400_000).toISOString();
  const tenDaysAgo = new Date(Date.now() - 10 * 86_400_000).toISOString();

  // 1. Ensure 52 schemes are present
  const schemeStmt = db.prepare(
    `INSERT OR IGNORE INTO schemes_store (id, data_json, publication, verified, version, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const s of SCHEMES) {
    schemeStmt.run(s.id, JSON.stringify(s), s.publication, s.verified ? 1 : 0, s.version, now);
  }

  // 2. Seed demo users + preferences + subject profiles
  const userStmt = db.prepare(
    `INSERT OR IGNORE INTO users (id, name, mobile, email, role, is_demo, password_salt, password_hash, account_status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, 'active', ?, ?)`,
  );
  const prefStmt = db.prepare(
    `INSERT OR IGNORE INTO user_preferences (user_id, locale, ui_mode, text_size, onboarding_mode, proactive_help, updated_at)
     VALUES (?, ?, 'standard', 'md', ?, 1, ?)`,
  );
  const subjStmt = db.prepare(
    `INSERT OR IGNORE INTO subject_profiles (id, owner_id, relationship, display_name, answers_json, onboarding_json, consent_to_process, consent_at, is_demo, updated_at)
     VALUES (?, ?, 'self', ?, ?, ?, ?, ?, 1, ?)`,
  );

  for (const d of DEMO_USERS) {
    const { salt, hash } = hashPasswordScrypt(DEMO_PASSWORD_HINT, d.passwordSalt);
    userStmt.run(d.user.id, d.user.name, d.user.mobile ?? null, d.user.email ?? null, d.user.role, salt, hash, d.user.createdAt, now);
    const p = PERSONA_ANSWERS[d.user.id];
    prefStmt.run(d.user.id, d.locale, p?.mode ?? "manual", now);
    if (d.user.role === "citizen") {
      const answers = mkAnswers(p?.answers ?? { fullName: d.user.name }, now);
      const onboarding = {
        currentQuestionId: p?.completed ? null : "fullName",
        completedAt: p?.completed ? now : null,
        mode: p?.mode ?? "manual",
      };
      subjStmt.run(
        d.user.id,
        d.user.id,
        d.user.name,
        JSON.stringify(answers),
        JSON.stringify(onboarding),
        p?.completed ? 1 : 0,
        p?.completed ? now : null,
        now,
      );
    }
  }

  // 3. Seed realistic documents for Savitri, Aarav, and Sunita
  const savitriIncomeDoc: VaultDocument = {
    id: "doc_demo_savitri_inc",
    ownerId: "demo-savitri",
    type: "income_certificate",
    status: "reviewed",
    expiresAt: "2027-03-31",
    currentVersionId: "dv_demo_savitri_inc_1",
    source: "demo",
    createdAt: tenDaysAgo,
    versions: [{
      id: "dv_demo_savitri_inc_1",
      documentId: "doc_demo_savitri_inc",
      version: 1,
      fileName: "savitri-income-certificate-demo.pdf",
      mime: "application/pdf",
      size: 42180,
      hash: "demo-hash-savitri-inc-1",
      reviewStatus: "reviewed",
      createdAt: tenDaysAgo,
      issues: [],
      extraction: [
        { key: "fullName", label: "Full name", value: "Savitri Deshmukh", confidence: 0.94, confirmed: true },
        { key: "annualIncome", label: "Annual income", value: "84000", confidence: 0.92, confirmed: true },
        { key: "validTill", label: "Valid till", value: "2027-03-31", confidence: 0.9, confirmed: true },
      ],
    }],
  };

  const sunitaIncomeDoc: VaultDocument = {
    id: "doc_demo_sunita_inc",
    ownerId: "demo-sunita",
    type: "income_certificate",
    status: "needs_attention",
    expiresAt: "2027-06-30",
    currentVersionId: "dv_demo_sunita_inc_1",
    source: "demo",
    createdAt: thirtyFiveDaysAgo,
    versions: [{
      id: "dv_demo_sunita_inc_1",
      documentId: "doc_demo_sunita_inc",
      version: 1,
      fileName: "sunita-income-cert-demo.pdf",
      mime: "application/pdf",
      size: 38400,
      hash: "demo-hash-sunita-inc-1",
      reviewStatus: "pending",
      createdAt: thirtyFiveDaysAgo,
      issues: [{
        code: "name_mismatch",
        severity: "blocking",
        field: "fullName",
        message: {
          en: "Name on certificate (Sunita Jadhavrao) differs from your profile (Sunita Jadhav).",
          hi: "प्रमाणपत्र पर नाम (Sunita Jadhavrao) आपकी प्रोफ़ाइल (Sunita Jadhav) से अलग है।",
          mr: "प्रमाणपत्रावरील नाव (Sunita Jadhavrao) तुमच्या प्रोफाइलपेक्षा (Sunita Jadhav) वेगळे आहे.",
        },
      }],
      extraction: [
        { key: "fullName", label: "Full name", value: "Sunita Jadhavrao", confidence: 0.86, needsConfirmation: true },
        { key: "annualIncome", label: "Annual income", value: "110000", confidence: 0.91, confirmed: true },
      ],
    }],
  };

  const aaravMarksheetDoc: VaultDocument = {
    id: "doc_demo_aarav_mk",
    ownerId: "demo-aarav",
    type: "marksheet",
    status: "reviewed",
    expiresAt: null,
    currentVersionId: "dv_demo_aarav_mk_1",
    source: "demo",
    createdAt: tenDaysAgo,
    versions: [{
      id: "dv_demo_aarav_mk_1",
      documentId: "doc_demo_aarav_mk",
      version: 1,
      fileName: "aarav-sem4-marksheet-demo.pdf",
      mime: "application/pdf",
      size: 55100,
      hash: "demo-hash-aarav-mk-1",
      reviewStatus: "reviewed",
      createdAt: tenDaysAgo,
      issues: [],
      extraction: [
        { key: "fullName", label: "Full name", value: "Aarav Kulkarni", confidence: 0.96, confirmed: true },
        { key: "percentage", label: "Percentage", value: "84.5", confidence: 0.94, confirmed: true },
        { key: "year", label: "Year", value: "2026", confidence: 0.95, confirmed: true },
      ],
    }],
  };

  const docStmt = db.prepare(
    `INSERT OR IGNORE INTO documents (id, owner_id, user_id, doc_type, status, expires_at, current_version_id, source, versions_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const d of [savitriIncomeDoc, sunitaIncomeDoc, aaravMarksheetDoc]) {
    docStmt.run(d.id, d.ownerId, d.ownerId, d.type, d.status, d.expiresAt, d.currentVersionId, d.source, JSON.stringify(d.versions), d.createdAt, now);
  }

  // 4. Seed realistic 4-5 step sandbox applications for ALL 7 citizen personas
  const demoApps = buildDemoApplications();
  const sunitaCorrectionApp = demoApps.find((a) => a.id === "DEMO-APP-2026-CORR1")!;

  const appStmt = db.prepare(
    `INSERT OR IGNORE INTO applications (id, owner_id, subject_id, scheme_id, scheme_version, mode, status, current_version_id, draft_revision, data_json, parent_application_id, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  const sbStmt = db.prepare(
    `INSERT OR IGNORE INTO sandbox_applications (id, application_id, scheme_id, department_name, status, escalated, scenario_id, submitted_snapshot_json, events_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
  );

  for (const app of demoApps) {
    const scenarioId =
      app.status === "correction_requested"
        ? "scn-correction"
        : app.status === "department_review"
          ? "scn-delay"
          : app.status === "benefit_received"
            ? "scn-benefit"
            : app.status === "approved" || app.status === "disbursement_pending"
              ? "scn-approve"
              : "scn-doc-verify";
    appStmt.run(app.id, app.ownerId, app.subjectId, app.schemeId, app.schemeVersion, app.mode, app.status, app.currentVersionId, app.draftRevision, JSON.stringify(app), app.parentApplicationId, app.createdAt, app.updatedAt);
    sbStmt.run(
      app.submissions[0].externalRef,
      app.id,
      app.schemeId,
      "Demo Welfare Department",
      app.status,
      scenarioId,
      JSON.stringify(app.versions[0]),
      JSON.stringify(app.statusEvents),
      app.createdAt,
      app.updatedAt,
    );
  }

  // 5. Seed trusted family access grant: Savitri -> Priya
  db.prepare(
    `INSERT OR IGNORE INTO access_grants
     (id, subject_id, grantor_id, grantee_id, grantee_kind, grantee_label, grantee_contact, scopes_json, purpose, invite_code, notify_scopes, accepted, accepted_at, expires_at, revoked_at, created_at)
     VALUES (?, ?, ?, ?, 'family', ?, ?, ?, ?, ?, 1, 1, ?, ?, NULL, ?)`,
  ).run(
    "grant_demo_savitri_priya",
    "demo-savitri",
    "demo-savitri",
    "demo-priya",
    "Priya Patil (Daughter)",
    "9000000003",
    JSON.stringify(["view_profile", "upload_docs", "draft_application", "view_status"]),
    "Help mother Savitri with pension & healthcare applications",
    "SAR-DEMO-FAM1",
    tenDaysAgo,
    new Date(Date.now() + 30 * 86_400_000).toISOString(),
    tenDaysAgo,
  );

  // 6. Seed notifications for Sunita
  db.prepare(
    `INSERT OR IGNORE INTO notifications (id, user_id, event_key, kind, title_json, body_json, href, read_at, delivery_json, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, 1, ?)`,
  ).run(
    "ntf_demo_sunita_corr",
    "demo-sunita",
    `correction:${sunitaCorrectionApp.id}:v1`,
    "correction",
    JSON.stringify({ en: "Demo notice: correction requested", hi: "डेमो सूचना: सुधार माँगा गया", mr: "डेमो सूचना: दुरुस्ती मागितली" }),
    JSON.stringify({ en: "Open your PM Ujjwala application to fix the name mismatch and attach BPL proof.", hi: "नाम मिलान ठीक करने के लिए आवेदन खोलें।", mr: "नावातील तफावत दुरुस्त करण्यासाठी अर्ज उघडा." }),
    `/applications/${sunitaCorrectionApp.id}/correction`,
    JSON.stringify({ inapp: "delivered" }),
    now,
  );

  db.prepare(
    `INSERT INTO admin_config (key, value_json, updated_at) VALUES ('runtime_seeded', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
  ).run(JSON.stringify({ seededAt: now, demoPersonas: DEMO_USERS.length, schemes: SCHEMES.length }), now);
}

/**
 * Safe demo workspace reset: ONLY removes demo rows (is_demo = 1) and demo user data,
 * leaving any non-demo registered citizen accounts untouched!
 */
export function resetDemoWorkspace(): void {
  const db = getLocalDb();
  const demoIds = DEMO_USERS.map((d) => d.user.id);
  const placeholders = demoIds.map(() => "?").join(",");

  db.exec("BEGIN");
  try {
    db.prepare(`DELETE FROM notifications WHERE is_demo = 1 OR user_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM grievances WHERE is_demo = 1 OR owner_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM sandbox_applications WHERE application_id IN (SELECT id FROM applications WHERE is_demo = 1 OR owner_id IN (${placeholders}))`).run(...demoIds);
    db.prepare(`DELETE FROM idempotency_keys WHERE application_id IN (SELECT id FROM applications WHERE is_demo = 1 OR owner_id IN (${placeholders}))`).run(...demoIds);
    db.prepare(`DELETE FROM applications WHERE is_demo = 1 OR owner_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM documents WHERE user_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM access_grants WHERE grantor_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM subject_profiles WHERE is_demo = 1 OR owner_id IN (${placeholders})`).run(...demoIds);
    db.prepare(`DELETE FROM bookmarks WHERE user_id IN (${placeholders})`).run(...demoIds);
    db.prepare("DELETE FROM scheme_records_admin").run();
    db.prepare("DELETE FROM analytics_events WHERE source = 'demo'").run();
    db.prepare("DELETE FROM admin_config WHERE key = 'runtime_seeded'").run();
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  ensureRuntimeSeeded(true);
}
