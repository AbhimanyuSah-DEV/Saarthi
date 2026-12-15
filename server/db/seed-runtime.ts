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

const PERSONA_ANSWERS: Record<string, { answers: Record<string, AnswerValue>; completed: boolean; mode: "manual" | "voice" }> = {
  "demo-ramesh": {
    completed: false,
    mode: "voice",
    answers: { fullName: "Ramesh Patil", mobile: "9000000001" },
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
      maritalStatus: "widowed",
      employment: "retired",
      isStudent: false,
      isFarmer: false,
      householdIncome: 84000,
      individualIncome: 0,
      householdSize: 2,
      isBpl: true,
      hasBankAccount: true,
      hasLpg: true,
      ownsPuccaHouse: false,
      paysIncomeTax: false,
      isPensioner: false,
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
      maritalStatus: "married",
      employment: "salaried",
      isStudent: false,
      isFarmer: false,
      hasBankAccount: true,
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
      isStudent: true,
      educationLevel: "graduate",
      institution: "COEP Technological University, Pune",
      employment: "student",
      householdIncome: 195000,
      hasBankAccount: true,
      isBpl: false,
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
      maritalStatus: "married",
      employment: "self_employed",
      isStudent: false,
      isFarmer: false,
      householdIncome: 110000,
      householdSize: 4,
      isBpl: true,
      hasBankAccount: true,
      hasLpg: false,
      paysIncomeTax: false,
      ownsPuccaHouse: false,
    },
  },
};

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

  // 4. Seed Sunita's two synthetic sandbox applications (1 delayed, 1 correction_requested)
  const sunitaDelayedApp: Application = {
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
    createdAt: thirtyFiveDaysAgo,
    updatedAt: tenDaysAgo,
    versions: [{
      id: "av_demo_delay_1",
      version: 1,
      form: {
        fullName: "Sunita Jadhav",
        dob: "1992-05-10",
        gender: "female",
        mobile: "9000000005",
        address: "At Post Wai, Taluka Wai, Satara 412803",
        district: "Satara",
        state: "Maharashtra",
        residence: "rural",
        householdIncome: 110000,
        declaration: true,
      },
      docRefs: {},
      fieldProvenance: { fullName: "self-reported", dob: "self-reported", state: "self-reported" },
      createdAt: thirtyFiveDaysAgo,
      reason: "initial",
      supersedes: null,
      locked: true,
      snapshotHash: "demo_snap_delay1",
    }],
    consents: [{
      id: "cons_demo_delay1",
      applicationId: "DEMO-APP-2026-DELAY1",
      versionId: "av_demo_delay_1",
      actorId: "demo-sunita",
      purpose: "Demo sandbox submission consent",
      snapshotHash: "demo_snap_delay1",
      timestamp: thirtyFiveDaysAgo,
      valid: true,
      invalidatedAt: null,
    }],
    submissions: [{
      id: "sub_demo_delay1",
      applicationId: "DEMO-APP-2026-DELAY1",
      versionId: "av_demo_delay_1",
      mode: "sandbox",
      idempotencyKey: "idem_demo_delay1",
      externalRef: "DEMO-SUB-2026-DELAY1",
      status: "confirmed",
      receiptId: "DEMO-RCPT-2026-DELAY1",
      createdAt: thirtyFiveDaysAgo,
    }],
    statusEvents: [
      { id: "se_d1", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "DEMO sandbox: application received. Reference DEMO-SUB-2026-DELAY1", normalizedStatus: "submitted", source: "demo", observedAt: thirtyFiveDaysAgo },
      { id: "se_d2", applicationId: "DEMO-APP-2026-DELAY1", rawStatus: "DEMO: Verification complete; queued for department review (backlog observed).", normalizedStatus: "department_review", source: "demo", observedAt: tenDaysAgo, reason: "department_backlog" },
    ],
    notices: [],
    benefitRecords: [],
  };

  const deadline15 = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
  const sunitaCorrectionApp: Application = {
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
    createdAt: tenDaysAgo,
    updatedAt: now,
    versions: [{
      id: "av_demo_corr_1",
      version: 1,
      form: {
        fullName: "Sunita Jadhav",
        dob: "1992-05-10",
        gender: "female",
        mobile: "9000000005",
        address: "At Post Wai, Satara 412803",
        district: "Satara",
        state: "Maharashtra",
        residence: "rural",
        householdIncome: 110000,
        isBpl: "yes",
        declaration: true,
      },
      docRefs: {},
      fieldProvenance: { fullName: "self-reported", dob: "self-reported" },
      createdAt: tenDaysAgo,
      reason: "initial",
      supersedes: null,
      locked: true,
      snapshotHash: "demo_snap_corr1",
    }],
    consents: [{
      id: "cons_demo_corr1",
      applicationId: "DEMO-APP-2026-CORR1",
      versionId: "av_demo_corr_1",
      actorId: "demo-sunita",
      purpose: "Demo sandbox submission consent",
      snapshotHash: "demo_snap_corr1",
      timestamp: tenDaysAgo,
      valid: true,
      invalidatedAt: null,
    }],
    submissions: [{
      id: "sub_demo_corr1",
      applicationId: "DEMO-APP-2026-CORR1",
      versionId: "av_demo_corr_1",
      mode: "sandbox",
      idempotencyKey: "idem_demo_corr1",
      externalRef: "DEMO-SUB-2026-CORR1",
      status: "confirmed",
      receiptId: "DEMO-RCPT-2026-CORR1",
      createdAt: tenDaysAgo,
    }],
    statusEvents: [
      { id: "se_c1", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "DEMO sandbox: application received. Reference DEMO-SUB-2026-CORR1", normalizedStatus: "submitted", source: "demo", observedAt: tenDaysAgo },
      { id: "se_c2", applicationId: "DEMO-APP-2026-CORR1", rawStatus: "DEMO: Returned for correction — income certificate name mismatch and missing BPL proof.", normalizedStatus: "correction_requested", source: "demo", observedAt: now, reason: "name_mismatch" },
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
  };

  const appStmt = db.prepare(
    `INSERT OR IGNORE INTO applications (id, owner_id, subject_id, scheme_id, scheme_version, mode, status, current_version_id, draft_revision, data_json, parent_application_id, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
  );
  const sbStmt = db.prepare(
    `INSERT OR IGNORE INTO sandbox_applications (id, application_id, scheme_id, department_name, status, escalated, scenario_id, submitted_snapshot_json, events_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)`,
  );

  for (const app of [sunitaDelayedApp, sunitaCorrectionApp]) {
    appStmt.run(app.id, app.ownerId, app.subjectId, app.schemeId, app.schemeVersion, app.mode, app.status, app.currentVersionId, app.draftRevision, JSON.stringify(app), app.parentApplicationId, app.createdAt, app.updatedAt);
    sbStmt.run(
      app.submissions[0].externalRef,
      app.id,
      app.schemeId,
      "Demo Welfare Department",
      app.status,
      app.status === "correction_requested" ? "scn-correction" : "scn-delay",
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
