import { describe, expect, it } from "vitest";
import { buildRoadmap, dateReachingAge, topoOrder } from "./roadmap";
import { evaluateScheme } from "./eligibility/engine";
import { mkAnswer } from "./profile-fields";
import { getScheme } from "../data/schemes.seed";
import type { ProfileAnswers, Scheme, VaultDocument } from "./types";

const NOW = new Date("2026-12-15T00:00:00Z");
const P = (o: Record<string, Parameters<typeof mkAnswer>[0]>): ProfileAnswers => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mkAnswer(v)]));
const plan = (s: Scheme, a: ProfileAnswers, vault: VaultDocument[] = []) => buildRoadmap(s, evaluateScheme(s, a, NOW), a, vault, NOW);

describe("dateReachingAge", () => {
  it("adds years to the DOB", () => {
    expect(dateReachingAge("1970-03-10", 60)).toBe("2030-03-10");
    expect(dateReachingAge("garbage", 60)).toBeNull();
  });
  it("rolls Feb 29 to 1 March in non-leap years", () => {
    expect(dateReachingAge("2000-02-29", 61)).toBe("2061-03-01");
    expect(dateReachingAge("2000-02-29", 60)).toBe("2060-02-29");
  });
});

describe("buildRoadmap", () => {
  const ignoaps = getScheme("ignoaps") as Scheme; // age >= 60, BPL

  it("age-based UNMET with exact DOB gives the date the person reaches the age", () => {
    const r = plan(ignoaps, P({ dob: "1970-03-10", isBpl: true }));
    const wait = r.steps.find((s) => s.kind === "wait");
    expect(wait?.date).toBe("2030-03-10");
    expect(r.achievable).toBe(true);
    expect(r.steps[r.steps.length - 1].kind).toBe("apply");
  });
  it("age-only answer gives years away, no invented date", () => {
    const r = plan(ignoaps, P({ age: 55, isBpl: true }));
    const wait = r.steps.find((s) => s.kind === "wait");
    expect(wait?.date).toBeNull();
    expect(wait?.yearsAway).toBe(5);
  });
  it("UNKNOWN criteria become answer steps (never treated as No); age is asked via DOB", () => {
    const r = plan(ignoaps, {});
    const answers = r.steps.filter((s) => s.kind === "answer");
    expect(answers.map((s) => s.field).sort()).toEqual(["dob", "isBpl"]);
    expect(r.steps.some((s) => s.kind === "unmet")).toBe(false);
  });
  it("over the age limit is a permanent blocker with no wait step and no apply step", () => {
    const widow = getScheme("ignwps") as Scheme; // age 40-79
    const r = plan(widow, P({ dob: "1930-01-01", gender: "female", maritalStatus: "widowed", isBpl: true }));
    expect(r.steps.find((s) => s.kind === "unmet")?.permanent).toBe(true);
    expect(r.steps.some((s) => s.kind === "wait")).toBe(false);
    expect(r.achievable).toBe(false);
    expect(r.steps.some((s) => s.kind === "apply")).toBe(false);
    expect(r.blockers).toBe(1);
  });
  it("missing required documents become steps; optional ones do not; identity precedes certificates", () => {
    const s = getScheme("shravan-bal") as Scheme;
    const r = plan(s, P({ dob: "1950-01-01", state: "Maharashtra", householdIncome: 10000 }));
    const docs = r.steps.filter((x) => x.kind === "document").map((x) => x.docType);
    expect(docs).toContain("income_certificate");
    expect(docs).not.toContain("photo");
    expect(docs.indexOf("aadhaar")).toBeLessThan(docs.indexOf("income_certificate"));
    const ids = r.steps.map((x) => x.id);
    expect(ids.indexOf("doc:aadhaar")).toBeLessThan(ids.indexOf("doc:income_certificate"));
    expect(r.steps[r.steps.length - 1].kind).toBe("apply");
  });
  it("matching profile with no missing docs is ready to apply", () => {
    const s = getScheme("apy") as Scheme;
    const vault = ["aadhaar", "bank_passbook"].map((t, i) => ({
      id: `d${i}`, ownerId: "u", type: t, status: "reviewed", expiresAt: null, currentVersionId: "v", versions: [], source: "demo", createdAt: "",
    })) as unknown as VaultDocument[];
    const r = plan(s, P({ dob: "1995-01-01", hasBankAccount: true, paysIncomeTax: false }), vault);
    expect(r.readyToApply).toBe(true);
    expect(r.steps.map((x) => x.kind)).toEqual(["apply"]);
  });
});

describe("topoOrder", () => {
  it("never emits a step before its dependency", () => {
    const out = topoOrder([
      { id: "b", kind: "document", dependsOn: ["a"] }, { id: "a", kind: "document", dependsOn: [] },
    ]);
    expect(out.map((s) => s.id)).toEqual(["a", "b"]);
  });
});
