import { ok, fail } from "@/server/http";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getAuthenticatedUser, authorizeSubject } from "@/server/auth/session";
import { evaluateScheme } from "@/lib/eligibility/engine";
import { getLocalDb } from "@/server/db/local-sqlite";
import type { ProfileAnswers } from "@/lib/types";

export async function GET(req: Request, ctx: RouteContext<"/api/schemes/[id]">) {
  const { id } = await ctx.params;
  const scheme = await govProvider.fetchSchemeDetails(id);
  if (!scheme) return fail(404, "scheme_not_found", "Scheme not found.");

  const formSchema = await govProvider.fetchApplicationFormSchema(scheme.templateId);
  const user = await getAuthenticatedUser(req);
  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") ?? user?.id ?? null;

  let eligibility: ReturnType<typeof evaluateScheme> | null = null;
  if (user && subjectId && authorizeSubject(user, subjectId, "view_profile").ok) {
    const db = getLocalDb();
    const row = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
    if (row) {
      const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
      eligibility = evaluateScheme(scheme, answers);
    }
  }

  return ok({ scheme, formSchema, eligibility });
}
