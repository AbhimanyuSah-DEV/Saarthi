import type { Application, ApplicationStatus, BenefitRecord, Locale, Notice, Scheme, StatusEvent } from "@/lib/types";
import { translate } from "@/lib/i18n";
import { ROUTES } from "@/lib/routes";
import { lt, relativeDays } from "@/lib/utils";
import type { AuditResult } from "./audit";

/**
 * Pure tracking logic: lifecycle timeline, next action, staleness, delay diagnosis, grievance draft, benefit reminders.
 * Hard rules (PRD 4.7): never invent dates or agency reasons; show unknown status and stale timestamps; no approval prediction.
 */
export const GRIEVANCE_PORTAL = "https://pgportal.gov.in/";
export const STALE_DAYS = 14;

export type StageId = "draft" | "ready" | "consent" | "pending" | "submitted" | "verification" | "review" | "decision" | "disbursement" | "benefit" | "closed";
interface StageDef { id: StageId; statuses: ApplicationStatus[] }
export const STAGES: StageDef[] = [
  { id: "draft", statuses: ["draft"] },
  { id: "ready", statuses: ["ready_for_review"] },
  { id: "consent", statuses: ["consent_recorded"] },
  { id: "pending", statuses: ["handoff_pending", "submission_pending"] },
  { id: "submitted", statuses: ["submitted"] },
  { id: "verification", statuses: ["verification"] },
  { id: "review", statuses: ["department_review"] },
  { id: "decision", statuses: ["correction_requested", "approved", "rejected"] },
  { id: "disbursement", statuses: ["disbursement_pending"] },
  { id: "benefit", statuses: ["benefit_received"] },
  { id: "closed", statuses: ["closed"] },
];
const stageIndex = (s: ApplicationStatus) => STAGES.findIndex((x) => x.statuses.includes(s));

export interface TimelineStage { id: StageId; statuses: ApplicationStatus[]; state: "done" | "current" | "upcoming" | "na"; events: StatusEvent[] }
export interface Timeline { stages: TimelineStage[]; history: StatusEvent[]; terminal: "withdrawn" | "rejected" | null }

export function buildTimeline(app: Application): Timeline {
  const history = [...app.statusEvents].sort((a, b) => a.observedAt.localeCompare(b.observedAt));
  const terminal = app.status === "withdrawn" ? "withdrawn" : app.status === "rejected" ? "rejected" : null;
  let cur = stageIndex(app.status);
  if (app.status === "withdrawn") cur = Math.max(0, ...history.filter((e) => e.normalizedStatus !== "withdrawn").map((e) => stageIndex(e.normalizedStatus)));
  const stages = STAGES.map((s, i): TimelineStage => {
    const events = history.filter((e) => s.statuses.includes(e.normalizedStatus));
    let state: TimelineStage["state"] = i < cur ? "done" : i === cur ? "current" : "upcoming";
    if (terminal && i > cur) state = "na";
    if (app.status === "withdrawn" && i === cur) state = "done";
    return { id: s.id, statuses: s.statuses, state, events };
  });
  return { stages, history, terminal };
}

/* ------------------------------ staleness / source ------------------------------ */
export interface Staleness {
  lastEvent: StatusEvent | null;
  daysSinceUpdate: number | null;
  stale: boolean;
  /** post-submission but no official or demo-official status has ever been received */
  unknownStatus: boolean;
}
const POST_SUBMIT: ApplicationStatus[] = ["handoff_pending", "submission_pending", "submitted", "verification", "department_review", "correction_requested", "approved", "disbursement_pending"];

export function staleness(app: Application, now = new Date()): Staleness {
  const last = [...app.statusEvents].sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0] ?? null;
  const days = last ? relativeDays(last.observedAt, now) : null;
  const inFlight = POST_SUBMIT.includes(app.status);
  const heard = app.statusEvents.some((e) => (e.source === "official" || e.source === "demo") && e.normalizedStatus !== "draft" && !["ready_for_review", "consent_recorded"].includes(e.normalizedStatus));
  return { lastEvent: last, daysSinceUpdate: days, stale: inFlight && days !== null && days > STALE_DAYS, unknownStatus: inFlight && !heard };
}

/** Source of the CURRENT status (the latest event that matches it, else the latest event). */
export function currentSource(app: Application): StatusEvent["source"] | null {
  const ev = [...app.statusEvents].reverse().find((e) => e.normalizedStatus === app.status) ?? app.statusEvents[app.statusEvents.length - 1];
  return ev?.source ?? null;
}

/* ------------------------------ next action ------------------------------ */
export interface NextAction { key: string; href?: string }
export function nextAction(app: Application): NextAction {
  const uncertain = app.submissions.find((s) => s.status === "uncertain");
  if (uncertain) return { key: "applications.next.reconcile", href: ROUTES.application(app.id) };
  switch (app.status) {
    case "draft": return { key: "applications.next.draft", href: ROUTES.applicationEdit(app.id) };
    case "ready_for_review": return { key: "applications.next.ready", href: ROUTES.applicationPreview(app.id) };
    case "consent_recorded": return { key: "applications.next.consent", href: ROUTES.applicationPreview(app.id) };
    case "handoff_pending": return { key: "applications.next.handoff", href: ROUTES.application(app.id) };
    case "submission_pending": return { key: "applications.next.pending", href: ROUTES.application(app.id) };
    case "submitted": case "verification": case "department_review": return { key: "applications.next.wait", href: ROUTES.application(app.id) };
    case "correction_requested": return { key: "applications.next.correction", href: ROUTES.applicationCorrection(app.id) };
    case "approved": case "disbursement_pending": return { key: "applications.next.approved", href: ROUTES.application(app.id) };
    case "benefit_received": return { key: "applications.next.benefit", href: ROUTES.application(app.id) };
    case "rejected": return { key: "applications.next.rejected", href: ROUTES.applicationGrievance(app.id) };
    default: return { key: "applications.next.none" };
  }
}

/* ------------------------------ delay diagnosis ------------------------------ */
export interface Finding { text: string; href?: string }
export interface DelayDiagnosis {
  applicable: boolean;
  elapsedDays: number | null;
  expectedDays: number | null;
  /** null when the scheme publishes no timeline: we cannot call it late */
  overdue: boolean | null;
  confirmed: Finding[];
  plausible: Finding[];
  unknown: Finding[];
  checklist: Finding[];
  escalation: { portalUrl: string; steps: Finding[] };
}

const DIAGNOSE_STATUSES: ApplicationStatus[] = ["handoff_pending", "submission_pending", "submitted", "verification", "department_review", "correction_requested", "disbursement_pending"];

export function diagnoseDelay(input: { app: Application; scheme: Scheme; audit?: AuditResult | null; locale: Locale; now?: Date }): DelayDiagnosis {
  const { app, scheme, audit, locale } = input;
  const now = input.now ?? new Date();
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const start = app.statusEvents.find((e) => ["submitted", "handoff_pending", "submission_pending"].includes(e.normalizedStatus));
  const elapsedDays = start ? relativeDays(start.observedAt, now) : null;
  const expectedDays = scheme.processingDays;
  const overdue = elapsedDays !== null && expectedDays !== null ? elapsedDays > expectedDays : null;
  const st = staleness(app, now);
  const confirmed: Finding[] = [];
  const plausible: Finding[] = [];
  const unknown: Finding[] = [];
  const checklist: Finding[] = [];

  if (elapsedDays !== null) {
    if (expectedDays === null) confirmed.push({ text: t("applications.delay.c.noTimeline", { days: elapsedDays }) });
    else confirmed.push({ text: t(overdue ? "applications.delay.c.overdue" : "applications.delay.c.within", { days: elapsedDays, expected: expectedDays }) });
  }
  if (st.lastEvent) confirmed.push({ text: t("applications.delay.c.lastUpdate", { days: st.daysSinceUpdate ?? 0, source: t(`source.${st.lastEvent.source}`) }) });
  const notice = latestNotice(app);
  if (app.status === "correction_requested" && notice) confirmed.push({ text: t("applications.delay.c.notice", { deadline: notice.deadline ?? t("state.unknown") }), href: ROUTES.applicationCorrection(app.id) });
  const sub = app.submissions.find((s) => s.status === "uncertain");
  if (sub) confirmed.push({ text: t("applications.delay.c.uncertain"), href: ROUTES.application(app.id) });
  if (app.status === "handoff_pending") confirmed.push({ text: t("applications.delay.c.handoff") });
  for (const c of (audit?.checks ?? []).filter((x) => x.category === "document" && x.status === "fail").slice(0, 4)) confirmed.push({ text: t("applications.delay.c.doc", { item: c.title }), href: c.href });

  if (["verification", "department_review", "submitted"].includes(app.status)) plausible.push({ text: t("applications.delay.p.queue") });
  if ((audit?.checks ?? []).some((x) => x.category === "document" && x.status === "fail")) plausible.push({ text: t("applications.delay.p.docs") });
  if (st.lastEvent && st.lastEvent.source !== "official") plausible.push({ text: t("applications.delay.p.notSynced") });
  if (st.stale) plausible.push({ text: t("applications.delay.p.stale", { days: STALE_DAYS }) });

  unknown.push({ text: t("applications.delay.u.reason") }, { text: t("applications.delay.u.received") }, { text: t("applications.delay.u.queue") });
  if (expectedDays === null) unknown.push({ text: t("applications.delay.u.date") });

  checklist.push({ text: t("applications.delay.k.portal"), href: scheme.officialApplyUrl });
  if (notice && app.status === "correction_requested") checklist.push({ text: t("applications.delay.k.notice"), href: ROUTES.applicationCorrection(app.id) });
  if ((audit?.checks ?? []).some((x) => x.category === "document" && x.status === "fail")) checklist.push({ text: t("applications.delay.k.docs"), href: ROUTES.applicationEdit(app.id) });
  checklist.push({ text: t("applications.delay.k.keep") }, { text: t("applications.delay.k.record"), href: `${ROUTES.application(app.id)}#update` });

  return {
    applicable: DIAGNOSE_STATUSES.includes(app.status), elapsedDays, expectedDays, overdue, confirmed, plausible, unknown, checklist,
    escalation: {
      portalUrl: GRIEVANCE_PORTAL,
      steps: [
        { text: t("applications.delay.e.portal"), href: scheme.officialApplyUrl },
        { text: t("applications.delay.e.office") },
        { text: t("applications.delay.e.grievance"), href: GRIEVANCE_PORTAL },
        { text: t("applications.delay.e.draft"), href: ROUTES.applicationGrievance(app.id) },
      ],
    },
  };
}

export const latestNotice = (app: Application): Notice | null => app.notices[app.notices.length - 1] ?? null;

/* ------------------------------ grievance draft (factual, no auto-file) ------------------------------ */
export function draftGrievance(input: { app: Application; scheme: Scheme; locale: Locale; audit?: AuditResult | null; now?: Date }): string {
  const { app, scheme, locale, audit } = input;
  const now = input.now ?? new Date();
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const d = diagnoseDelay({ app, scheme, audit, locale, now });
  const start = app.statusEvents.find((e) => ["submitted", "handoff_pending", "submission_pending"].includes(e.normalizedStatus));
  const last = [...app.statusEvents].sort((a, b) => b.observedAt.localeCompare(a.observedAt))[0];
  const notice = latestNotice(app);
  const ref = [...app.submissions].reverse().find((s) => s.externalRef)?.externalRef ?? t("state.unknown");
  const L: string[] = [];
  if (app.isDemo) L.push(t("applications.grv.demo"), "");
  L.push(t("applications.grv.to"), "", t("applications.grv.subject", { scheme: lt(scheme.title, locale) }), "");
  L.push(t("applications.grv.intro"), "");
  L.push(`- ${t("applications.grv.appId")}: ${app.id}`, `- ${t("applications.grv.ref")}: ${ref}`, `- ${t("applications.grv.scheme")}: ${lt(scheme.title, locale)} (${lt(scheme.department, locale)})`);
  if (start) L.push(`- ${t("applications.grv.since")}: ${start.observedAt.slice(0, 10)} (${d.elapsedDays ?? 0} ${t("applications.grv.days")})`);
  L.push(`- ${t("applications.grv.status")}: ${t(`status.${app.status}`)}${last ? ` (${t(`source.${last.source}`)}, ${last.observedAt.slice(0, 10)})` : ""}`);
  if (last?.rawStatus) L.push(`- ${t("applications.grv.raw")}: "${last.rawStatus}"`);
  L.push(`- ${t("applications.grv.expected")}: ${d.expectedDays !== null ? `${d.expectedDays} ${t("applications.grv.days")}` : t("applications.grv.noTimeline")}`);
  if (notice) L.push(`- ${t("applications.grv.notice")}: ${notice.reasonSummary}${notice.deadline ? ` (${t("applications.grv.deadline")} ${notice.deadline})` : ""}`);
  L.push("", t("applications.grv.facts"));
  d.confirmed.forEach((f) => L.push(`- ${f.text}`));
  L.push("", t("applications.grv.request"), "", t("applications.grv.thanks"));
  return L.join("\n");
}

/* ------------------------------ benefits ------------------------------ */
export function benefitReminders(app: Application, now = new Date(), withinDays = 14): BenefitRecord[] {
  return app.benefitRecords.filter((r) => r.kind !== "receipt" && (new Date(r.date).getTime() - now.getTime()) / 86_400_000 <= withinDays);
}
