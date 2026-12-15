import { describe, expect, it } from "vitest";
import { evaluateScheme, evaluateCondition } from "./engine";
import type { Condition, Group, ProfileAnswers, Scheme } from "../types";
import { mkAnswer } from "../profile-fields";

const NOW = new Date("2026-12-15T00:00:00Z");
const cond = (id: string, field: string, op: Condition["op"], value: Condition["value"], mandatory = true): Condition => ({
  kind: "condition", id, field, op, value, mandatory, ruleText: { en: id },
});
const scheme = (rules: Group): Scheme => ({
  id: "t", title: { en: "t" }, department: { en: "d" }, jurisdiction: "central", category: "pension",
  summary: { en: "" }, benefit: { type: "cash", amount: 1, description: { en: "" }, comparable: true, certain: true },
  rules, documents: [], howToApply: [], deadline: "rolling", processingDays: null,
  officialApplyUrl: "https://example.org", sourceUrl: "https://example.org", sourceDate: null, checkedAt: "2026-12-15",
  version: 1, reviewer: "t", publication: "unverified", verified: false, verificationNote: "", capability: "sandbox",
  templateId: "generic", image: "", tags: [],
});
const P = (o: Record<string, Parameters<typeof mkAnswer>[0]>): ProfileAnswers =>
  Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mkAnswer(v)]));

describe("age boundaries", () => {
  const c = cond("age60", "age", "gte", 60);
  it("59 -> UNMET, 60 -> MET (DOB exact)", () => {
    expect(evaluateCondition(c, P({ dob: "1967-12-16" }), NOW).result).toBe("UNMET"); // 59 on 15 Dec 2026
    expect(evaluateCondition(c, P({ dob: "1966-12-15" }), NOW).result).toBe("MET"); // turns 60 today
  });
  it("no DOB -> UNKNOWN, never UNMET", () => {
    expect(evaluateCondition(c, {}, NOW).result).toBe("UNKNOWN");
  });
});

describe("income limits", () => {
  const c = cond("inc", "householdIncome", "lte", 250000);
  it("exact boundary +/- 1", () => {
    expect(evaluateCondition(c, P({ householdIncome: 250000 }), NOW).result).toBe("MET");
    expect(evaluateCondition(c, P({ householdIncome: 250001 }), NOW).result).toBe("UNMET");
    expect(evaluateCondition(c, P({ householdIncome: 249999 }), NOW).result).toBe("MET");
  });
  it("range straddling the threshold -> UNKNOWN (exact value needed)", () => {
    expect(evaluateCondition(c, P({ householdIncomeRange: "r120_300" }), NOW).result).toBe("UNKNOWN");
  });
  it("range fully inside / outside -> decisive", () => {
    expect(evaluateCondition(c, P({ householdIncomeRange: "lt120" }), NOW).result).toBe("MET");
    expect(evaluateCondition(c, P({ householdIncomeRange: "gt600" }), NOW).result).toBe("UNMET");
  });
  it("skipped income -> UNKNOWN", () => {
    const a: ProfileAnswers = { householdIncome: { value: null, status: "skipped", provenance: "self-reported", updatedAt: "" } };
    expect(evaluateCondition(c, a, NOW).result).toBe("UNKNOWN");
  });
});

describe("AND / OR groups and overall", () => {
  const and: Group = { kind: "group", type: "AND", items: [cond("a", "state", "eq", "Maharashtra"), cond("b", "age", "gte", 60)] };
  it("AND: any UNMET -> does not match even if another is UNKNOWN", () => {
    const r = evaluateScheme(scheme(and), P({ state: "Gujarat" }), NOW);
    expect(r.overall).toBe("DOES_NOT_MATCH");
    expect(r.unmetMandatory.map((e) => e.conditionId)).toEqual(["a"]);
  });
  it("AND: all MET -> appears to match", () => {
    expect(evaluateScheme(scheme(and), P({ state: "Maharashtra", age: 70 }), NOW).overall).toBe("APPEARS_TO_MATCH");
  });
  it("AND: unknown without unmet -> needs info (provisional)", () => {
    const r = evaluateScheme(scheme(and), P({ state: "Maharashtra" }), NOW);
    expect(r.overall).toBe("NEEDS_INFO");
    expect(r.provisional).toBe(true);
    expect(r.unknownMandatory).toHaveLength(1);
  });
  const or: Group = { kind: "group", type: "OR", items: [cond("sc", "category", "eq", "sc"), cond("st", "category", "eq", "st")] };
  it("OR: one MET is enough; unknown otherwise; all unmet -> no match", () => {
    expect(evaluateScheme(scheme(or), P({ category: "st" }), NOW).overall).toBe("APPEARS_TO_MATCH");
    expect(evaluateScheme(scheme(or), {}, NOW).overall).toBe("NEEDS_INFO");
    expect(evaluateScheme(scheme(or), P({ category: "general" }), NOW).overall).toBe("DOES_NOT_MATCH");
  });
});

describe("sensitive / skipped fields never cause false eligibility", () => {
  it("skipped disability does not flip a disability scheme to a match or a rejection", () => {
    const g: Group = { kind: "group", type: "AND", items: [cond("d", "hasDisability", "eq", true)] };
    const a: ProfileAnswers = { hasDisability: { value: null, status: "skipped", provenance: "self-reported", updatedAt: "" } };
    expect(evaluateScheme(scheme(g), a, NOW).overall).toBe("NEEDS_INFO");
  });
});

describe("advisory (non-mandatory) conditions", () => {
  it("are listed as evidence but ignored for the overall result", () => {
    const g: Group = { kind: "group", type: "AND", items: [cond("m", "state", "eq", "Maharashtra"), cond("adv", "age", "gte", 99, false)] };
    const r = evaluateScheme(scheme(g), P({ state: "Maharashtra", age: 30 }), NOW);
    expect(r.overall).toBe("APPEARS_TO_MATCH");
    expect(r.evidence.find((e) => e.conditionId === "adv")?.result).toBe("UNMET");
  });
});

describe("array answers and set operators", () => {
  it("notIn on existing benefits", () => {
    const c = cond("x", "existingBenefits", "notIn", ["pmkisan"]);
    expect(evaluateCondition(c, P({ existingBenefits: ["pmkisan", "other"] }), NOW).result).toBe("UNMET");
    expect(evaluateCondition(c, P({ existingBenefits: ["other"] }), NOW).result).toBe("MET");
  });
  it("evidence carries source and date", () => {
    const r = evaluateScheme(scheme({ kind: "group", type: "AND", items: [cond("a", "state", "eq", "Maharashtra")] }), P({ state: "Maharashtra" }), NOW);
    expect(r.evidence[0].sourceUrl).toMatch(/^https:/);
    expect(r.evidence[0].checkedAt).toBe("2026-12-15");
  });
});
