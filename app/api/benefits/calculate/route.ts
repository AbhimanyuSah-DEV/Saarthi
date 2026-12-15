import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser } from "@/server/auth/session";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getLocalDb } from "@/server/db/local-sqlite";
import { evaluateAll } from "@/lib/eligibility/engine";
import { calculateBenefits } from "@/lib/benefits";
import type { ProfileAnswers } from "@/lib/types";

const CalcSchema = z.object({
  subjectId: z.string().min(1).optional(),
  chosenExclusive: z.record(z.string(), z.string()).optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, CalcSchema);
  if (!parsed.ok) return parsed.response;

  const subjectId = parsed.data.subjectId ?? user.id;
  if (!authorizeSubject(user, subjectId, "view_profile").ok) {
    return fail(403, "forbidden", "Not authorized to calculate benefits for this profile.");
  }

  const db = getLocalDb();
  const row = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  if (!row) return fail(404, "not_found", "Subject profile not found.");

  const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
  const schemes = await govProvider.fetchSchemes();
  const results = evaluateAll(schemes, answers);
  const summary = calculateBenefits(schemes, results, parsed.data.chosenExclusive ?? {});

  return ok({
    subjectId,
    summary,
    disclaimer: "Estimated demo figures only. Not guaranteed payouts.",
  });
}
