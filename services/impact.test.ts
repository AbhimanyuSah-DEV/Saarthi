import { describe, expect, it } from "vitest";
import { computeImpact, onboardingMinutes, pct, summariseRatings } from "./impact";
import type { Application, BarrierEvent, SessionUser, SubjectProfile } from "@/lib/types";

const app = (over: Partial<Application> & { ownerId: string }): Application => ({
  id: "A", subjectId: "s", schemeId: "x", schemeVersion: 1, mode: "manual", status: "draft", versions: [], currentVersionId: "v",
  draftRevision: 1, consents: [], submissions: [], statusEvents: [], notices: [], benefitRecords: [], parentApplicationId: null,
  isDemo: true, createdAt: "", updatedAt: "", ...over,
});
const barrier = (reason: BarrierEvent["reason"], source: BarrierEvent["source"]): BarrierEvent => ({
  id: "b", schemeId: null, stage: "draft", reason, language: "en", region: "Maharashtra", source, occurredAt: "",
});

describe("computeImpact", () => {
  it("splits demo vs observed and counts completion with denominators", () => {
    const r = computeImpact([
      app({ ownerId: "demo-ramesh", status: "ready_for_review" }), app({ ownerId: "demo-ramesh" }),
      app({ ownerId: "usr_1", status: "submitted" }),
    ], []);
    expect(r.demo).toMatchObject({ started: 2, completed: 1 });
    expect(r.observed).toMatchObject({ started: 1, completed: 1 });
  });
  it("counts corrections requested and resolved (revised version)", () => {
    const base = { ownerId: "usr_1" };
    const v = (reason: "initial" | "correction") => ({ id: "v" + reason, version: 1, form: {}, docRefs: {}, fieldProvenance: {}, createdAt: "", reason, supersedes: null, locked: false, snapshotHash: null });
    const r = computeImpact([
      app({ ...base, versions: [v("initial")], statusEvents: [{ id: "e", applicationId: "A", rawStatus: "", normalizedStatus: "correction_requested", source: "demo", observedAt: "" }] }),
      app({ ...base, versions: [v("initial"), v("correction")] }),
    ], []);
    expect(r.observed.correctionsRequested).toBe(2);
    expect(r.observed.correctionsResolved).toBe(1);
  });
  it("only counts error-type barriers, split by source", () => {
    const r = computeImpact([], [barrier("validation_failure", "demo"), barrier("document_invalid", "observed"), barrier("assistance_requested", "observed")]);
    expect(r.demo.errorsFlagged).toBe(1);
    expect(r.observed.errorsFlagged).toBe(1);
  });
});

describe("pct / onboarding / ratings", () => {
  it("never reports 0% for an empty denominator", () => { expect(pct(0, 0)).toBeNull(); expect(pct(1, 4)).toBe(25); });
  it("onboarding time is null for demo accounts and computed for real ones", () => {
    const user: SessionUser = { id: "u", name: "A", role: "citizen", isDemo: false, createdAt: "2026-12-15T10:00:00.000Z" };
    const prof = { onboarding: { completedAt: "2026-12-15T10:06:00.000Z", currentQuestionId: null, mode: "manual" } } as SubjectProfile;
    expect(onboardingMinutes(user, prof)).toBe(6);
    expect(onboardingMinutes({ ...user, isDemo: true }, prof)).toBeNull();
    expect(onboardingMinutes(user, undefined)).toBeNull();
  });
  it("summarises ratings", () => {
    expect(summariseRatings([])).toEqual({ n: 0, avg: null });
    expect(summariseRatings([{ rating: 4, at: "" }, { rating: 5, at: "" }])).toEqual({ n: 2, avg: 4.5 });
  });
});
