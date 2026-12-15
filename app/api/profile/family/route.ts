import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import type { ProfileAnswers, SubjectProfile } from "@/lib/types";

const AddFamilySchema = z.object({
  relationship: z.enum(["spouse", "child", "parent", "sibling", "other"]),
  name: z.string().trim().min(2).max(80).refine((s) => !/\d/.test(s), "Name cannot contain digits"),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  gender: z.enum(["male", "female", "other"]),
  consent: z.literal(true),
});

const PatchFamilySchema = z.object({
  subjectId: z.string().min(1),
  relationship: z.enum(["spouse", "child", "parent", "sibling", "other"]).optional(),
  name: z.string().trim().min(2).max(80).optional(),
  dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gender: z.enum(["male", "female", "other"]).optional(),
});

const DeleteFamilySchema = z.object({
  subjectId: z.string().min(1),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, AddFamilySchema);
  if (!parsed.ok) return parsed.response;

  const { relationship, name, dob, gender } = parsed.data;
  const id = `fam_${crypto.randomBytes(8).toString("hex")}`;
  const now = new Date().toISOString();
  const answers: ProfileAnswers = {
    fullName: { value: name, status: "known", provenance: "self-reported", updatedAt: now },
    dob: { value: dob, status: "known", provenance: "self-reported", updatedAt: now },
    gender: { value: gender, status: "known", provenance: "self-reported", updatedAt: now },
  };
  const onboarding = { currentQuestionId: null, completedAt: null, mode: "manual" as const };

  const db = getLocalDb();
  db.prepare(
    `INSERT INTO subject_profiles (id, owner_id, relationship, display_name, answers_json, onboarding_json, consent_to_process, consent_at, is_demo, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
  ).run(id, user.id, relationship, name, JSON.stringify(answers), JSON.stringify(onboarding), now, user.isDemo ? 1 : 0, now);

  writeAuditEvent(user.id, "family_member_added", id, { relationship });

  const subject: SubjectProfile = {
    id,
    ownerId: user.id,
    relationship,
    displayName: name,
    answers,
    onboarding,
    consentToProcess: true,
    consentAt: now,
    updatedAt: now,
  };
  return ok({ subject }, 201);
}

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, PatchFamilySchema);
  if (!parsed.ok) return parsed.response;

  const { subjectId, relationship, name, dob, gender } = parsed.data;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM subject_profiles WHERE id = ? AND owner_id = ? AND relationship != 'self' AND deleted_at IS NULL")
    .get(subjectId, user.id);
  if (!row) return fail(404, "not_found", "Family member not found.");

  const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
  const now = new Date().toISOString();
  if (name) answers.fullName = { value: name, status: "known", provenance: "self-reported", updatedAt: now };
  if (dob) answers.dob = { value: dob, status: "known", provenance: "self-reported", updatedAt: now };
  if (gender) answers.gender = { value: gender, status: "known", provenance: "self-reported", updatedAt: now };

  db.prepare("UPDATE subject_profiles SET display_name = ?, relationship = ?, answers_json = ?, updated_at = ? WHERE id = ?")
    .run(name ?? String(row.display_name), relationship ?? String(row.relationship), JSON.stringify(answers), now, subjectId);

  writeAuditEvent(user.id, "family_member_updated", subjectId);
  return ok({ updated: true });
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, DeleteFamilySchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const res = db
    .prepare("UPDATE subject_profiles SET deleted_at = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND relationship != 'self'")
    .run(new Date().toISOString(), new Date().toISOString(), parsed.data.subjectId, user.id);
  if (res.changes === 0) return fail(404, "not_found", "Family member not found.");
  writeAuditEvent(user.id, "family_member_removed", parsed.data.subjectId);
  return ok({ deleted: true });
}
