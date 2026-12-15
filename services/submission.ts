"use client";
import type { Application, DocumentVersion, Locale, LocalText, Scheme, Submission, SubmissionMode } from "@/lib/types";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { useApplications, currentAppVersion } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useNotifications } from "@/store/notifications";
import { logAudit, trackBarrier } from "@/store/analytics";
import { useSession } from "@/store/session";
import { ROUTES } from "@/lib/routes";
import { demoRef, hashObject, lt, nowIso, sleep } from "@/lib/utils";
import { LIVE_CREDENTIALS_CONFIGURED } from "@/lib/config";
import { apiJson, canCallApi } from "./api-client";
import { displayValue, isEmpty, visibleFields } from "./form-core";
import { translate } from "@/lib/i18n";

/**
 * Submission (PRD 4.6). Three routes:
 *  - live     : disabled until credentials exist (never simulated as success)
 *  - handoff  : export + checklist + official link. NEVER called "submitted" until the citizen records the official reference
 *  - sandbox  : simulated, every artefact is DEMO-prefixed
 * Idempotency: same (application, version, consent snapshot, route) => same key => same submission record.
 */
export type SimulateScenario = "ok" | "timeout_received" | "timeout_lost";
export type SubmitOutcome =
  | { kind: "confirmed" | "handoff" | "uncertain"; submission: Submission; deduped: boolean }
  | { kind: "failed"; reason: "live_unavailable" | "no_consent" | "stale_consent" | "locked" | "not_found" };

const inflight = new Map<string, Promise<SubmitOutcome>>();

const L = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });
const getApp = (id: string) => useApplications.getState().apps.find((a) => a.id === id);

export const idempotencyKey = (app: Application, snapshot: string, mode: SubmissionMode): string =>
  `idem_${hashObject({ app: app.id, version: app.currentVersionId, snapshot, mode })}`;

function outcomeFor(sub: Submission, deduped: boolean): SubmitOutcome {
  const kind = sub.status === "confirmed" ? "confirmed" : sub.status === "uncertain" ? "uncertain" : "handoff";
  return { kind, submission: sub, deduped };
}

export function submitApplication(appId: string, opts: { mode: SubmissionMode; simulate?: SimulateScenario }): Promise<SubmitOutcome> {
  const app = getApp(appId);
  if (!app) return Promise.resolve({ kind: "failed", reason: "not_found" });
  if (opts.mode === "live" && !LIVE_CREDENTIALS_CONFIGURED) return Promise.resolve({ kind: "failed", reason: "live_unavailable" });
  const v = currentAppVersion(app);
  const consent = app.consents.find((c) => c.valid && c.versionId === v.id);
  const currentHash = hashObject({ form: v.form, docRefs: v.docRefs, scheme: app.schemeId, ver: app.schemeVersion });
  const key = consent ? idempotencyKey(app, consent.snapshotHash, opts.mode) : "";

  // Same key => same submission: a double click / retry after timeout can never create a second record.
  const existing = key ? app.submissions.find((s) => s.idempotencyKey === key) : undefined;
  if (existing && existing.status !== "failed") return Promise.resolve(outcomeFor(existing, true));
  if (key && inflight.has(key)) return inflight.get(key) as Promise<SubmitOutcome>;

  if (!consent) return Promise.resolve({ kind: "failed", reason: "no_consent" });
  if (consent.snapshotHash !== currentHash) return Promise.resolve({ kind: "failed", reason: "stale_consent" });
  if (app.status !== "consent_recorded") return Promise.resolve({ kind: "failed", reason: "locked" });

  const p = (async (): Promise<SubmitOutcome> => {
    if (canCallApi()) {
      const res = await apiJson<{ kind: "confirmed" | "handoff" | "uncertain"; submission: Submission; deduped: boolean; app: Application }>(
        `/api/applications/${encodeURIComponent(appId)}/submit`,
        { method: "POST", body: JSON.stringify({ mode: opts.mode, idempotencyKey: key, simulate: opts.simulate }) },
      );
      if (res.ok) {
        useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
        return { kind: res.data.kind, submission: res.data.submission, deduped: res.data.deduped };
      }
      if (res.error.code !== "no_browser_api" && res.error.code !== "network_error") {
        return { kind: "failed", reason: res.error.code as Extract<SubmitOutcome, { kind: "failed" }>["reason"] };
      }
    }
    return run(app, key, opts);
  })().finally(() => { inflight.delete(key); });
  inflight.set(key, p);
  return p;
}

async function run(app: Application, key: string, opts: { mode: SubmissionMode; simulate?: SimulateScenario }): Promise<SubmitOutcome> {
  const store = useApplications.getState();
  const user = useSession.getState().user;
  const actor = user?.id ?? "unknown";
  const prior = app.submissions.find((s) => s.idempotencyKey === key);
  let sub: Submission;
  if (prior) { store.updateSubmission(app.id, prior.id, { status: "pending", note: undefined }); sub = { ...prior, status: "pending" }; }
  else sub = store.addSubmission(app.id, { versionId: app.currentVersionId, mode: opts.mode, idempotencyKey: key, externalRef: null, status: "pending", receiptId: null });
  logAudit({ actorId: actor, action: "submission.start", resourceId: app.id, meta: { mode: opts.mode, key: key.slice(-8) } });

  if (opts.mode === "handoff") {
    await sleep(400);
    store.addStatusEvent(app.id, { rawStatus: "Handoff pack prepared. Waiting for you to submit on the official site.", normalizedStatus: "handoff_pending", source: "citizen" });
    notify(app, `handoff:${app.id}:${sub.id}`, "status",
      L("Next step: submit on the official site", "अगला कदम: आधिकारिक साइट पर जमा करें", "पुढचे पाऊल: अधिकृत संकेतस्थळावर सादर करा"),
      L("Your application is prepared but NOT submitted yet. Open the official site, submit it, then note the reference here.", "आपका आवेदन तैयार है पर अभी जमा नहीं हुआ है। आधिकारिक साइट पर जमा करें और संदर्भ यहाँ दर्ज करें।", "तुमचा अर्ज तयार आहे पण अजून सादर झालेला नाही. अधिकृत संकेतस्थळावर सादर करा आणि संदर्भ येथे नोंदवा."));
    logAudit({ actorId: actor, action: "submission.handoff", resourceId: app.id });
    return { kind: "handoff", submission: latest(app.id, sub.id) ?? sub, deduped: false };
  }

  // sandbox (the only simulated route)
  store.addStatusEvent(app.id, { rawStatus: "DEMO sandbox: sending application…", normalizedStatus: "submission_pending", source: "demo" });
  await sleep(1300);
  if (opts.simulate === "timeout_received" || opts.simulate === "timeout_lost") {
    store.updateSubmission(app.id, sub.id, { status: "uncertain", note: opts.simulate === "timeout_received" ? "sim:received" : "sim:lost" });
    store.addStatusEvent(app.id, { rawStatus: "DEMO sandbox: no response before timeout. The result is UNCERTAIN: check before trying again.", normalizedStatus: "submission_pending", source: "demo" });
    notify(app, `uncertain:${app.id}:${sub.id}`, "status",
      L("We could not confirm your submission", "हम आपके जमा करने की पुष्टि नहीं कर सके", "आम्ही तुमच्या सादरीकरणाची पुष्टी करू शकलो नाही"),
      L("The connection timed out. Nothing is confirmed. Open the application and press Reconcile before trying again.", "कनेक्शन समय-सीमा पार कर गया। कुछ भी पुष्ट नहीं है। फिर कोशिश से पहले आवेदन खोलकर 'मिलान करें' दबाएँ।", "कनेक्शन वेळेत झाले नाही. काहीही निश्चित नाही. पुन्हा प्रयत्न करण्यापूर्वी अर्ज उघडून 'जुळवा' दाबा."));
    logAudit({ actorId: actor, action: "submission.uncertain", resourceId: app.id });
    return { kind: "uncertain", submission: latest(app.id, sub.id) ?? sub, deduped: false };
  }
  return { kind: "confirmed", submission: confirmSandbox(app.id, sub.id), deduped: false };
}

const latest = (appId: string, subId: string) => getApp(appId)?.submissions.find((s) => s.id === subId);

function confirmSandbox(appId: string, subId: string): Submission {
  const store = useApplications.getState();
  const app = getApp(appId) as Application;
  const ref = demoRef("SUB");
  const receipt = demoRef("RCPT");
  store.updateSubmission(appId, subId, { status: "confirmed", externalRef: ref, receiptId: receipt, note: undefined });
  store.lockVersion(appId, app.currentVersionId);
  const v = currentAppVersion(app);
  store.addStatusEvent(appId, { rawStatus: `DEMO sandbox: application received. Reference ${ref}`, normalizedStatus: "submitted", source: "demo" });
  notify(app, `receipt:${appId}:${subId}`, "receipt",
    L("Demo receipt ready", "डेमो रसीद तैयार", "डेमो पावती तयार"),
    L("Your DEMO application was received in the sandbox. This is not an official submission. Open the receipt to see the reference.", "आपका डेमो आवेदन सैंडबॉक्स में प्राप्त हुआ। यह आधिकारिक जमा नहीं है। संदर्भ देखने के लिए रसीद खोलें।", "तुमचा डेमो अर्ज सँडबॉक्समध्ये मिळाला. हे अधिकृत सादरीकरण नाही. संदर्भ पाहण्यासाठी पावती उघडा."));
  logAudit({ actorId: useSession.getState().user?.id ?? "unknown", action: "submission.confirmed", resourceId: appId, meta: { mode: "sandbox" } });
  if (v.reason === "correction") trackBarrier({ stage: "resolved", reason: "correction_reason", schemeId: app.schemeId, detail: "correction_resubmitted", language: useSession.getState().locale });
  return latest(appId, subId) as Submission;
}

/** Sandbox only: ask "what happened to this key?". Resolves the uncertain state honestly (no fake success). */
export async function reconcileSubmission(appId: string, submissionId: string): Promise<{ result: "confirmed" | "not_found" | "invalid"; submission?: Submission }> {
  if (canCallApi()) {
    const res = await apiJson<{ result: "confirmed" | "not_found" | "invalid"; submission?: Submission; app?: Application }>(
      `/api/applications/${encodeURIComponent(appId)}/reconcile`,
      { method: "POST", body: JSON.stringify({ submissionId }) },
    );
    if (res.ok) {
      if (res.data.app) useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app! : a)) }));
      return { result: res.data.result, submission: res.data.submission };
    }
  }
  await sleep(900);
  const app = getApp(appId);
  const sub = app?.submissions.find((s) => s.id === submissionId);
  if (!app || !sub || sub.status !== "uncertain") return { result: "invalid" };
  const store = useApplications.getState();
  if (sub.note === "sim:received") return { result: "confirmed", submission: confirmSandbox(appId, submissionId) };
  store.updateSubmission(appId, submissionId, { status: "failed", note: "Reconciled: no record found" });
  store.addStatusEvent(appId, { rawStatus: "DEMO sandbox: reconciliation found no record of this submission. It is safe to submit again.", normalizedStatus: "consent_recorded", source: "demo" });
  logAudit({ actorId: useSession.getState().user?.id ?? "unknown", action: "submission.reconcile.not_found", resourceId: appId });
  return { result: "not_found", submission: latest(appId, submissionId) };
}

const REF_RE = /^[A-Za-z0-9][A-Za-z0-9\-/_. ]{3,59}$/;
export const isValidOfficialRef = (v: string) => REF_RE.test(v.trim());

/** Handoff: the citizen records the reference shown by the OFFICIAL portal. Source is `citizen`, never `official`. */
export function recordHandoffReference(appId: string, submissionId: string, ref: string): { ok: boolean } {
  const app = getApp(appId);
  const sub = app?.submissions.find((s) => s.id === submissionId);
  if (!app || !sub || sub.mode !== "handoff" || !isValidOfficialRef(ref)) return { ok: false };
  const store = useApplications.getState();
  const r = ref.trim();
  store.updateSubmission(appId, submissionId, { status: "confirmed", externalRef: r, receiptId: r, note: "citizen-reported" });
  store.lockVersion(appId, sub.versionId);
  store.addStatusEvent(appId, { rawStatus: `Citizen recorded official reference ${r}`, normalizedStatus: "submitted", source: "citizen" });
  notify(app, `receipt:${appId}:${submissionId}`, "receipt",
    L("Reference noted (reported by you)", "संदर्भ दर्ज (आपके द्वारा)", "संदर्भ नोंदवला (तुम्ही दिलेला)"),
    L("You recorded the official reference. Saarthi has not verified it with the department.", "आपने आधिकारिक संदर्भ दर्ज किया। सारथी ने विभाग से इसकी पुष्टि नहीं की है।", "तुम्ही अधिकृत संदर्भ नोंदवला. सारथीने विभागाकडून त्याची खातरजमा केलेली नाही."));
  logAudit({ actorId: useSession.getState().user?.id ?? "unknown", action: "submission.handoff.reference", resourceId: appId });
  if (canCallApi()) {
    void apiJson<{ app: Application }>(`/api/applications/${encodeURIComponent(appId)}/submit`, {
      method: "PATCH",
      body: JSON.stringify({ submissionId, externalRef: r }),
    }).then((res) => {
      if (res.ok) useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
    });
  }
  return { ok: true };
}

function notify(app: Application, eventKey: string, kind: "receipt" | "status", title: LocalText, body: LocalText) {
  useNotifications.getState().push({ userId: app.ownerId, eventKey, kind, title, body, href: ROUTES.application(app.id), isDemo: app.isDemo });
}

/* ------------------------------ handoff / export pack ------------------------------ */
export interface PackOptions { locale: Locale; revealSensitive?: boolean }

/** Plain-text pack: prepared application + document checklist + official link. Always states it is NOT submitted. */
export function buildHandoffPack(app: Application, scheme: Scheme, opts: PackOptions): string {
  const { locale } = opts;
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const schema = getFormSchema(scheme.templateId);
  const v = currentAppVersion(app);
  const docs = useDocuments.getState().docs;
  const lines: string[] = [];
  const bar = "=".repeat(60);
  lines.push(bar, `${app.isDemo ? "DEMO  " : ""}${t("applications.pack.title")}`, bar, t("applications.pack.notSubmitted"), "");
  lines.push(`${t("applications.pack.appId")}: ${app.id}`, `${t("applications.pack.scheme")}: ${lt(scheme.title, locale)}`, `${t("applications.pack.authority")}: ${lt(schema.recipientAuthority, locale)}`);
  lines.push(`${t("applications.pack.officialLink")}: ${scheme.officialApplyUrl}`, `${t("applications.pack.snapshot")}: ${(app.consents.find((c) => c.valid)?.snapshotHash ?? v.snapshotHash ?? "-").slice(0, 8).toUpperCase()}`, `${t("applications.pack.prepared")}: ${nowIso()}`, "");
  for (const sec of schema.sections) {
    const fields = visibleFields(schema, v.form).filter((f) => f.section === sec.id);
    if (!fields.length) continue;
    lines.push(`--- ${lt(sec.title, locale)} ---`);
    for (const f of fields) lines.push(`${lt(f.label, locale)}: ${isEmpty(v.form[f.id]) && v.form[f.id] !== false ? "-" : displayValue(f, v.form[f.id], locale, { reveal: opts.revealSensitive })}`);
    lines.push("");
  }
  lines.push(`--- ${t("applications.pack.checklist")} ---`);
  for (const req of scheme.documents) {
    const ref = v.docRefs[req.id];
    let ver: DocumentVersion | undefined;
    if (ref) for (const d of docs) { const f = d.versions.find((x) => x.id === ref); if (f) ver = f; }
    const label = lt(DOC_CATALOG[req.docType]?.label, locale) || req.docType;
    lines.push(`[${ver ? "x" : " "}] ${label} (${t(`state.${req.necessity}`)})${ver ? ` - v${ver.version}, ${ver.fileName}` : ""}`);
  }
  lines.push("", `--- ${t("applications.pack.steps")} ---`);
  scheme.howToApply.forEach((s, i) => lines.push(`${i + 1}. ${lt(s, locale)}`));
  lines.push("", t("applications.pack.recordRef"));
  return lines.join("\n");
}

export function downloadText(fileName: string, text: string): void {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = fileName; a.rel = "noopener";
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const schemeOf = (app: Application) => getScheme(app.schemeId);
