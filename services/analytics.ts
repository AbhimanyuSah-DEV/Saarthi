import type { BarrierEvent, BarrierReason, BarrierStage, Locale } from "@/lib/types";
import { generateSyntheticEvents, DEMO_ANCHOR } from "@/data/synthetic-analytics";
import { sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "./api-client";

/**
 * Root-cause analytics service (PRD 4.12, 16).
 *
 * PRIVACY RULES ENFORCED HERE (so no UI can bypass them):
 *  1. SMALL-CELL SUPPRESSION: every published count goes through `cell()` / `partition()`. A count between 1 and k-1 is
 *     returned as `{count: null, suppressed: true, display: "<k"}`: the raw number never leaves this module.
 *  2. COMPLEMENTARY SUPPRESSION: when exactly one cell of a partition is suppressed, the smallest remaining cell is
 *     suppressed too, so the hidden value cannot be recovered by subtracting from the published total.
 *  3. k is clamped to [MIN_K, MAX_K]; callers cannot turn suppression off.
 *  4. Reports carry only aggregates: no journey ids, no individual rankings, no free text, no sensitive profiling.
 *  5. Demo (synthetic) and observed (this device) events are never combined: a report is built from ONE dataset.
 */
export type FunnelStage = "discovery" | "matching" | "draft" | "review" | "submitted" | "resolved";
export const FUNNEL_STAGES: FunnelStage[] = ["discovery", "matching", "draft", "review", "submitted", "resolved"];
export type Dataset = "demo" | "observed";

/** One analytics event. `journey` is an anonymous, dataset-local id used ONLY to count distinct people per stage. */
export interface AnalyticsEvent {
  id: string;
  journey: string;
  kind: "stage" | "barrier";
  stage: FunnelStage;
  schemeId: string | null;
  language: Locale;
  region: string;
  occurredAt: string;
  source: "demo" | "observed";
  reason?: BarrierReason;
  /** taxonomy code only (document type, field key, error code): never free text or PII */
  detail?: string;
}

export const DEFAULT_K = 5;
export const MIN_K = 2;
export const MAX_K = 50;
export const clampK = (k: number | undefined): number => Math.min(MAX_K, Math.max(MIN_K, Math.floor(Number.isFinite(k) ? (k as number) : DEFAULT_K)));

export interface Cell {
  key: string;
  /** null when suppressed */
  count: number | null;
  suppressed: boolean;
  /** "12" or "<5" */
  display: string;
}

/** Suppress one count. 0 is not disclosive; 1..k-1 is. */
export function cell(key: string, n: number, k: number): Cell {
  const kk = clampK(k);
  const suppressed = n > 0 && n < kk;
  return { key, count: suppressed ? null : n, suppressed, display: suppressed ? `<${kk}` : String(n) };
}

/**
 * Suppress a PARTITION of the population (cells add up to a published total): primary suppression plus complementary
 * suppression of the smallest other non-zero cell when exactly one cell was hidden.
 */
export function partition(entries: { key: string; n: number }[], k: number): Cell[] {
  const kk = clampK(k);
  const cells = entries.map((e) => cell(e.key, e.n, kk));
  const hidden = cells.filter((c) => c.suppressed).length;
  if (hidden === 1) {
    let idx = -1, min = Infinity;
    entries.forEach((e, i) => { if (!cells[i].suppressed && e.n > 0 && e.n < min) { min = e.n; idx = i; } });
    if (idx >= 0) cells[idx] = { key: entries[idx].key, count: null, suppressed: true, display: `<${kk}`, };
  }
  return cells;
}

export interface FunnelStep extends Cell {
  stage: FunnelStage;
  /** share of the previous step that reached this one, 0..100, only when both counts are published */
  conversionPct: number | null;
}
export interface TrendPoint {
  bucket: string; // ISO date (start of week / month)
  discovery: Cell; draft: Cell; submitted: Cell; barriers: Cell;
}
export interface LanguageConversion { language: Locale; started: Cell; completed: Cell; ratePct: number | null }
export interface InsightRef {
  id: "dropoff" | "topBarrier" | "topDocument" | "languageGap" | "insufficient";
  vars: Record<string, string | number>;
}

export interface AnalyticsFilters { schemeId?: string; language?: Locale; region?: string; stage?: FunnelStage }
export interface AnalyticsOptions {
  dataset: Dataset;
  k?: number;
  /** only events in the last N days of the dataset anchor (null = everything) */
  rangeDays?: number | null;
  bucket?: "week" | "month";
  filters?: AnalyticsFilters;
}
export interface AnalyticsReport {
  meta: {
    dataset: Dataset;
    /** human label of the data source: shown next to every chart */
    source: "demo-synthetic" | "observed-device";
    k: number;
    from: string | null;
    to: string | null;
    /** total events behind the report (suppressed like any other cell) */
    events: Cell;
    people: Cell;
    insufficient: boolean;
    filters: AnalyticsFilters;
  };
  funnel: FunnelStep[];
  barriers: (Cell & { reason: BarrierReason })[];
  barrierDetails: (Cell & { reason: BarrierReason; detail: string })[];
  documents: (Cell & { docType: string; missing: Cell; invalid: Cell })[];
  trends: TrendPoint[];
  cuts: {
    scheme: Cell[];
    stage: Cell[];
    language: Cell[];
    region: Cell[];
  };
  languageConversion: LanguageConversion[];
  insights: InsightRef[];
}

/* ----------------------------- helpers ----------------------------- */
const DOC_REASONS: BarrierReason[] = ["document_missing", "document_invalid"];
const BARRIER_ORDER: BarrierReason[] = ["document_missing", "document_invalid", "validation_failure", "unknown_criterion", "onboarding_abandoned", "assistance_requested", "correction_reason", "other"];
const count = <T,>(items: T[], keyOf: (x: T) => string): Map<string, number> => {
  const m = new Map<string, number>();
  for (const it of items) m.set(keyOf(it), (m.get(keyOf(it)) ?? 0) + 1);
  return m;
};
const startOfBucket = (iso: string, bucket: "week" | "month"): string => {
  const d = new Date(iso);
  if (bucket === "month") return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)).toISOString().slice(0, 10);
  const day = (d.getUTCDay() + 6) % 7; // Monday start
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10);
};

function applyFilters(events: AnalyticsEvent[], o: AnalyticsOptions, anchorMs: number): AnalyticsEvent[] {
  const f = o.filters ?? {};
  const fromMs = o.rangeDays ? anchorMs - o.rangeDays * 86_400_000 : -Infinity;
  return events.filter((e) =>
    new Date(e.occurredAt).getTime() >= fromMs &&
    (!f.schemeId || e.schemeId === f.schemeId) && (!f.language || e.language === f.language) &&
    (!f.region || e.region === f.region) && (!f.stage || e.stage === f.stage));
}

/**
 * Pure report builder. Input events are RAW; output is suppressed aggregate only.
 * Tested in services/analytics.test.ts.
 */
export function buildReport(allEvents: AnalyticsEvent[], opts: AnalyticsOptions, anchorIso: string = new Date().toISOString()): AnalyticsReport {
  const k = clampK(opts.k);
  const bucket = opts.bucket ?? "week";
  // never mix datasets, even if a caller passes mixed events
  const events = applyFilters(allEvents.filter((e) => e.source === opts.dataset), opts, new Date(anchorIso).getTime());
  const stageEv = events.filter((e) => e.kind === "stage");
  const barrierEv = events.filter((e) => e.kind === "barrier");
  const people = new Set(events.map((e) => e.journey)).size;
  const insufficient = events.length < k;
  const times = events.map((e) => e.occurredAt).sort();

  // Funnel: distinct people who reached each stage
  const reached = FUNNEL_STAGES.map((s) => new Set(stageEv.filter((e) => e.stage === s).map((e) => e.journey)).size);
  const funnel: FunnelStep[] = FUNNEL_STAGES.map((stage, i) => {
    const c = cell(stage, reached[i], k);
    const prev = i === 0 ? null : cell(FUNNEL_STAGES[i - 1], reached[i - 1], k);
    const conversionPct = i > 0 && !c.suppressed && prev && !prev.suppressed && reached[i - 1] > 0 ? Math.round((reached[i] / reached[i - 1]) * 100) : null;
    return { ...c, stage, conversionPct };
  });

  // Barriers by reason (partition of barrier events)
  const byReason = count(barrierEv, (e) => e.reason ?? "other");
  const reasonCells = partition(BARRIER_ORDER.map((r) => ({ key: r, n: byReason.get(r) ?? 0 })), k);
  const barriers = reasonCells.map((c) => ({ ...c, reason: c.key as BarrierReason })).sort(sortCells);

  const byDetail = count(barrierEv.filter((e) => e.detail), (e) => `${e.reason}|${e.detail}`);
  const detailEntries = [...byDetail.entries()].map(([key, n]) => ({ key, n }));
  const detailCells = partition(detailEntries, k).map((c) => {
    const [reason, detail] = c.key.split("|");
    return { ...c, reason: reason as BarrierReason, detail };
  }).sort(sortCells);

  // Document bottlenecks: missing vs invalid by document type
  const docEv = barrierEv.filter((e) => e.reason && DOC_REASONS.includes(e.reason) && e.detail);
  const docTypes = [...new Set(docEv.map((e) => e.detail as string))];
  const docTotals = partition(docTypes.map((d) => ({ key: d, n: docEv.filter((e) => e.detail === d).length })), k);
  const documents = docTotals.map((c) => {
    const miss = docEv.filter((e) => e.detail === c.key && e.reason === "document_missing").length;
    const inv = docEv.filter((e) => e.detail === c.key && e.reason === "document_invalid").length;
    return { ...c, docType: c.key, missing: cell("missing", miss, k), invalid: cell("invalid", inv, k) };
  }).sort(sortCells);

  // Trends (partition by time bucket for each series) - precompute event bucket once (O(N))
  const eventBuckets = events.map((e) => ({ e, b: startOfBucket(e.occurredAt, bucket) }));
  const buckets = [...new Set(eventBuckets.map((x) => x.b))].sort();
  const byBucket = new Map<string, AnalyticsEvent[]>();
  for (const x of eventBuckets) {
    const arr = byBucket.get(x.b);
    if (arr) arr.push(x.e);
    else byBucket.set(x.b, [x.e]);
  }
  const series = (pred: (e: AnalyticsEvent) => boolean, dedupe: boolean) =>
    partition(buckets.map((b) => {
      const inB = (byBucket.get(b) ?? []).filter(pred);
      return { key: b, n: dedupe ? new Set(inB.map((e) => e.journey)).size : inB.length };
    }), k);
  const disc = series((e) => e.kind === "stage" && e.stage === "discovery", true);
  const draft = series((e) => e.kind === "stage" && e.stage === "draft", true);
  const sub = series((e) => e.kind === "stage" && e.stage === "submitted", true);
  const bar = series((e) => e.kind === "barrier", false);
  const trends: TrendPoint[] = buckets.map((b, i) => ({ bucket: b, discovery: disc[i], draft: draft[i], submitted: sub[i], barriers: bar[i] }));

  // Cuts: people reached by scheme / stage / language / region (events partition)
  const cut = (keyOf: (e: AnalyticsEvent) => string | null, source: AnalyticsEvent[]) => {
    const m = count(source.filter((e) => keyOf(e) !== null), (e) => keyOf(e) as string);
    return partition([...m.entries()].map(([key, n]) => ({ key, n })), k).sort(sortCells);
  };
  const cuts = {
    scheme: cut((e) => e.schemeId, events),
    stage: cut((e) => e.stage, events),
    language: cut((e) => e.language, events),
    region: cut((e) => e.region, events),
  };

  // Language conversion: draft started -> review reached (shown only when both cells are published)
  const langs: Locale[] = ["en", "hi", "mr"];
  const languageConversion: LanguageConversion[] = langs.map((language) => {
    const started = new Set(stageEv.filter((e) => e.language === language && e.stage === "draft").map((e) => e.journey)).size;
    const completed = new Set(stageEv.filter((e) => e.language === language && e.stage === "review").map((e) => e.journey)).size;
    const s = cell("started", started, k), c = cell("completed", completed, k);
    return { language, started: s, completed: c, ratePct: !s.suppressed && !c.suppressed && started > 0 ? Math.round((completed / started) * 100) : null };
  });

  const report: AnalyticsReport = {
    meta: {
      dataset: opts.dataset, source: opts.dataset === "demo" ? "demo-synthetic" : "observed-device", k,
      from: times[0] ?? null, to: times[times.length - 1] ?? null,
      events: cell("events", events.length, k), people: cell("people", people, k), insufficient, filters: opts.filters ?? {},
    },
    funnel, barriers, barrierDetails: detailCells, documents, trends, cuts, languageConversion, insights: [],
  };
  report.insights = deriveInsights(report);
  if (insufficient) return scrub(report);
  return report;
}

function sortCells<T extends Cell>(a: T, b: T): number {
  // suppressed cells sort last, then by count desc, then key (stable & deterministic)
  if (a.suppressed !== b.suppressed) return a.suppressed ? 1 : -1;
  return (b.count ?? 0) - (a.count ?? 0) || a.key.localeCompare(b.key);
}

/** With too few events overall, publish nothing but the fact that there is too little data. */
function scrub(r: AnalyticsReport): AnalyticsReport {
  const hide = (c: Cell): Cell => (c.count === 0 ? c : { ...c, count: null, suppressed: true, display: `<${r.meta.k}` });
  return {
    ...r,
    funnel: r.funnel.map((s) => ({ ...s, ...hide(s), conversionPct: null })),
    barriers: r.barriers.map((c) => ({ ...c, ...hide(c) })),
    barrierDetails: r.barrierDetails.map((c) => ({ ...c, ...hide(c) })),
    documents: r.documents.map((c) => ({ ...c, ...hide(c), missing: hide(c.missing), invalid: hide(c.invalid) })),
    trends: r.trends.map((p) => ({ ...p, discovery: hide(p.discovery), draft: hide(p.draft), submitted: hide(p.submitted), barriers: hide(p.barriers) })),
    cuts: { scheme: r.cuts.scheme.map(hide), stage: r.cuts.stage.map(hide), language: r.cuts.language.map(hide), region: r.cuts.region.map(hide) },
    languageConversion: r.languageConversion.map((l) => ({ ...l, started: hide(l.started), completed: hide(l.completed), ratePct: null })),
    insights: [{ id: "insufficient", vars: { k: r.meta.k } }],
  };
}

/**
 * Deterministic, rule-based "AI-style" summary. Uses ONLY published (unsuppressed) cells. It describes observed
 * association, never causes, and makes no decision about any person.
 */
export function deriveInsights(r: AnalyticsReport): InsightRef[] {
  const out: InsightRef[] = [];
  // biggest relative drop between two published funnel steps
  let worst: { from: FunnelStep; to: FunnelStep; drop: number } | null = null;
  for (let i = 1; i < r.funnel.length; i++) {
    const a = r.funnel[i - 1], b = r.funnel[i];
    if (a.count === null || b.count === null || a.count === 0) continue;
    const drop = Math.round((1 - b.count / a.count) * 100);
    if (!worst || drop > worst.drop) worst = { from: a, to: b, drop };
  }
  if (worst) out.push({ id: "dropoff", vars: { from: worst.from.stage, to: worst.to.stage, drop: worst.drop, fromN: worst.from.count ?? 0, toN: worst.to.count ?? 0 } });

  const barrierTotal = r.barriers.reduce((s, c) => s + (c.count ?? 0), 0);
  const top = r.barriers.find((c) => c.count !== null && c.count > 0);
  if (top && barrierTotal > 0) out.push({ id: "topBarrier", vars: { reason: top.reason, n: top.count ?? 0, share: Math.round(((top.count ?? 0) / barrierTotal) * 100) } });

  const topDoc = r.documents.find((c) => c.count !== null && c.count > 0);
  if (topDoc) out.push({ id: "topDocument", vars: { docType: topDoc.docType, n: topDoc.count ?? 0 } });

  const rated = r.languageConversion.filter((l) => l.ratePct !== null);
  if (rated.length >= 2) {
    const sorted = [...rated].sort((a, b) => (b.ratePct as number) - (a.ratePct as number));
    const best = sorted[0], low = sorted[sorted.length - 1];
    if ((best.ratePct as number) - (low.ratePct as number) >= 8) {
      out.push({ id: "languageGap", vars: { low: low.language, lowRate: low.ratePct as number, best: best.language, bestRate: best.ratePct as number } });
    }
  }
  return out;
}

/* ----------------------------- datasets ----------------------------- */
let demoCache: AnalyticsEvent[] | null = null;
export const demoEvents = (): AnalyticsEvent[] => (demoCache ??= generateSyntheticEvents());

const STAGE_FROM_BARRIER: Record<BarrierStage, FunnelStage> = {
  onboarding: "discovery", matching: "matching", documents: "draft", draft: "draft", review: "review", submitted: "submitted", correction: "submitted", resolved: "resolved",
};
/** Observed barrier events -> analytics events (anonymous journey = event id: barrier counts only). */
export function observedFromBarriers(barriers: BarrierEvent[]): AnalyticsEvent[] {
  return barriers.filter((b) => b.source === "observed").map((b) => ({
    id: b.id, journey: `obs-${b.id}`, kind: "barrier" as const, stage: STAGE_FROM_BARRIER[b.stage] ?? "draft", schemeId: b.schemeId,
    language: b.language, region: b.region, occurredAt: b.occurredAt, source: "observed" as const, reason: b.reason, detail: b.detail,
  }));
}

export interface ObservedInputs {
  barriers: BarrierEvent[];
  /** one entry per person on this device: how far they got (indices into FUNNEL_STAGES), language, scheme of furthest application */
  people: { id: string; reached: FunnelStage; language: Locale; schemeId: string | null; at: string }[];
}
export function observedEvents(inp: ObservedInputs): AnalyticsEvent[] {
  const stageEvents: AnalyticsEvent[] = [];
  for (const p of inp.people) {
    const upto = FUNNEL_STAGES.indexOf(p.reached);
    for (let i = 0; i <= upto; i++) {
      stageEvents.push({
        id: `obs-${p.id}-${FUNNEL_STAGES[i]}`, journey: `obs-p-${p.id}`, kind: "stage", stage: FUNNEL_STAGES[i], schemeId: i === 0 ? null : p.schemeId,
        language: p.language, region: "Maharashtra", occurredAt: p.at, source: "observed",
      });
    }
  }
  return [...stageEvents, ...observedFromBarriers(inp.barriers)];
}

/** Async API used by the UI: fetches aggregated, k-suppressed server analytics when signed in as admin, with local fallback. */
export async function getAnalytics(opts: AnalyticsOptions, observed?: ObservedInputs): Promise<AnalyticsReport> {
  if (canCallApi()) {
    const qs = new URLSearchParams({
      dataset: opts.dataset,
      k: String(opts.k),
    });
    if (opts.rangeDays !== null) qs.set("rangeDays", String(opts.rangeDays));
    if (opts.filters?.schemeId) qs.set("schemeId", opts.filters.schemeId);
    if (opts.filters?.language) qs.set("language", opts.filters.language);
    const res = await apiJson<{ report: AnalyticsReport }>(`/api/analytics/report?${qs.toString()}`);
    if (res.ok && res.data?.report) return res.data.report;
  }
  await sleep(250);
  if (opts.dataset === "demo") return buildReport(demoEvents(), opts, DEMO_ANCHOR);
  return buildReport(observed ? observedEvents(observed) : [], opts, new Date().toISOString());
}

/* ----------------------------- export ----------------------------- */
const csvCell = (v: string | number): string => {
  let s = String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // spreadsheet formula injection guard
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
/** Aggregated + suppressed CSV (what you see is what you export). */
export function toCsv(r: AnalyticsReport, generatedAt: string = new Date().toISOString()): string {
  const rows: (string | number)[][] = [];
  rows.push(["Saarthi aggregated analytics export"]);
  rows.push(["source", r.meta.source === "demo-synthetic" ? "Demo dataset (synthetic, seeded)" : "Observed on this device"]);
  rows.push(["suppression", `counts below ${r.meta.k} are shown as <${r.meta.k}`]);
  rows.push(["time_range_from", r.meta.from ?? ""]); rows.push(["time_range_to", r.meta.to ?? ""]);
  rows.push(["events", r.meta.events.display]); rows.push(["generated_at", generatedAt]);
  rows.push(["note", "Observed correlation, not causal proof. No individual-level data."]);
  rows.push([]);
  rows.push(["section", "key", "count", "detail"]);
  r.funnel.forEach((s) => rows.push(["funnel", s.stage, s.display, s.conversionPct === null ? "" : `${s.conversionPct}% of previous`]));
  r.barriers.forEach((c) => rows.push(["barrier", c.reason, c.display, ""]));
  r.barrierDetails.forEach((c) => rows.push(["barrier_detail", `${c.reason}/${c.detail}`, c.display, ""]));
  r.documents.forEach((c) => rows.push(["document_bottleneck", c.docType, c.display, `missing ${c.missing.display}; invalid ${c.invalid.display}`]));
  r.trends.forEach((p) => rows.push(["trend", p.bucket, `discovery ${p.discovery.display}; draft ${p.draft.display}; submitted ${p.submitted.display}`, `barriers ${p.barriers.display}`]));
  (Object.keys(r.cuts) as (keyof AnalyticsReport["cuts"])[]).forEach((d) => r.cuts[d].forEach((c) => rows.push([`cut_${d}`, c.key, c.display, ""])));
  return rows.map((row) => row.map(csvCell).join(",")).join("\n");
}
