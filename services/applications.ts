"use client";
import type { Application, Consent, Locale, Scheme } from "@/lib/types";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { useApplications, currentAppVersion, type DraftSaveResult } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { logAudit } from "@/store/analytics";
import { isRecommendable } from "@/lib/eligibility/engine";
import { sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "./api-client";
import { runAudit, type AuditResult } from "./audit";
import { computePrefill, guardStart, type FieldProvenance, type FormValues, type StartGuard } from "./form-core";

export * from "./form-core";

/* ------------------------------ start / resume ------------------------------ */
export type StartResult =
  | { ok: true; app: Application; resumed: boolean; prefilled: { profile: number; documents: number } }
  | { ok: false; reason: "no_scheme" | "no_user" | "no_subject" | "expired" | "pending_submission" | "in_flight" | "benefit_active"; existing?: Application };

/** Pure pre-check used by the UI to explain a block BEFORE the user clicks. */
export function previewStart(apps: Application[], subjectId: string, schemeId: string): StartGuard {
  return guardStart(apps, subjectId, schemeId);
}

/**
 * Starts (or resumes) an application. Prefills from the confirmed profile, then from reviewed document fields,
 * recording provenance per field. Duplicate guard: resume an editable draft, block pending / in-flight ones.
 */
export async function startApplication(schemeId: string, subjectId: string, mode: "manual" | "ai"): Promise<StartResult> {
  if (canCallApi()) {
    const res = await apiJson<{ app: Application; resumed: boolean; prefilled: { profile: number; documents: number } }>("/api/applications", {
      method: "POST",
      body: JSON.stringify({ schemeId, subjectId, mode }),
    });
    if (res.ok) {
      useApplications.setState((s) => ({
        apps: [res.data.app, ...s.apps.filter((a) => a.id !== res.data.app.id)],
      }));
      return { ok: true, app: res.data.app, resumed: res.data.resumed, prefilled: res.data.prefilled };
    }
    if (res.error.code !== "no_browser_api" && res.error.code !== "network_error") {
      return { ok: false, reason: res.error.code as Exclude<StartResult, { ok: true }>["reason"] };
    }
  }
  await sleep(250);
  const scheme = getScheme(schemeId);
  if (!scheme) return { ok: false, reason: "no_scheme" };
  const user = useSession.getState().user;
  if (!user) return { ok: false, reason: "no_user" };
  const subject = useProfile.getState().subjects[subjectId];
  if (!subject) return { ok: false, reason: "no_subject" };
  const store = useApplications.getState();
  const guard = guardStart(store.apps, subjectId, schemeId);
  if (guard.kind === "resume") {
    if (guard.app.mode !== mode) store.setMode(guard.app.id, mode);
    return { ok: true, app: guard.app, resumed: true, prefilled: { profile: 0, documents: 0 } };
  }
  if (guard.kind === "block") return { ok: false, reason: guard.reason, existing: guard.app };
  if (!isRecommendable(scheme)) return { ok: false, reason: "expired" };

  const schema = getFormSchema(scheme.templateId);
  const docs = useDocuments.getState().docs.filter((d) => d.ownerId === subjectId);
  const pre = computePrefill(schema, subject.answers, docs);
  const app = store.create({ ownerId: user.id, subjectId, schemeId, schemeVersion: scheme.version, mode, initialForm: pre.form, provenance: pre.provenance });
  logAudit({ actorId: user.id, action: "application.create", resourceId: app.id, meta: { scheme: schemeId, mode } });
  return { ok: true, app, resumed: false, prefilled: { profile: pre.fromProfile.length, documents: pre.fromDocuments.length } };
}

/* ------------------------------ autosave with optimistic revision ------------------------------ */
export type SaveOutcome =
  | { status: "saved" | "merged"; app: Application }
  | { status: "locked" | "not_found" };

/**
 * Optimistic-concurrency save (PDF §18). The patch holds ONLY the keys this editor changed, so on a revision
 * conflict we re-apply it on top of the newer revision (the other editor's untouched fields are kept): no data lost.
 */
export function saveDraftMerged(appId: string, patch: FormValues, provenance: FieldProvenance, expectedRevision: number, docRefs?: Record<string, string>): SaveOutcome {
  const store = useApplications.getState();
  const first: DraftSaveResult = store.saveDraft(appId, patch, provenance, expectedRevision, docRefs);
  let out: SaveOutcome;
  if (first.ok) out = { status: "saved", app: first.app };
  else if (first.reason === "conflict" && first.currentRevision !== undefined) {
    const mergedDocRefs = docRefs ? { ...currentDocRefs(appId), ...docRefs } : undefined;
    const second = useApplications.getState().saveDraft(appId, patch, provenance, first.currentRevision, mergedDocRefs);
    out = second.ok ? { status: "merged", app: second.app } : { status: second.reason === "not_found" ? "not_found" : "locked" };
  } else {
    out = { status: first.reason === "not_found" ? "not_found" : "locked" };
  }
  if ((out.status === "saved" || out.status === "merged") && canCallApi()) {
    void apiJson<{ app: Application }>(`/api/applications/${encodeURIComponent(appId)}/draft`, {
      method: "PATCH",
      body: JSON.stringify({ expectedRevision, patch, provenance, ...(docRefs ? { docRefs } : {}) }),
    }).then((res) => {
      if (res.ok) {
        useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
      }
    });
  }
  return out;
}
const currentDocRefs = (appId: string) => {
  const a = useApplications.getState().apps.find((x) => x.id === appId);
  return a ? currentAppVersion(a).docRefs : {};
};

/** Attach (or detach with null) the EXACT vault document version for a requirement. */
export function attachDocument(appId: string, requirementId: string, versionId: string | null, expectedRevision: number): SaveOutcome {
  const refs = { ...currentDocRefs(appId) };
  if (versionId) refs[requirementId] = versionId; else delete refs[requirementId];
  return saveDraftMerged(appId, {}, {}, expectedRevision, refs);
}

/* ------------------------------ audit gather / consent ------------------------------ */
export function gatherAudit(appId: string, locale: Locale): { app: Application; scheme: Scheme; audit: AuditResult } | null {
  const { apps } = useApplications.getState();
  const app = apps.find((a) => a.id === appId);
  const scheme = app ? getScheme(app.schemeId) : undefined;
  if (!app || !scheme) return null;
  const v = currentAppVersion(app);
  const subject = useProfile.getState().subjects[app.subjectId];
  const docs = useDocuments.getState().docs.filter((d) => d.ownerId === app.subjectId);
  const audit = runAudit({ app, scheme, schema: getFormSchema(scheme.templateId), form: v.form, docRefs: v.docRefs, answers: subject?.answers ?? {}, docs, allApps: apps, locale });
  return { app, scheme, audit };
}

export function purposeText(schemeTitle: string, locale: Locale): string {
  const P: Record<Locale, string> = {
    en: `I approve this application for "${schemeTitle}" and allow Saarthi to prepare and send it using the route I choose.`,
    hi: `मैं "${schemeTitle}" के लिए इस आवेदन को मंज़ूरी देता/देती हूँ और अपनी चुनी हुई विधि से इसे तैयार करने और भेजने की अनुमति देता/देती हूँ।`,
    mr: `मी "${schemeTitle}" साठीच्या या अर्जाला मान्यता देतो/देते आणि मी निवडलेल्या मार्गाने तो तयार करून पाठवण्यास परवानगी देतो/देते.`,
  };
  return P[locale];
}

export type ConsentOutcome = { ok: true; consent: Consent } | { ok: false; reason: "blocking" | "not_found" | "locked" };

/** Explicit consent for the exact current snapshot. Refuses while blocking checks remain. */
export function approveWithConsent(appId: string, locale: Locale, purpose: string): ConsentOutcome {
  const g = gatherAudit(appId, locale);
  const user = useSession.getState().user;
  if (!g || !user) return { ok: false, reason: "not_found" };
  const cv = currentAppVersion(g.app);
  const correctionOpen = cv.reason === "correction" && !cv.locked;
  if (!["draft", "ready_for_review", "consent_recorded"].includes(g.app.status) && !(correctionOpen && g.app.status === "correction_requested")) return { ok: false, reason: "locked" };
  if (!g.audit.canProceed) return { ok: false, reason: "blocking" };
  const store = useApplications.getState();
  if (g.app.status === "draft" || g.app.status === "correction_requested") {
    store.markReady(appId, g.audit.snapshotHash);
    store.addStatusEvent(appId, { rawStatus: "Passed pre-submission check; ready for your review", normalizedStatus: "ready_for_review", source: "citizen" });
  }
  const consent = store.recordConsent(appId, { actorId: user.id, purpose });
  if (!consent) return { ok: false, reason: "not_found" };
  store.addStatusEvent(appId, { rawStatus: "Consent recorded by citizen", normalizedStatus: "consent_recorded", source: "citizen" });
  logAudit({ actorId: user.id, action: "consent.record", resourceId: appId, meta: { snapshot: consent.snapshotHash.slice(0, 8), version: currentAppVersion(g.app).version } });
  if (canCallApi()) {
    void apiJson<{ consent: Consent; app: Application }>(`/api/applications/${encodeURIComponent(appId)}/consent`, {
      method: "POST",
      body: JSON.stringify({ purpose, locale }),
    }).then((res) => {
      if (res.ok) {
        useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
      }
    });
  }
  return { ok: true, consent };
}

/** The consent that is valid for the CURRENT version snapshot, if any. */
export function validConsent(app: Application): Consent | null {
  const v = currentAppVersion(app);
  return app.consents.find((c) => c.valid && c.versionId === v.id) ?? null;
}
export const shortHash = (h: string) => h.slice(0, 8).toUpperCase();

/** A correction version is being edited (not yet resubmitted). */
export const isCorrectionOpen = (app: Application): boolean => {
  const v = currentAppVersion(app);
  return v.reason === "correction" && !v.locked;
};
