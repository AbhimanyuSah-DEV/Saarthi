import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser } from "@/server/auth/session";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getLocalDb } from "@/server/db/local-sqlite";
import { evaluateAll, isRecommendable } from "@/lib/eligibility/engine";
import { profileCompletion } from "@/lib/profile-fields";
import type { ProfileAnswers } from "@/lib/types";

const EvalSchema = z.object({
  subjectId: z.string().min(1).optional(),
  grantId: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, EvalSchema);
  if (!parsed.ok) return parsed.response;

  const subjectId = parsed.data.subjectId ?? user.id;
  const auth = authorizeSubject(user, subjectId, "view_profile", parsed.data.grantId);
  if (!auth.ok) return fail(403, "forbidden", "Not authorized to evaluate this profile.");

  const db = getLocalDb();
  const row = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  if (!row) return fail(404, "not_found", "Subject profile not found.");

  const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
  const allSchemes = await govProvider.fetchSchemes();
  const pool = allSchemes.filter((s) => isRecommendable(s));
  const results = evaluateAll(pool, answers);

  const mayQualify = pool.filter((s) => results[s.id].overall === "APPEARS_TO_MATCH");
  const needsInfo = pool
    .filter((s) => results[s.id].overall === "NEEDS_INFO")
    .sort((a, b) => results[a.id].unknownMandatory.length - results[b.id].unknownMandatory.length);
  const doesNotMatch = pool.filter((s) => results[s.id].overall === "DOES_NOT_MATCH");
  const completion = profileCompletion(answers);

  return ok({
    subjectId,
    results,
    mayQualifyIds: mayQualify.map((s) => s.id),
    needsInfoIds: needsInfo.map((s) => s.id),
    doesNotMatchIds: doesNotMatch.map((s) => s.id),
    completion,
    provisional: [...mayQualify, ...needsInfo].some((s) => results[s.id].provisional) || completion.pct < 100,
    evaluatedAt: new Date().toISOString(),
  });
}
