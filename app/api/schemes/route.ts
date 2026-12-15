import { ok } from "@/server/http";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getAuthenticatedUser } from "@/server/auth/session";
import { chipsToQuery, parseNlQuery, searchSchemes } from "@/services/schemes";
import { evaluateScheme, isRecommendable } from "@/lib/eligibility/engine";
import { getLocalDb } from "@/server/db/local-sqlite";
import type { Jurisdiction, ProfileAnswers, SchemeCategory } from "@/lib/types";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim() ?? "";
  const category = url.searchParams.get("category") as SchemeCategory | null;
  const jurisdiction = url.searchParams.get("jurisdiction") as Jurisdiction | null;
  const includeExpired = url.searchParams.get("includeExpired") === "true";
  const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize") ?? "60") || 60));

  let schemes = await govProvider.fetchSchemes({
    ...(category ? { category } : {}),
    ...(jurisdiction ? { jurisdiction } : {}),
  });

  if (!includeExpired) {
    schemes = schemes.filter((s) => isRecommendable(s));
  }

  let relaxed = false;
  let parsedChips: ReturnType<typeof parseNlQuery>["chips"] = [];
  if (q) {
    const parsed = parseNlQuery(q);
    parsedChips = parsed.chips;
    const queryObj = chipsToQuery(parsed.chips, parsed.keywords);
    const res = searchSchemes(schemes, queryObj);
    schemes = res.items;
    relaxed = res.relaxed;
  }

  // Optional personalized eligibility sorting when authenticated
  const user = await getAuthenticatedUser(req);
  const subjectId = url.searchParams.get("subjectId") ?? user?.id ?? null;
  let eligibility: Record<string, ReturnType<typeof evaluateScheme>> | undefined;
  if (user && subjectId) {
    const db = getLocalDb();
    const row = db.prepare("SELECT owner_id, answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
    if (row && String(row.owner_id) === user.id) {
      const answers = JSON.parse(String(row.answers_json || "{}")) as ProfileAnswers;
      eligibility = {};
      for (const s of schemes) eligibility[s.id] = evaluateScheme(s, answers);
      const rank = { APPEARS_TO_MATCH: 0, NEEDS_INFO: 1, DOES_NOT_MATCH: 2 } as const;
      schemes = [...schemes].sort((a, b) => rank[eligibility![a.id].overall] - rank[eligibility![b.id].overall]);
    }
  }

  const total = schemes.length;
  const start = (page - 1) * pageSize;
  const items = schemes.slice(start, start + pageSize);

  return ok({
    items,
    total,
    page,
    pageSize,
    relaxed,
    chips: parsedChips,
    ...(eligibility ? { eligibility } : {}),
  });
}
