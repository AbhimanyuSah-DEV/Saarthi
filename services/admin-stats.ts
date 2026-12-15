import type { Application, ApplicationStatus, Locale, SubjectProfile } from "@/lib/types";
import type { AnalyticsReport, FunnelStage, ObservedInputs } from "./analytics";

/**
 * Dashboard statistics for the two datasets (never mixed). Pure functions, unit-tested.
 * Definitions (same for both datasets):
 *  - drafts: applications still being prepared (draft / ready for review / consent recorded)
 *  - confirmed submissions: applications with at least one CONFIRMED submission (sandbox included, labelled demo)
 *  - completion rate = completed drafts / started drafts; "started" = every application ever started,
 *    "completed" = reached review or beyond (i.e. not still a plain draft and not withdrawn)
 *  - open corrections: applications currently in "correction requested"
 */
export interface Kpis {
  registered: number;
  drafts: number;
  confirmed: number;
  started: number;
  completed: number;
  completionPct: number | null;
  openCorrections: number;
}

const DRAFT_STATUSES: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded"];
const RESOLVED: ApplicationStatus[] = ["approved", "rejected", "benefit_received", "closed", "disbursement_pending"];
const SUBMITTED_PLUS: ApplicationStatus[] = ["submitted", "verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending", "benefit_received", "closed", "handoff_pending", "submission_pending"];

export const pct = (a: number, b: number): number | null => (b > 0 ? Math.round((a / b) * 100) : null);

export function observedKpis(subjects: Record<string, SubjectProfile>, apps: Application[]): Kpis {
  const registered = Object.values(subjects).filter((s) => s.relationship === "self").length;
  const started = apps.length;
  const completed = apps.filter((a) => a.status !== "draft" && a.status !== "withdrawn").length;
  return {
    registered, started, completed, completionPct: pct(completed, started),
    drafts: apps.filter((a) => DRAFT_STATUSES.includes(a.status)).length,
    confirmed: apps.filter((a) => a.submissions.some((s) => s.status === "confirmed")).length,
    openCorrections: apps.filter((a) => a.status === "correction_requested").length,
  };
}

/** Demo KPIs come from the synthetic funnel (people reaching each stage) + the demo queue for open corrections. */
export function demoKpis(report: AnalyticsReport, demoOpenCorrections: number): Kpis {
  const at = (s: FunnelStage) => report.funnel.find((f) => f.stage === s)?.count ?? 0;
  const started = at("draft");
  const completed = at("review");
  return {
    registered: at("discovery"), started, completed, completionPct: pct(completed, started),
    drafts: Math.max(0, started - at("submitted")), confirmed: at("submitted"), openCorrections: demoOpenCorrections,
  };
}

export function statusDistribution(items: { status: ApplicationStatus }[]): Partial<Record<ApplicationStatus, number>> {
  const out: Partial<Record<ApplicationStatus, number>> = {};
  for (const it of items) out[it.status] = (out[it.status] ?? 0) + 1;
  return out;
}

/** Group statuses into the five donut slices. */
export type DonutKey = "incomplete" | "verification" | "correction" | "approved" | "rejected";
export const DONUT_KEYS: DonutKey[] = ["approved", "verification", "correction", "incomplete", "rejected"];
export function donutBuckets(items: { status: ApplicationStatus }[]): Record<DonutKey, number> {
  const out: Record<DonutKey, number> = { incomplete: 0, verification: 0, correction: 0, approved: 0, rejected: 0 };
  for (const { status } of items) {
    if (status === "approved" || status === "benefit_received" || status === "disbursement_pending" || status === "closed") out.approved += 1;
    else if (status === "rejected") out.rejected += 1;
    else if (status === "correction_requested") out.correction += 1;
    else if (status === "submitted" || status === "verification" || status === "department_review") out.verification += 1;
    else if (status !== "withdrawn") out.incomplete += 1;
  }
  return out;
}

/** One entry per person on this device with how far they got: input for the observed funnel. */
export function observedPeople(subjects: Record<string, SubjectProfile>, apps: Application[], language: Locale): ObservedInputs["people"] {
  return Object.values(subjects).filter((s) => s.relationship === "self").map((s) => {
    const mine = apps.filter((a) => a.ownerId === s.ownerId);
    let reached: FunnelStage = "discovery";
    let schemeId: string | null = null;
    if (s.onboarding.completedAt) reached = "matching";
    if (mine.length) { reached = "draft"; schemeId = mine[0].schemeId; }
    if (mine.some((a) => a.status !== "draft" && a.status !== "withdrawn")) reached = "review";
    const sub = mine.find((a) => SUBMITTED_PLUS.includes(a.status) || a.submissions.some((x) => x.status === "confirmed"));
    if (sub) { reached = "submitted"; schemeId = sub.schemeId; }
    const res = mine.find((a) => RESOLVED.includes(a.status));
    if (res) { reached = "resolved"; schemeId = res.schemeId; }
    return { id: s.id, reached, language, schemeId, at: s.updatedAt };
  });
}
