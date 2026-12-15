import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { computeMatches, LIFE_EVENTS, summariseChanges } from "@/services/profile";
import { QUESTION_BY_ID, rawToAnswer, type Raw } from "@/data/questions";
import type { ProfileAnswers } from "@/lib/types";

const LifeEventBodySchema = z.object({
  subjectId: z.string().min(1).optional(),
  eventId: z.enum(["graduated", "retired", "lost_job", "family_change", "moved"]),
  values: z.record(z.string(), z.union([z.string(), z.array(z.string())])).default({}),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, LifeEventBodySchema);
  if (!parsed.ok) return parsed.response;

  const subjectId = parsed.data.subjectId ?? user.id;
  const def = LIFE_EVENTS.find((e) => e.id === parsed.data.eventId);
  if (!def) return fail(400, "invalid_event", "Unknown life event.");

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM subject_profiles WHERE id = ? AND owner_id = ? AND deleted_at IS NULL").get(subjectId, user.id);
  if (!row) return fail(404, "not_found", "Subject profile not found.");

  const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
  const before = computeMatches(answers);
  const now = new Date().toISOString();

  for (const [k, v] of Object.entries(def.preset)) {
    answers[k] = { value: v, status: "known", provenance: "self-reported", updatedAt: now };
  }
  for (const inp of def.inputs) {
    const raw = parsed.data.values[inp.q] as Raw | undefined;
    if (raw === undefined || (Array.isArray(raw) ? raw.length === 0 : String(raw).trim() === "")) continue;
    const q = QUESTION_BY_ID[inp.q];
    if (!q) continue;
    const r = rawToAnswer(q, raw);
    if (!r.ok) return fail(400, "invalid_input", `Invalid value for ${inp.q}: ${r.error}`);
    if (r.answer.status === "known") {
      for (const [k, v] of Object.entries(r.answer.values)) {
        answers[k] = { value: v, status: "known", provenance: "self-reported", updatedAt: now };
      }
    }
  }

  db.prepare("UPDATE subject_profiles SET answers_json = ?, updated_at = ? WHERE id = ?")
    .run(JSON.stringify(answers), now, subjectId);

  const after = computeMatches(answers);
  const changes = summariseChanges(before, after);
  writeAuditEvent(user.id, "life_event_applied", subjectId, { event: def.id, gained: changes.gained.length });

  return ok({
    changes,
    beforeTotal: before.total,
    afterTotal: after.total,
    answers,
  });
}
