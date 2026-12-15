import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { computeMatches } from "@/services/profile";
import { computeAge } from "@/lib/profile-fields";
import type { AnswerStatus, AnswerValue, ProfileAnswers, Provenance } from "@/lib/types";

const AnswerEntrySchema = z.object({
  key: z.string().min(1).max(60),
  value: z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()]).optional(),
  status: z.enum(["known", "unknown", "skipped"]).default("known"),
  provenance: z.enum(["self-reported", "extracted", "reviewed"]).default("self-reported"),
  clear: z.boolean().optional(),
});

const AnswersBodySchema = z.object({
  subjectId: z.string().min(1).optional(),
  entries: z.array(AnswerEntrySchema).min(1).max(40),
  onboardingPointer: z.string().nullable().optional(),
  mode: z.enum(["manual", "voice"]).optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, AnswersBodySchema);
  if (!parsed.ok) return parsed.response;

  const subjectId = parsed.data.subjectId ?? user.id;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM subject_profiles WHERE id = ? AND owner_id = ? AND deleted_at IS NULL").get(subjectId, user.id);
  if (!row) return fail(404, "not_found", "Subject profile not found.");

  const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
  const now = new Date().toISOString();

  for (const e of parsed.data.entries) {
    if (e.clear) {
      delete answers[e.key];
      continue;
    }
    // Validate DOB sanity if provided
    if (e.key === "dob" && e.status === "known" && typeof e.value === "string") {
      const age = computeAge(e.value);
      if (age === null || age < 0 || age > 120) {
        return fail(400, "invalid_dob", "Date of birth must represent a valid age between 0 and 120.");
      }
    }
    const status: AnswerStatus = e.status;
    const prev = answers[e.key];
    const provenance: Provenance = prev?.provenance === "extracted" && e.provenance === "self-reported" ? "reviewed" : e.provenance;
    answers[e.key] = {
      value: status === "known" ? ((e.value ?? null) as AnswerValue) : null,
      status,
      provenance,
      updatedAt: now,
    };
  }

  const onboarding = JSON.parse(String(row.onboarding_json || '{"currentQuestionId":null,"completedAt":null,"mode":"manual"}'));
  if (parsed.data.onboardingPointer !== undefined) onboarding.currentQuestionId = parsed.data.onboardingPointer;
  if (parsed.data.mode) onboarding.mode = parsed.data.mode;

  const displayName =
    answers.fullName?.status === "known" && typeof answers.fullName.value === "string" && answers.fullName.value.trim().length >= 2
      ? answers.fullName.value.trim()
      : String(row.display_name);

  db.prepare("UPDATE subject_profiles SET display_name = ?, answers_json = ?, onboarding_json = ?, updated_at = ? WHERE id = ?")
    .run(displayName, JSON.stringify(answers), JSON.stringify(onboarding), now, subjectId);

  writeAuditEvent(user.id, "profile.answers_updated", subjectId, { keys: parsed.data.entries.map((x) => x.key).join(",") });
  const matches = computeMatches(answers);

  return ok({
    subjectId,
    answers,
    onboarding,
    matches: {
      mayQualifyIds: matches.mayQualify.map((s) => s.id),
      needsInfoIds: matches.needsInfo.map((s) => s.id),
      total: matches.total,
      completionPct: matches.completionPct,
      provisional: matches.provisional,
    },
  });
}
