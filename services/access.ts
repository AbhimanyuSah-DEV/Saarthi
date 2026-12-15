import type { AccessGrant, AnswerValue, GrantScope, ProfileAnswers, SessionUser, VaultDocument, Application, DocType } from "@/lib/types";
import { checkGrantScope, grantDenyReason, type DenyReason } from "@/lib/access";
import { isInviteCodeShape, normalizeContact } from "@/lib/access";
import { FIELDS } from "@/lib/profile-fields";
import { sleep } from "@/lib/utils";
import { useAccess, type ClaimFailure, type CreateGrantInput } from "@/store/access";
import { useAnalytics } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { computePrefill, guardStart, saveDraftMerged, type FormValues } from "@/services/applications";
import { processBatch, vaultDocsFor, makeItem, type FileProgress } from "@/services/documents";
import { useNotifications } from "@/store/notifications";
import { useProfile } from "@/store/profile";
import { ROUTES } from "@/lib/routes";
import { apiJson, canCallApi } from "./api-client";

/**
 * Consent-scoped access service (PRD 4.11). Async over the stores so Supabase (+RLS) can replace it later.
 * RULE: every scoped read/write below calls `authorize()` FIRST, on every request, with the real clock.
 * A revoked or expired grant therefore stops working on the very next call, including deep links.
 */
export type Denied = { ok: false; reason: DenyReason };
export type Scoped<T> = { ok: true; data: T } | Denied;

const audit = (actorId: string, action: string, resourceId: string | null, meta?: Record<string, string | number | boolean>) =>
  useAnalytics.getState().logAudit({ actorId, action, resourceId, meta });

/** The one gate. Logs denials (no PII) so the citizen sees attempts in the activity log. */
export function authorize(grantId: string, user: Pick<SessionUser, "id">, scope: GrantScope, now: Date = new Date()): { ok: true; grant: AccessGrant } | Denied {
  const res = checkGrantScope(useAccess.getState().grants, grantId, user.id, scope, now);
  if (!res.ok) audit(user.id, "access.denied", grantId, { scope, reason: res.reason });
  return res;
}

/* ------------------------------ citizen side ------------------------------ */
export interface NewGrant {
  subjectId: string;
  kind: "operator" | "family";
  label: string;
  contact?: string;
  scopes: GrantScope[];
  purpose: string;
  durationHours: number;
  notifyScopes?: boolean;
}
export type CreateGrantResult = { ok: true; grant: AccessGrant } | { ok: false; error: "scopes" | "purpose" | "contact" | "label" | "subject" };

export async function createGrant(user: SessionUser, input: NewGrant): Promise<CreateGrantResult> {
  await sleep(250);
  if (input.scopes.length === 0) return { ok: false, error: "scopes" };
  if (input.purpose.trim().length < 3) return { ok: false, error: "purpose" };
  const subject = useProfile.getState().subjects[input.subjectId];
  if (!subject || subject.ownerId !== user.id) return { ok: false, error: "subject" };
  let contact: string | undefined;
  if (input.kind === "family") {
    contact = normalizeContact(input.contact ?? "");
    if (!contact) return { ok: false, error: "contact" };
    if (input.label.trim().length < 2) return { ok: false, error: "label" };
  }
  const create: CreateGrantInput = {
    subjectId: input.subjectId, grantorId: user.id, granteeKind: input.kind,
    granteeLabel: input.kind === "operator" ? "Assisted-service operator" : input.label.trim(),
    granteeContact: contact, scopes: input.scopes, purpose: input.purpose.trim().slice(0, 200),
    durationHours: input.durationHours, notifyScopes: input.notifyScopes,
  };
  if (canCallApi()) {
    const res = await apiJson<{ grant: AccessGrant }>("/api/access/grants", {
      method: "POST",
      body: JSON.stringify(input),
    });
    if (res.ok) {
      useAccess.setState((s) => ({ grants: [res.data.grant, ...s.grants] }));
      return { ok: true, grant: res.data.grant };
    }
    if (res.error.code !== "no_browser_api" && res.error.code !== "network_error") {
      return { ok: false, error: (res.error.code.replace("invalid_", "") as "scopes" | "purpose" | "contact" | "label" | "subject") };
    }
  }
  const grant = useAccess.getState().create(create);
  audit(user.id, "access.grant.created", grant.id, { kind: grant.granteeKind, scopes: grant.scopes.join(","), hours: input.durationHours });
  return { ok: true, grant };
}

export async function revokeGrant(user: SessionUser, grantId: string): Promise<boolean> {
  await sleep(150);
  const g = useAccess.getState().grants.find((x) => x.id === grantId);
  if (!g || g.grantorId !== user.id || g.revokedAt) return false;
  useAccess.getState().revoke(grantId);
  audit(user.id, "access.grant.revoked", grantId, { kind: g.granteeKind });
  if (canCallApi()) {
    await apiJson(`/api/access/grants/${encodeURIComponent(grantId)}`, { method: "DELETE" });
  }
  return true;
}

/** Demo-only helper for the operator console: simulates the citizen revoking so the "access ended" state can be shown in one browser. */
export function simulateCitizenRevoke(grantId: string): void {
  const g = useAccess.getState().grants.find((x) => x.id === grantId);
  if (!g || g.revokedAt) return;
  useAccess.getState().revoke(grantId);
  audit(g.grantorId ?? "unknown", "access.grant.revoked", grantId, { kind: g.granteeKind, simulated: true });
}

/* ------------------------------ operator / family side ------------------------------ */
const attempts = { n: 0, since: 0 };
export type ClaimOutcome = { ok: true; grant: AccessGrant } | { ok: false; reason: ClaimFailure | "bad_format" | "too_many" };

/** Redeem a single-use invitation / reference code. Throttled: 5 wrong codes per minute. */
export async function claimInvite(user: SessionUser, rawCode: string): Promise<ClaimOutcome> {
  await sleep(300);
  const nowMs = Date.now();
  if (nowMs - attempts.since > 60_000) { attempts.n = 0; attempts.since = nowMs; }
  if (attempts.n >= 5) return { ok: false, reason: "too_many" };
  if (!isInviteCodeShape(rawCode)) { attempts.n += 1; return { ok: false, reason: "bad_format" }; }
  if (canCallApi()) {
    const res = await apiJson<{ grant: AccessGrant }>("/api/access/claim", {
      method: "POST",
      body: JSON.stringify({ code: rawCode }),
    });
    if (res.ok) {
      useAccess.setState((s) => ({
        grants: [res.data.grant, ...s.grants.filter((x) => x.id !== res.data.grant.id)],
      }));
      return { ok: true, grant: res.data.grant };
    }
    if (res.error.code !== "no_browser_api" && res.error.code !== "network_error") {
      return { ok: false, reason: res.error.code as ClaimFailure | "bad_format" | "too_many" };
    }
  }
  const res = useAccess.getState().claim(rawCode, user);
  if (!res.ok) { attempts.n += 1; audit(user.id, "access.invite.rejected", null, { reason: res.reason }); return res; }
  attempts.n = 0;
  audit(user.id, "access.grant.accepted", res.grant.id, { kind: res.grant.granteeKind });
  if (res.grant.grantorId) {
    useNotifications.getState().push({
      userId: res.grant.grantorId, eventKey: `access:accepted:${res.grant.id}`, kind: "system", href: ROUTES.access,
      title: { en: "Your invitation was accepted", hi: "आपका निमंत्रण स्वीकार हुआ", mr: "तुमचे आमंत्रण स्वीकारले गेले" },
      body: { en: "The person you invited can now use only the parts you allowed. You can end access any time.", hi: "आपके बुलाए व्यक्ति केवल वही हिस्से देख सकते हैं जिनकी आपने अनुमति दी। आप कभी भी पहुँच बंद कर सकते हैं।", mr: "तुम्ही आमंत्रित केलेली व्यक्ती फक्त तुम्ही परवानगी दिलेले भाग वापरू शकते. तुम्ही केव्हाही प्रवेश थांबवू शकता." },
    });
  }
  return res;
}

export function endSession(user: SessionUser, grantId: string): void {
  audit(user.id, "access.session.ended", grantId);
}
export function startSessionAudit(user: SessionUser, grantId: string): void {
  audit(user.id, "access.session.started", grantId);
}

/** Why the whole grant is unusable now (for "access ended" screens). */
export function sessionDenyReason(grantId: string, user: Pick<SessionUser, "id">, now: Date = new Date()): DenyReason | null {
  const g = useAccess.getState().grants.find((x) => x.id === grantId);
  return grantDenyReason(g, user.id, now);
}

/* ------------------------------ scoped reads ------------------------------ */
const SENSITIVE = new Set(FIELDS.filter((f) => f.sensitive).map((f) => f.key));
const MASKED = new Set(["aadhaar", "aadhaarNumber", "bankAccount", "accountNumber", "ifsc"]);

export interface ScopedProfile { displayName: string; answers: ProfileAnswers; withheld: number }

/** Profile read. Sensitive categories (caste, disability, orphan) are NEVER shared through assisted access. */
export async function readProfile(grantId: string, user: SessionUser): Promise<Scoped<ScopedProfile>> {
  const auth = authorize(grantId, user, "view_profile");
  if (!auth.ok) return auth;
  await sleep(150);
  // re-check after the simulated latency: a revoke during the request must still win
  const again = authorize(grantId, user, "view_profile");
  if (!again.ok) return again;
  const subject = useProfile.getState().subjects[again.grant.subjectId];
  if (!subject) return { ok: true, data: { displayName: "", answers: {}, withheld: 0 } };
  const answers: ProfileAnswers = {};
  let withheld = 0;
  for (const [k, v] of Object.entries(subject.answers)) {
    if (SENSITIVE.has(k) || MASKED.has(k)) { withheld += 1; continue; }
    answers[k] = v;
  }
  audit(user.id, "access.read.profile", grantId, { scope: "view_profile" });
  return { ok: true, data: { displayName: subject.displayName, answers, withheld } };
}

export interface ScopedDoc { id: string; type: DocType; status: VaultDocument["status"]; expiresAt: string | null; versions: number; source: VaultDocument["source"] }
/** Document METADATA only (type, status): never extracted values or file contents. Needs `upload_docs`. */
export async function listDocuments(grantId: string, user: SessionUser): Promise<Scoped<ScopedDoc[]>> {
  const auth = authorize(grantId, user, "upload_docs");
  if (!auth.ok) return auth;
  await sleep(120);
  const again = authorize(grantId, user, "upload_docs");
  if (!again.ok) return again;
  const docs = vaultDocsFor(again.grant.subjectId)
    .map((d) => ({ id: d.id, type: d.type, status: d.status, expiresAt: d.expiresAt, versions: d.versions.length, source: d.source }));
  audit(user.id, "access.read.documents", grantId, { scope: "upload_docs", count: docs.length });
  return { ok: true, data: docs };
}

export type UploadOutcome = Scoped<{ results: FileProgress[] }> | { ok: false; reason: "no_owner" };
/**
 * Adds documents to the citizen's vault on their behalf through the SAME pipeline the citizen uses
 * (services/documents.ts: validation, duplicate and quality checks). The result is flagged `pending` review:
 * the CITIZEN must open it and confirm (an operator cannot mark documents as reviewed).
 */
export async function uploadDocuments(grantId: string, user: SessionUser, files: File[], onProgress?: (p: FileProgress) => void): Promise<UploadOutcome> {
  const auth = authorize(grantId, user, "upload_docs");
  if (!auth.ok) return auth;
  const subjectId = auth.grant.subjectId;
  const ownerId = useProfile.getState().subjects[subjectId]?.ownerId ?? auth.grant.grantorId;
  if (!ownerId) return { ok: false, reason: "no_owner" };
  const results = await processBatch(files.map((f) => makeItem([f], "upload")), { ownerId, subjectId, simulateDrop: false, onProgress });
  // a revoke during processing must still be visible to the caller
  const again = authorize(grantId, user, "upload_docs");
  const done = results.filter((r) => r?.state === "done");
  audit(user.id, "access.document.upload", grantId, { scope: "upload_docs", count: done.length, rejected: results.length - done.length });
  if (done.length > 0) {
    useNotifications.getState().push({
      userId: ownerId, eventKey: `access:doc:${grantId}:${done[0].result?.docId ?? ""}`, kind: "document", href: ROUTES.documents,
      title: { en: "A document was added for you (Demo)", hi: "आपके लिए एक दस्तावेज़ जोड़ा गया (डेमो)", mr: "तुमच्यासाठी एक कागदपत्र जोडले (डेमो)" },
      body: { en: "Open Documents and check it. It is not reviewed until you confirm.", hi: "दस्तावेज़ खोलकर जाँचें। आपकी पुष्टि तक यह समीक्षित नहीं है।", mr: "कागदपत्रे उघडून तपासा. तुम्ही खात्री करेपर्यंत ते तपासलेले नाही." },
    });
  }
  if (!again.ok) return again;
  return { ok: true, data: { results } };
}

export interface ScopedApplication { id: string; schemeId: string; status: Application["status"]; updatedAt: string; isDemo: boolean; editable: boolean; form: Record<string, AnswerValue>; events: { id: string; status: Application["status"]; raw: string; source: string; at: string }[] }

const SAFE_EDIT: Application["status"][] = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];
const projectApp = (a: Application, withForm: boolean): ScopedApplication => {
  const v = a.versions.find((x) => x.id === a.currentVersionId) ?? a.versions[a.versions.length - 1];
  return {
    id: a.id, schemeId: a.schemeId, status: a.status, updatedAt: a.updatedAt, isDemo: a.isDemo,
    editable: SAFE_EDIT.includes(a.status) && !v?.locked, form: withForm && v ? v.form : {},
    events: a.statusEvents.map((e) => ({ id: e.id, status: e.normalizedStatus, raw: e.rawStatus, source: e.source, at: e.observedAt })),
  };
};

/** Application statuses (no form content). Needs `view_status`. */
export async function listStatuses(grantId: string, user: SessionUser): Promise<Scoped<ScopedApplication[]>> {
  const auth = authorize(grantId, user, "view_status");
  if (!auth.ok) return auth;
  await sleep(120);
  const again = authorize(grantId, user, "view_status");
  if (!again.ok) return again;
  const apps = useApplications.getState().apps.filter((a) => a.subjectId === again.grant.subjectId).map((a) => projectApp(a, false));
  audit(user.id, "access.read.status", grantId, { scope: "view_status", count: apps.length });
  return { ok: true, data: apps };
}

/** Drafts the grantee may work on (with form values). Needs `draft_application`. */
export async function listDrafts(grantId: string, user: SessionUser): Promise<Scoped<ScopedApplication[]>> {
  const auth = authorize(grantId, user, "draft_application");
  if (!auth.ok) return auth;
  await sleep(120);
  const again = authorize(grantId, user, "draft_application");
  if (!again.ok) return again;
  const apps = useApplications.getState().apps.filter((a) => a.subjectId === again.grant.subjectId && SAFE_EDIT.includes(a.status)).map((a) => projectApp(a, true));
  audit(user.id, "access.read.drafts", grantId, { scope: "draft_application", count: apps.length });
  return { ok: true, data: apps };
}

/** Profile answers an assisted draft may be prefilled from: never the withheld (sensitive / masked) ones. */
const shareable = (answers: ProfileAnswers): ProfileAnswers =>
  Object.fromEntries(Object.entries(answers).filter(([k]) => !SENSITIVE.has(k) && !MASKED.has(k)));

export type DraftOutcome = Scoped<{ id: string; resumed: boolean }> | { ok: false; reason: "no_scheme" | "blocked" };
/**
 * Starts (or resumes) a DRAFT for the citizen using the application service's duplicate guard and prefill rules
 * (profile only; documents are never read here). Never submits, never records consent: only the citizen can.
 */
export async function createDraft(grantId: string, user: SessionUser, schemeId: string): Promise<DraftOutcome> {
  const auth = authorize(grantId, user, "draft_application");
  if (!auth.ok) return auth;
  await sleep(400);
  const again = authorize(grantId, user, "draft_application");
  if (!again.ok) return again;
  const scheme = getScheme(schemeId);
  if (!scheme) return { ok: false, reason: "no_scheme" };
  const subjectId = again.grant.subjectId;
  const subject = useProfile.getState().subjects[subjectId];
  const ownerId = subject?.ownerId ?? again.grant.grantorId ?? subjectId;
  const store = useApplications.getState();
  const guard = guardStart(store.apps, subjectId, schemeId);
  if (guard.kind === "resume") return { ok: true, data: { id: guard.app.id, resumed: true } };
  if (guard.kind === "block") return { ok: false, reason: "blocked" };
  const pre = computePrefill(getFormSchema(scheme.templateId), shareable(subject?.answers ?? {}), []);
  const app = store.create({ ownerId, subjectId, schemeId, schemeVersion: scheme.version, mode: "manual", initialForm: pre.form, provenance: pre.provenance, isDemo: true });
  audit(user.id, "access.draft.created", grantId, { scope: "draft_application", schemeId });
  useNotifications.getState().push({
    userId: ownerId, eventKey: `access:draft:${app.id}`, kind: "system", href: ROUTES.application(app.id),
    title: { en: "A helper started a draft for you (Demo)", hi: "सहायक ने आपके लिए मसौदा शुरू किया (डेमो)", mr: "मदतनीसाने तुमच्यासाठी मसुदा सुरू केला (डेमो)" },
    body: { en: "Nothing is submitted. Open Applications, check every answer and confirm yourself.", hi: "कुछ भी जमा नहीं हुआ है। आवेदन खोलें, हर उत्तर जाँचें और स्वयं पुष्टि करें।", mr: "काहीही सादर केलेले नाही. अर्ज उघडा, प्रत्येक उत्तर तपासा आणि स्वतः खात्री करा." },
  });
  return { ok: true, data: { id: app.id, resumed: false } };
}

/** Saves draft answers through the application service (optimistic revision + merge). Provenance is `manual`; the citizen must still review. */
export async function saveDraftFields(grantId: string, user: SessionUser, appId: string, patch: FormValues): Promise<Scoped<{ saved: true }> | { ok: false; reason: "locked" | "not_found" }> {
  const auth = authorize(grantId, user, "draft_application");
  if (!auth.ok) return auth;
  await sleep(250);
  const again = authorize(grantId, user, "draft_application");
  if (!again.ok) return again;
  const app = useApplications.getState().apps.find((a) => a.id === appId && a.subjectId === again.grant.subjectId);
  if (!app) return { ok: false, reason: "not_found" };
  if (!SAFE_EDIT.includes(app.status)) return { ok: false, reason: "locked" };
  const provenance = Object.fromEntries(Object.keys(patch).map((k) => [k, "manual" as const]));
  const res = saveDraftMerged(appId, patch, provenance, app.draftRevision);
  if (res.status === "locked" || res.status === "not_found") return { ok: false, reason: res.status };
  audit(user.id, "access.draft.saved", grantId, { scope: "draft_application", fields: Object.keys(patch).length });
  return { ok: true, data: { saved: true } };
}

/* ------------------------------ session helpers (UI) ------------------------------ */
/** Grant header info for the grantee (works for any grant state so the "access ended" screen can name the person). */
export function describeGrant(grantId: string, user: Pick<SessionUser, "id">): { grant: AccessGrant; subjectName: string } | null {
  const grant = useAccess.getState().grants.find((g) => g.id === grantId);
  if (!grant || grant.granteeId !== user.id) return null;
  return { grant, subjectName: useProfile.getState().subjects[grant.subjectId]?.displayName ?? "" };
}

export type HandoffItem = "present" | "readback" | "docs" | "draft_only" | "revoke_info" | "next_steps";
export const HANDOFF_ITEMS: HandoffItem[] = ["present", "readback", "docs", "draft_only", "revoke_info", "next_steps"];
/** Ticks one handoff checklist step (persisted per grant, audit-logged). */
export function setHandoffItem(user: Pick<SessionUser, "id">, grantId: string, item: HandoffItem, done: boolean): void {
  const g = useAccess.getState().grants.find((x) => x.id === grantId);
  if (!g || g.granteeId !== user.id) return;
  useAccess.getState().setChecklist(grantId, item, done);
  audit(user.id, "access.handoff.item", grantId, { item, done });
}
export function finishHandoff(user: Pick<SessionUser, "id">, grantId: string): void {
  audit(user.id, "access.handoff.completed", grantId);
}

/** Audit events about one grant (citizen's activity log). Newest first. */
export function grantActivity(grantId: string) {
  return useAnalytics.getState().audit.filter((e) => e.resourceId === grantId && e.action.startsWith("access.")).slice().reverse();
}
