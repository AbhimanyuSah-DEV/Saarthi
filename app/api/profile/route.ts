import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { FIELDS } from "@/lib/profile-fields";
import type { ProfileAnswers, SubjectProfile } from "@/lib/types";

const MASKED_KEYS = new Set(["aadhaar", "aadhaarNumber", "bankAccount", "accountNumber", "ifsc"]);
const SENSITIVE_KEYS = new Set(FIELDS.filter((f) => f.sensitive).map((f) => f.key));

function rowToSubject(r: Record<string, unknown>, redactSensitive = false): SubjectProfile {
  const rawAnswers = JSON.parse(String(r.answers_json || "{}")) as ProfileAnswers;
  let answers = rawAnswers;
  if (redactSensitive) {
    answers = {};
    for (const [k, v] of Object.entries(rawAnswers)) {
      if (SENSITIVE_KEYS.has(k) || MASKED_KEYS.has(k)) continue;
      answers[k] = v;
    }
  }
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    relationship: String(r.relationship) as SubjectProfile["relationship"],
    displayName: String(r.display_name),
    answers,
    onboarding: JSON.parse(String(r.onboarding_json || '{"currentQuestionId":null,"completedAt":null,"mode":"manual"}')),
    consentToProcess: Boolean(r.consent_to_process),
    consentAt: r.consent_at ? String(r.consent_at) : null,
    updatedAt: String(r.updated_at),
  };
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId");
  const grantId = url.searchParams.get("grantId");
  const db = getLocalDb();

  if (subjectId && subjectId !== user.id) {
    const auth = authorizeSubject(user, subjectId, "view_profile", grantId);
    if (!auth.ok) return fail(403, "forbidden", "Access denied to this profile.");
    const row = db.prepare("SELECT * FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
    if (!row) return fail(404, "not_found", "Profile not found.");
    const subject = rowToSubject(row, auth.via === "grant");
    if (auth.via === "grant") {
      writeAuditEvent(user.id, "access.read.profile", grantId ?? subjectId, { scope: "view_profile" });
    }
    return ok({ subjects: { [subject.id]: subject } });
  }

  let rows = db.prepare("SELECT * FROM subject_profiles WHERE owner_id = ? AND deleted_at IS NULL ORDER BY CASE WHEN relationship = 'self' THEN 0 ELSE 1 END, updated_at ASC").all(user.id);
  if (rows.length === 0 && user.role === "citizen") {
    const now = new Date().toISOString();
    const initAnswers: ProfileAnswers = {
      fullName: { value: user.name, status: "known", provenance: "self-reported", updatedAt: now },
      ...(user.mobile ? { mobile: { value: user.mobile, status: "known", provenance: "self-reported", updatedAt: now } } : {}),
    };
    db.prepare(
      `INSERT OR IGNORE INTO subject_profiles (id, owner_id, relationship, display_name, answers_json, onboarding_json, consent_to_process, is_demo, updated_at)
       VALUES (?, ?, 'self', ?, ?, ?, 0, ?, ?)`,
    ).run(user.id, user.id, user.name, JSON.stringify(initAnswers), JSON.stringify({ currentQuestionId: null, completedAt: null, mode: "manual" }), user.isDemo ? 1 : 0, now);
    rows = db.prepare("SELECT * FROM subject_profiles WHERE owner_id = ? AND deleted_at IS NULL").all(user.id);
  }

  const subjects: Record<string, SubjectProfile> = {};
  for (const r of rows) {
    const sub = rowToSubject(r);
    subjects[sub.id] = sub;
  }
  return ok({ subjects });
}

const PatchProfileSchema = z.object({
  subjectId: z.string().min(1).optional(),
  consentToProcess: z.boolean().optional(),
  onboarding: z.object({
    currentQuestionId: z.string().nullable().optional(),
    completedAt: z.string().nullable().optional(),
    mode: z.enum(["manual", "voice"]).optional(),
  }).optional(),
  deleteAnswers: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, PatchProfileSchema);
  if (!parsed.ok) return parsed.response;

  const subjectId = parsed.data.subjectId ?? user.id;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM subject_profiles WHERE id = ? AND owner_id = ? AND deleted_at IS NULL").get(subjectId, user.id);
  if (!row) return fail(404, "not_found", "Subject profile not found.");

  const now = new Date().toISOString();
  if (parsed.data.deleteAnswers) {
    db.prepare("UPDATE subject_profiles SET answers_json = '{}', consent_to_process = 0, consent_at = NULL, onboarding_json = ?, updated_at = ? WHERE id = ?")
      .run(JSON.stringify({ currentQuestionId: null, completedAt: null, mode: "manual" }), now, subjectId);
    writeAuditEvent(user.id, "profile_answers_deleted", subjectId);
  }

  if (typeof parsed.data.consentToProcess === "boolean") {
    db.prepare("UPDATE subject_profiles SET consent_to_process = ?, consent_at = ?, updated_at = ? WHERE id = ?")
      .run(parsed.data.consentToProcess ? 1 : 0, parsed.data.consentToProcess ? now : null, now, subjectId);
    writeAuditEvent(user.id, parsed.data.consentToProcess ? "profile_consent_given" : "profile_consent_withdrawn", subjectId);
  }

  if (parsed.data.onboarding) {
    const cur = JSON.parse(String(row.onboarding_json || '{"currentQuestionId":null,"completedAt":null,"mode":"manual"}'));
    const next = { ...cur, ...parsed.data.onboarding };
    db.prepare("UPDATE subject_profiles SET onboarding_json = ?, updated_at = ? WHERE id = ?")
      .run(JSON.stringify(next), now, subjectId);
  }

  const updated = db.prepare("SELECT * FROM subject_profiles WHERE id = ?").get(subjectId)!;
  return ok({ subject: rowToSubject(updated) });
}
