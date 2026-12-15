import { describe, expect, it } from "vitest";
import {
  buildReport, cell, clampK, DEFAULT_K, deriveInsights, observedEvents, partition, toCsv, FUNNEL_STAGES,
  type AnalyticsEvent, type AnalyticsReport,
} from "./analytics";
import { DEMO_ANCHOR, generateSyntheticEvents } from "@/data/synthetic-analytics";

const demo = generateSyntheticEvents();

let seq = 0;
const ev = (over: Partial<AnalyticsEvent>): AnalyticsEvent => ({
  id: `t${++seq}`, journey: "j", kind: "stage", stage: "discovery", schemeId: null, language: "en", region: "Pune",
  occurredAt: "2026-12-01T00:00:00.000Z", source: "demo", ...over,
});

/** Collect every number published anywhere in a report (to prove suppressed raw values never leak). */
const allCells = (r: AnalyticsReport) => [
  r.meta.events, r.meta.people, ...r.funnel, ...r.barriers, ...r.barrierDetails, ...r.documents, ...r.documents.flatMap((d) => [d.missing, d.invalid]),
  ...r.trends.flatMap((p) => [p.discovery, p.draft, p.submitted, p.barriers]), ...r.cuts.scheme, ...r.cuts.stage, ...r.cuts.language, ...r.cuts.region,
  ...r.languageConversion.flatMap((l) => [l.started, l.completed]),
];

describe("small-cell suppression", () => {
  it("hides counts 1..k-1 and shows others", () => {
    expect(cell("a", 4, 5)).toMatchObject({ count: null, suppressed: true, display: "<5" });
    expect(cell("a", 5, 5)).toMatchObject({ count: 5, suppressed: false, display: "5" });
    expect(cell("a", 1, 5).count).toBeNull();
    expect(cell("a", 0, 5)).toMatchObject({ count: 0, suppressed: false });
  });
  it("k is configurable but clamped: it cannot be switched off", () => {
    expect(clampK(undefined)).toBe(DEFAULT_K);
    expect(clampK(1)).toBe(2);
    expect(clampK(0)).toBe(2);
    expect(clampK(-3)).toBe(2);
    expect(clampK(10)).toBe(10);
    expect(clampK(10_000)).toBe(50);
    expect(cell("a", 1, 0).suppressed).toBe(true);
  });
  it("complementary suppression: a lone hidden cell cannot be recovered from the total", () => {
    const cells = partition([{ key: "a", n: 30 }, { key: "b", n: 12 }, { key: "c", n: 3 }], 5);
    expect(cells.filter((c) => c.suppressed).length).toBe(2);
    expect(cells.find((c) => c.key === "c")?.suppressed).toBe(true);
    expect(cells.find((c) => c.key === "b")?.suppressed).toBe(true); // the smallest other non-zero cell
    expect(cells.find((c) => c.key === "a")?.count).toBe(30);
  });
  it("two or more hidden cells need no extra suppression; nothing hidden stays untouched", () => {
    const two = partition([{ key: "a", n: 30 }, { key: "b", n: 2 }, { key: "c", n: 3 }], 5);
    expect(two.filter((c) => c.suppressed).length).toBe(2);
    const none = partition([{ key: "a", n: 30 }, { key: "b", n: 9 }], 5);
    expect(none.every((c) => !c.suppressed)).toBe(true);
  });
});

describe("report: suppression is applied in the service", () => {
  it("never exposes a raw value below k in any cell (k = 5, 10, 25)", () => {
    for (const k of [5, 10, 25]) {
      for (const stageFilter of [undefined, "draft" as const]) {
        const r = buildReport(demo, { dataset: "demo", k, filters: { stage: stageFilter } }, DEMO_ANCHOR);
        for (const c of allCells(r)) {
          if (c.suppressed) { expect(c.count).toBeNull(); expect(c.display).toBe(`<${k}`); }
          else expect(c.count === null || c.count === 0 || c.count >= k).toBe(true);
        }
      }
    }
  }, 30_000);
  it("the serialised report contains no journey ids and no raw event rows", () => {
    const json = JSON.stringify(buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR));
    expect(json).not.toContain("demo-j-");
    expect(json).not.toContain("demo-ev-");
  });
  it("a heavily filtered cut shows suppressed cells, not small numbers", () => {
    const r = buildReport(demo, { dataset: "demo", filters: { schemeId: "igndps", language: "mr" } }, DEMO_ANCHOR);
    expect(r.meta.insufficient || allCells(r).every((c) => c.count === null || c.count === 0 || c.count >= 5)).toBe(true);
  });
  it("too few events overall: everything is hidden and the insight says why", () => {
    const few = [ev({ journey: "a" }), ev({ journey: "b" }), ev({ journey: "c", stage: "matching" })];
    const r = buildReport(few, { dataset: "demo" }, DEMO_ANCHOR);
    expect(r.meta.insufficient).toBe(true);
    expect(r.insights).toEqual([{ id: "insufficient", vars: { k: 5 } }]);
    expect(allCells(r).every((c) => c.count === null || c.count === 0)).toBe(true);
    expect(r.funnel.every((s) => s.conversionPct === null)).toBe(true);
  });
  it("observed and demo events are never combined", () => {
    const mixed = [...demo, ...Array.from({ length: 40 }, (_, i) => ev({ journey: `o${i}`, source: "observed" }))];
    const d = buildReport(mixed, { dataset: "demo" }, DEMO_ANCHOR);
    const o = buildReport(mixed, { dataset: "observed" }, DEMO_ANCHOR);
    const plain = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    expect(d.meta.events.count).toBe(plain.meta.events.count);
    expect(o.meta.events.count).toBe(40);
    expect(o.meta.source).toBe("observed-device");
  });
  it("observed device data with one person is fully suppressed", () => {
    const events = observedEvents({ barriers: [], people: [{ id: "p1", reached: "draft", language: "en", schemeId: "pm-kisan", at: "2026-12-10T00:00:00.000Z" }] });
    const r = buildReport(events, { dataset: "observed" }, "2026-12-15T00:00:00.000Z");
    expect(allCells(r).every((c) => c.count === null || c.count === 0)).toBe(true);
  });
});

describe("synthetic demo dataset", () => {
  it("is deterministic and ~600 events, all flagged demo", () => {
    const again = generateSyntheticEvents();
    expect(again).toEqual(demo);
    expect(demo.length).toBeGreaterThan(520);
    expect(demo.length).toBeLessThan(720);
    expect(demo.every((e) => e.source === "demo")).toBe(true);
    expect(demo.some((e) => e.kind === "barrier")).toBe(true);
  });
  it("funnel is monotonic and covers all six stages", () => {
    const r = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    expect(r.funnel.map((s) => s.stage)).toEqual(FUNNEL_STAGES);
    const counts = r.funnel.map((s) => s.count);
    for (let i = 1; i < counts.length; i++) if (counts[i] !== null && counts[i - 1] !== null) expect(counts[i] as number).toBeLessThanOrEqual(counts[i - 1] as number);
    expect(r.funnel[0].count).toBeGreaterThan(100);
  });
  it("carries source and time range, and a bounded range filter works", () => {
    const all = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    const last30 = buildReport(demo, { dataset: "demo", rangeDays: 30 }, DEMO_ANCHOR);
    expect(all.meta.source).toBe("demo-synthetic");
    expect(all.meta.from && all.meta.to).toBeTruthy();
    expect((last30.meta.events.count ?? 0)).toBeLessThan(all.meta.events.count ?? 0);
  });
  it("produces deterministic insights from published cells only", () => {
    const a = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    const b = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    expect(a.insights).toEqual(b.insights);
    expect(a.insights.map((i) => i.id)).toEqual(expect.arrayContaining(["dropoff", "topBarrier"]));
    expect(deriveInsights(a)).toEqual(a.insights);
  });
});

describe("CSV export", () => {
  it("exports the suppressed aggregate, never raw small counts", () => {
    const r = buildReport(demo, { dataset: "demo", k: 20 }, DEMO_ANCHOR);
    const csv = toCsv(r, "2026-12-15T00:00:00.000Z");
    expect(csv).toContain("Demo dataset (synthetic, seeded)");
    expect(csv).toContain("<20");
    expect(csv).toContain("not causal proof");
    expect(csv).not.toContain("demo-j-");
  });
  it("guards against spreadsheet formula injection", () => {
    const r = buildReport(demo, { dataset: "demo" }, DEMO_ANCHOR);
    r.barriers[0] = { ...r.barriers[0], reason: "=cmd()" as never, key: "=cmd()" };
    expect(toCsv(r)).toContain("'=cmd()");
  });
});
