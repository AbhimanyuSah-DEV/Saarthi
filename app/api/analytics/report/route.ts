import { z } from "zod";
import { ok, fail } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { buildReport, demoEvents, observedEvents, type AnalyticsEvent } from "@/services/analytics";
import { observedPeople } from "@/services/admin-stats";
import { DEMO_ANCHOR } from "@/data/synthetic-analytics";
import { loadAppFromRow } from "@/server/applications/repo";
import { callGeminiStructured } from "@/server/ai/gemini-client";
import type { BarrierEvent, Locale, SubjectProfile } from "@/lib/types";

export const maxDuration = 60;

const InsightsSchema = z.object({
  summary: z.string().min(10).max(1200),
  highlights: z.array(z.string()).max(5),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") {
    return fail(403, "forbidden", "Administrator access required for root-cause analytics.");
  }

  const url = new URL(req.url);
  const dataset = url.searchParams.get("dataset") === "observed" ? "observed" : "demo";
  const k = Number(url.searchParams.get("k") ?? "5");
  const rangeDaysRaw = url.searchParams.get("rangeDays");
  const rangeDays = rangeDaysRaw ? Number(rangeDaysRaw) : null;
  const schemeId = url.searchParams.get("schemeId") || undefined;
  const language = (url.searchParams.get("language") as Locale | null) || undefined;
  const withAi = url.searchParams.get("ai") === "true";

  const opts = {
    dataset: dataset as "demo" | "observed",
    k,
    rangeDays,
    bucket: "week" as const,
    filters: { schemeId, language },
  };

  let report;
  if (dataset === "demo") {
    report = buildReport(demoEvents(), opts, DEMO_ANCHOR);
  } else {
    const db = getLocalDb();
    const evRows = db.prepare("SELECT * FROM analytics_events WHERE source = 'observed'").all();
    const barriers: BarrierEvent[] = evRows.filter((r) => r.kind === "barrier").map((r) => ({
      id: String(r.id),
      schemeId: r.scheme_id ? String(r.scheme_id) : null,
      stage: String(r.stage) as BarrierEvent["stage"],
      reason: String(r.reason ?? "other") as BarrierEvent["reason"],
      detail: r.detail ? String(r.detail) : undefined,
      language: String(r.language) as Locale,
      region: String(r.region),
      source: "observed",
      occurredAt: String(r.occurred_at),
    }));
    const subRows = db.prepare("SELECT * FROM subject_profiles WHERE deleted_at IS NULL").all();
    const subjects: Record<string, SubjectProfile> = {};
    for (const r of subRows) {
      const id = String(r.id);
      subjects[id] = {
        id,
        ownerId: String(r.owner_id),
        relationship: String(r.relationship) as SubjectProfile["relationship"],
        displayName: String(r.display_name),
        answers: JSON.parse(String(r.answers_json || "{}")),
        onboarding: JSON.parse(String(r.onboarding_json || "{}")),
        consentToProcess: Boolean(r.consent_to_process),
        consentAt: r.consent_at ? String(r.consent_at) : null,
        updatedAt: String(r.updated_at),
      };
    }
    const apps = db.prepare("SELECT * FROM applications WHERE deleted_at IS NULL").all().map(loadAppFromRow);
    const people = observedPeople(subjects, apps, "en");
    const obs: AnalyticsEvent[] = observedEvents({ barriers, people });
    report = buildReport(obs, opts, new Date().toISOString());
  }

  let aiSummary: { provider: "gemini-live" | "demo-fallback"; summary: string; highlights: string[] } | null = null;
  if (withAi && !report.meta.insufficient) {
    const aggregatedPayload = {
      source: report.meta.source,
      k: report.meta.k,
      funnel: report.funnel.map((f) => ({ stage: f.stage, count: f.display, conversionPct: f.conversionPct })),
      topBarriers: report.barriers.slice(0, 5).map((b) => ({ reason: b.reason, count: b.display })),
      topDocBottlenecks: report.documents.slice(0, 5).map((d) => ({ docType: d.docType, total: d.display })),
    };
    const llm = await callGeminiStructured({
      systemInstruction: "Summarize ONLY these aggregated, k-suppressed metrics. Describe observed associations, never causal proof, and never guess suppressed (<k) counts.",
      parts: [{ text: `Aggregated Root-Cause Metrics:\n${JSON.stringify(aggregatedPayload)}\nProvide a concise summary and up to 4 actionable platform improvements.` }],
      schema: InsightsSchema,
      timeoutMs: 9000,
      maxOutputTokens: 450,
    });
    if (llm.ok) {
      aiSummary = { provider: "gemini-live", ...llm.data };
    }
  }

  return ok({ report, aiSummary });
}
