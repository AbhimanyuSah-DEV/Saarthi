import { describe, expect, it } from "vitest";
import { donutBuckets, observedKpis, observedPeople, pct } from "./admin-stats";
import type { Application, ApplicationStatus, SubjectProfile } from "@/lib/types";

const app = (id: string, status: ApplicationStatus, confirmed = false): Application => ({
  id, ownerId: "u1", subjectId: "u1", schemeId: "ignoaps", schemeVersion: 1, mode: "manual", status, versions: [], currentVersionId: "", draftRevision: 1,
  consents: [], submissions: confirmed ? [{ id: "s", applicationId: id, versionId: "", mode: "sandbox", idempotencyKey: "k", externalRef: "DEMO-1", status: "confirmed", receiptId: null, createdAt: "2026-12-01" }] : [],
  statusEvents: [], notices: [], benefitRecords: [], parentApplicationId: null, isDemo: true, createdAt: "2026-12-01", updatedAt: "2026-12-02",
});
const self = (id: string, completed: boolean): SubjectProfile => ({
  id, ownerId: id, relationship: "self", displayName: "X", answers: {}, onboarding: { currentQuestionId: null, completedAt: completed ? "2026-12-01" : null, mode: "manual" },
  consentToProcess: true, consentAt: null, updatedAt: "2026-12-02",
});

describe("observed KPIs", () => {
  it("completion rate = completed drafts / started drafts", () => {
    const apps = [app("a", "draft"), app("b", "ready_for_review"), app("c", "submitted", true), app("d", "withdrawn"), app("e", "correction_requested")];
    const k = observedKpis({ u1: self("u1", true), fam: { ...self("fam", false), relationship: "child" } }, apps);
    expect(k.registered).toBe(1);
    expect(k.started).toBe(5);
    expect(k.completed).toBe(3);
    expect(k.completionPct).toBe(60);
    expect(k.drafts).toBe(2);
    expect(k.confirmed).toBe(1);
    expect(k.openCorrections).toBe(1);
  });
  it("completion rate is null (not 0) with nothing started", () => {
    expect(observedKpis({}, []).completionPct).toBeNull();
    expect(pct(1, 0)).toBeNull();
  });
});

describe("donut + funnel inputs", () => {
  it("buckets statuses", () => {
    const b = donutBuckets([{ status: "draft" }, { status: "verification" }, { status: "approved" }, { status: "withdrawn" }, { status: "correction_requested" }]);
    expect(b).toEqual({ incomplete: 1, verification: 1, correction: 1, approved: 1, rejected: 0 });
  });
  it("derives how far each person on the device got", () => {
    const people = observedPeople({ u1: self("u1", true) }, [app("a", "approved", true)], "en");
    expect(people[0].reached).toBe("resolved");
    expect(observedPeople({ u1: self("u1", false) }, [], "en")[0].reached).toBe("discovery");
    expect(observedPeople({ u1: self("u1", true) }, [], "en")[0].reached).toBe("matching");
  });
});
