import { describe, expect, it } from "vitest";
import { calculateBenefits, classifyBenefit, exclusiveGroups, paymentsIn } from "./benefits";
import type { Benefit, EligibilityResult, Scheme } from "./types";

const mk = (id: string, benefit: Partial<Benefit> = {}, over: Partial<Scheme> = {}): Scheme => ({
  id, title: { en: id }, department: { en: "d" }, jurisdiction: "central", category: "pension",
  summary: { en: "" },
  benefit: { type: "cash", amount: 100, frequency: "monthly", description: { en: "" }, comparable: true, certain: true, ...benefit },
  rules: { kind: "group", type: "AND", items: [] }, documents: [], howToApply: [], deadline: "rolling", processingDays: null,
  officialApplyUrl: "https://example.org", sourceUrl: "https://example.org", sourceDate: null, checkedAt: "2026-12-15",
  version: 1, reviewer: "t", publication: "unverified", verified: false, verificationNote: "", capability: "sandbox",
  templateId: "generic", image: "", tags: [], ...over,
});
const res = (id: string, overall: EligibilityResult["overall"] = "APPEARS_TO_MATCH"): EligibilityResult => ({
  schemeId: id, overall, evidence: [], unmetMandatory: [], unknownMandatory: [], evaluatedAt: "", provisional: false,
});
const R = (...a: [string, EligibilityResult["overall"]?][]) => Object.fromEntries(a.map(([id, o]) => [id, res(id, o)]));

describe("classifyBenefit", () => {
  it("separates coverage, one-time, uncertain and summable", () => {
    expect(classifyBenefit(mk("a", {}).benefit)).toBe("summable");
    expect(classifyBenefit(mk("a", { certain: false }).benefit)).toBe("uncertain");
    expect(classifyBenefit(mk("a", { amount: null }).benefit)).toBe("uncertain");
    expect(classifyBenefit(mk("a", { type: "insurance", frequency: "yearly" }).benefit)).toBe("coverage");
    expect(classifyBenefit(mk("a", { type: "one-time", frequency: "one-time" }).benefit)).toBe("oneTime");
    expect(classifyBenefit(mk("a", { comparable: false }).benefit)).toBe("coverage");
  });
});

describe("calculateBenefits", () => {
  it("sums only certain comparable recurring cash over the period", () => {
    const s = [mk("m", { amount: 500, frequency: "monthly" }), mk("y", { amount: 6000, frequency: "yearly" }), mk("q", { amount: 1000, frequency: "quarterly" })];
    const r = calculateBenefits(s, R(["m"], ["y"], ["q"]), { months: 12 });
    expect(r.recurringTotal).toBe(500 * 12 + 6000 + 1000 * 4);
    expect(calculateBenefits(s, R(["m"], ["y"], ["q"]), { months: 60 }).recurringTotal).toBe(500 * 60 + 6000 * 5 + 1000 * 20);
  });
  it("never sums uncertain, coverage or one-time amounts into the recurring total", () => {
    const s = [
      mk("u", { certain: false, amount: 9999 }), mk("h", { type: "insurance", amount: 500000, frequency: "yearly" }),
      mk("g", { type: "one-time", frequency: "one-time", amount: 120000 }), mk("c", { amount: 200 }),
    ];
    const r = calculateBenefits(s, R(["u"], ["h"], ["g"], ["c"]));
    expect(r.recurringTotal).toBe(2400);
    expect(r.uncertain.map((l) => l.schemeId)).toEqual(["u"]);
    expect(r.coverage.map((l) => l.schemeId)).toEqual(["h"]);
    expect(r.oneTime.map((l) => l.schemeId)).toEqual(["g"]);
    expect(r.oneTimeTotal).toBe(120000);
  });
  it("only counts schemes that appear to match", () => {
    const s = [mk("a"), mk("b"), mk("c")];
    const r = calculateBenefits(s, R(["a"], ["b", "NEEDS_INFO"], ["c", "DOES_NOT_MATCH"]));
    expect(r.recurringTotal).toBe(1200);
    expect(r.notCounted).toEqual(["b"]);
  });
  it("counts one of each exclusive group: default highest, user can switch, excluded listed", () => {
    const s = [mk("p1", { amount: 200, exclusiveWith: ["p2"] }), mk("p2", { amount: 1500, exclusiveWith: ["p1"] }), mk("k", { amount: 100 })];
    const r = calculateBenefits(s, R(["p1"], ["p2"], ["k"]));
    expect(r.groups).toHaveLength(1);
    expect(r.groups[0].chosen).toBe("p2");
    expect(r.recurringTotal).toBe((1500 + 100) * 12);
    expect(r.excluded).toEqual([{ schemeId: "p1", keptSchemeId: "p2", groupKey: "p1+p2" }]);
    const r2 = calculateBenefits(s, R(["p1"], ["p2"], ["k"]), { choices: { "p1+p2": "p1" } });
    expect(r2.recurringTotal).toBe((200 + 100) * 12);
    expect(r2.excluded[0].schemeId).toBe("p2");
  });
  it("ignores exclusivity with schemes that do not match", () => {
    const s = [mk("p1", { exclusiveWith: ["p2"] }), mk("p2", { amount: 1500 })];
    const r = calculateBenefits(s, R(["p1"], ["p2", "DOES_NOT_MATCH"]));
    expect(r.groups).toHaveLength(0);
    expect(r.recurringTotal).toBe(1200);
  });
  it("returns zero (not a guess) when nothing is certain", () => {
    const r = calculateBenefits([mk("u", { certain: false })], R(["u"]));
    expect(r.recurringTotal).toBe(0);
    expect(r.summable).toHaveLength(0);
  });
  it("excludes expired schemes", () => {
    const r = calculateBenefits([mk("e", {}, { deadline: "2020-01-01" })], R(["e"]));
    expect(r.consideredIds).toEqual([]);
  });
});

describe("helpers", () => {
  it("paymentsIn", () => {
    expect(paymentsIn("monthly", 24)).toBe(24);
    expect(paymentsIn("quarterly", 12)).toBe(4);
    expect(paymentsIn("yearly", 60)).toBe(5);
    expect(paymentsIn("one-time", 12)).toBe(0);
  });
  it("exclusiveGroups links transitively", () => {
    const s = [mk("a", { exclusiveWith: ["b"] }), mk("b", { exclusiveWith: ["c"] }), mk("c"), mk("d")];
    expect(exclusiveGroups(s)).toEqual([["a", "b", "c"]]);
  });
});
