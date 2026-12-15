import type { Application, DocType, DocumentVersion, FormSchema, Locale, ProfileAnswers, Scheme, VaultDocument } from "@/lib/types";
import { evaluateScheme } from "@/lib/eligibility/engine";
import { translate } from "@/lib/i18n";
import { ROUTES } from "@/lib/routes";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { hashObject, lt } from "@/lib/utils";
import { eligibilityFieldIds, toComparable, validateField, visibleFields, isEmpty, type FormValues } from "./form-core";

/**
 * Pre-submission audit (PRD 4.6). DETERMINISTIC and PURE: no AI decides anything here.
 * Readiness = completed applicable checks / applicable checks. It is NOT an approval likelihood.
 */
export type CheckCategory = "required" | "format" | "rule" | "document" | "duplicate";
export type CheckKind =
  | "field_ok" | "field_missing" | "field_invalid"
  | "rule_met" | "rule_unmet" | "rule_unknown" | "fact_mismatch" | "deadline"
  | "doc_ok" | "doc_missing" | "doc_gone" | "doc_expired" | "doc_attention" | "doc_issue" | "doc_newer" | "name_vs_doc"
  | "dup_none" | "dup_found";

export interface AuditCheck {
  id: string;
  category: CheckCategory;
  kind: CheckKind;
  severity: "blocking" | "warning";
  status: "pass" | "fail";
  title: string;
  evidence: string;
  nextStep: string;
  /** deep link to the exact field / document / profile entry */
  href?: string;
  sourceUrl?: string;
  /** vars for the demo-AI explanation */
  vars?: Record<string, string>;
}
export interface AuditResult {
  checks: AuditCheck[];
  blocking: AuditCheck[];
  warnings: AuditCheck[];
  passed: AuditCheck[];
  applicable: number;
  completed: number;
  /** 0..100 : completed / applicable. Explicitly NOT approval likelihood. */
  readiness: number;
  canProceed: boolean;
  snapshotHash: string;
  auditedAt: string;
}

export interface AuditInput {
  app: Application;
  scheme: Scheme;
  schema: FormSchema;
  form: FormValues;
  docRefs: Record<string, string>;
  /** confirmed profile answers of the application subject */
  answers: ProfileAnswers;
  docs: VaultDocument[];
  allApps: Application[];
  locale: Locale;
  now?: Date;
}

const TERMINAL = ["rejected", "withdrawn", "closed"];
const EDITABLE = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];

export const fieldHref = (appId: string, fieldId: string) => `${ROUTES.applicationEdit(appId)}?focus=${encodeURIComponent(fieldId)}`;
export const docHref = (appId: string, reqId: string) => `${ROUTES.applicationEdit(appId)}?focus=${encodeURIComponent(`doc-${reqId}`)}`;

function findVersion(docs: VaultDocument[], versionId: string): { doc: VaultDocument; version: DocumentVersion } | null {
  for (const d of docs) {
    const v = d.versions.find((x) => x.id === versionId);
    if (v) return { doc: d, version: v };
  }
  return null;
}
const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export function runAudit(input: AuditInput): AuditResult {
  const { app, scheme, schema, form, docRefs, answers, docs, allApps, locale } = input;
  const now = input.now ?? new Date();
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const checks: AuditCheck[] = [];
  const push = (c: AuditCheck) => checks.push(c);

  /* 1) required + format --------------------------------------------------- */
  for (const f of visibleFields(schema, form)) {
    const label = lt(f.label, locale);
    const v = form[f.id];
    const msg = validateField(f, v, locale);
    const empty = isEmpty(v) && !(f.type === "checkbox" && v === false && !f.required);
    if (f.required) {
      if (!msg) push({ id: `field:${f.id}`, category: "required", kind: "field_ok", severity: "blocking", status: "pass", title: label, evidence: t("applications.audit.ev.filled"), nextStep: "" });
      else if (empty) push({ id: `field:${f.id}`, category: "required", kind: "field_missing", severity: "blocking", status: "fail", title: label, evidence: t("applications.audit.ev.empty"), nextStep: t("applications.audit.next.fill", { field: label }), href: fieldHref(app.id, f.id) });
      else push({ id: `field:${f.id}`, category: "format", kind: "field_invalid", severity: "blocking", status: "fail", title: label, evidence: msg, nextStep: t("applications.audit.next.fix", { field: label }), href: fieldHref(app.id, f.id) });
    } else if (!empty) {
      if (msg) push({ id: `field:${f.id}`, category: "format", kind: "field_invalid", severity: "warning", status: "fail", title: label, evidence: msg, nextStep: t("applications.audit.next.fix", { field: label }), href: fieldHref(app.id, f.id) });
      else push({ id: `field:${f.id}`, category: "format", kind: "field_ok", severity: "warning", status: "pass", title: label, evidence: t("applications.audit.ev.filled"), nextStep: "" });
    }
  }

  /* 2) rule re-check via the deterministic engine (against the CONFIRMED profile) */
  const result = evaluateScheme(scheme, answers, now);
  for (const ev of result.evidence.filter((e) => e.mandatory)) {
    const rule = lt(ev.ruleText, locale);
    const observed = ev.observedLabel || t("state.unknown");
    const base = { id: `rule:${ev.conditionId}`, category: "rule" as const, title: rule, sourceUrl: ev.sourceUrl, href: ROUTES.profile };
    if (ev.result === "MET") push({ ...base, kind: "rule_met", severity: "blocking", status: "pass", evidence: t("applications.audit.ev.ruleMet", { observed }), nextStep: "" });
    else if (ev.result === "UNKNOWN") push({ ...base, kind: "rule_unknown", severity: "warning", status: "fail", evidence: t("applications.audit.ev.ruleUnknown"), nextStep: t("applications.audit.next.addToProfile"), vars: { rule } });
    else {
      // Draft scheme criteria are unverified, so a mismatch is a strong warning; verified rules block.
      const sev = scheme.verified ? "blocking" : "warning";
      push({ ...base, kind: "rule_unmet", severity: sev, status: "fail", evidence: t("applications.audit.ev.ruleUnmet", { observed }) + (scheme.verified ? "" : " " + t("demo.unverified")), nextStep: t("applications.audit.next.ruleUnmet"), vars: { rule, observed } });
    }
  }
  if (scheme.deadline !== "rolling") {
    const past = new Date(scheme.deadline).getTime() < now.getTime();
    push({ id: "rule:deadline", category: "rule", kind: "deadline", severity: "blocking", status: past ? "fail" : "pass", title: t("applications.audit.deadline"), evidence: t(past ? "applications.audit.ev.deadlinePast" : "applications.audit.ev.deadlineOk", { date: scheme.deadline }), nextStep: past ? t("applications.audit.next.deadline") : "", sourceUrl: scheme.sourceUrl });
  }
  // The form must agree with the confirmed profile on every eligibility fact.
  for (const fid of eligibilityFieldIds(schema, scheme)) {
    const f = schema.fields.find((x) => x.id === fid);
    if (!f || !f.profileKey) continue;
    const a = answers[f.profileKey];
    if (!a || a.status !== "known" || !(fid in form) || isEmpty(form[fid])) continue;
    const profileVal = toComparable(f, typeof a.value === "boolean" && f.options ? (a.value ? "yes" : "no") : a.value);
    const formVal = toComparable(f, form[fid]);
    const label = lt(f.label, locale);
    const same = f.type === "date" ? profileVal.slice(0, 10) === formVal.slice(0, 10) : profileVal === formVal;
    if (!same) push({ id: `fact:${fid}`, category: "rule", kind: "fact_mismatch", severity: "blocking", status: "fail", title: label, evidence: t("applications.audit.ev.factMismatch"), nextStep: t("applications.audit.next.factMismatch", { field: label }), href: fieldHref(app.id, fid), vars: { field: label } });
  }

  /* 3) documents ------------------------------------------------------------ */
  const attachedTypes: { type: DocType; version: DocumentVersion }[] = [];
  for (const req of scheme.documents) {
    const label = lt(DOC_CATALOG[req.docType]?.label, locale) || req.docType;
    const href = docHref(app.id, req.id);
    const ref = docRefs[req.id];
    const hit = ref ? findVersion(docs, ref) : null;
    const hasMatch = docs.some((d) => d.type === req.docType || req.alternatives.includes(d.type));
    if (!ref || !hit) {
      if (ref && !hit) { push({ id: `doc:${req.id}`, category: "document", kind: "doc_gone", severity: "blocking", status: "fail", title: label, evidence: t("applications.audit.ev.docGone"), nextStep: t("applications.audit.next.reattach", { doc: label }), href, vars: { doc: label } }); continue; }
      if (req.necessity === "optional") continue;
      const severity = req.necessity === "required" ? "blocking" : "warning";
      push({ id: `doc:${req.id}`, category: "document", kind: "doc_missing", severity, status: "fail", title: label, evidence: t(req.necessity === "required" ? "applications.audit.ev.docMissing" : "applications.audit.ev.docConditional"), nextStep: t(hasMatch ? "applications.audit.next.attach" : "applications.audit.next.uploadDoc", { doc: label }), href: hasMatch ? href : ROUTES.documents, vars: { doc: label } });
      continue;
    }
    attachedTypes.push({ type: hit.doc.type, version: hit.version });
    const expired = hit.doc.status === "expired" || (hit.doc.expiresAt !== null && new Date(hit.doc.expiresAt).getTime() < now.getTime());
    let ok = true;
    if (expired) { ok = false; push({ id: `doc:${req.id}`, category: "document", kind: "doc_expired", severity: "blocking", status: "fail", title: label, evidence: t("applications.audit.ev.docExpired", { date: hit.doc.expiresAt ?? "-" }), nextStep: t("applications.audit.next.renew", { doc: label }), href: ROUTES.documents, vars: { doc: label } }); }
    else if (hit.doc.status === "needs_attention") { ok = false; push({ id: `doc:${req.id}`, category: "document", kind: "doc_attention", severity: "warning", status: "fail", title: label, evidence: t("applications.audit.ev.docAttention"), nextStep: t("applications.audit.next.reviewDoc", { doc: label }), href: `${ROUTES.documents}/${hit.doc.id}`, vars: { doc: label } }); }
    for (const issue of hit.version.issues.filter((i) => !i.resolved)) {
      ok = false;
      push({ id: `docissue:${req.id}:${issue.code}`, category: "document", kind: "doc_issue", severity: issue.severity, status: "fail", title: `${label}: ${t(`applications.audit.issue.${issue.code}`)}`, evidence: lt(issue.message, locale), nextStep: t("applications.audit.next.resolveIssue"), href: `${ROUTES.documents}/${hit.doc.id}`, vars: { doc: label, code: issue.code } });
    }
    if (hit.doc.currentVersionId !== hit.version.id) { ok = false; push({ id: `docnew:${req.id}`, category: "document", kind: "doc_newer", severity: "warning", status: "fail", title: label, evidence: t("applications.audit.ev.docNewer", { v: hit.version.version }), nextStep: t("applications.audit.next.reattach", { doc: label }), href, vars: { doc: label } }); }
    if (ok) push({ id: `doc:${req.id}`, category: "document", kind: "doc_ok", severity: "blocking", status: "pass", title: label, evidence: t("applications.audit.ev.docOk", { v: hit.version.version, file: hit.version.fileName }), nextStep: "" });
  }
  // Name on the form vs name read from the attached identity document (AI reading is never "verified").
  const idDoc = attachedTypes.find((a) => a.type === "aadhaar");
  const nameEx = idDoc?.version.extraction.find((e) => e.key === "fullName");
  const nameForm = form.fullName;
  const alreadyFlagged = idDoc?.version.issues.some((i) => i.code === "name_mismatch" && !i.resolved);
  if (nameEx && typeof nameForm === "string" && nameForm && !alreadyFlagged && norm(nameEx.value) !== norm(nameForm)) {
    push({ id: "doc:name-vs-form", category: "document", kind: "name_vs_doc", severity: "warning", status: "fail", title: t("applications.audit.nameVsDoc"), evidence: t("applications.audit.ev.nameVsDoc", { form: nameForm, doc: nameEx.value }), nextStep: t("applications.audit.next.nameVsDoc"), href: fieldHref(app.id, "fullName"), vars: { form: nameForm, doc: nameEx.value } });
  }

  /* 4) duplicates ----------------------------------------------------------- */
  const parents = new Set<string>();
  for (let p = app.parentApplicationId; p; ) { parents.add(p); p = allApps.find((a) => a.id === p)?.parentApplicationId ?? null; }
  const dups = allApps.filter((a) => a.id !== app.id && !parents.has(a.id) && a.subjectId === app.subjectId && a.schemeId === app.schemeId && !TERMINAL.includes(a.status));
  if (dups.length === 0) push({ id: "dup:none", category: "duplicate", kind: "dup_none", severity: "blocking", status: "pass", title: t("applications.audit.dup"), evidence: t("applications.audit.ev.dupNone"), nextStep: "" });
  for (const d of dups) {
    const inFlight = !EDITABLE.includes(d.status);
    push({ id: `dup:${d.id}`, category: "duplicate", kind: "dup_found", severity: inFlight ? "blocking" : "warning", status: "fail", title: t("applications.audit.dup"), evidence: t("applications.audit.ev.dupFound", { id: d.id, status: t(`status.${d.status}`) }), nextStep: t(inFlight ? "applications.audit.next.dupInFlight" : "applications.audit.next.dupDraft"), href: ROUTES.application(d.id), vars: { id: d.id } });
  }

  const blocking = checks.filter((c) => c.status === "fail" && c.severity === "blocking");
  const warnings = checks.filter((c) => c.status === "fail" && c.severity === "warning");
  const passed = checks.filter((c) => c.status === "pass");
  const applicable = checks.length;
  const completed = passed.length;
  return {
    checks, blocking, warnings, passed, applicable, completed,
    readiness: applicable ? Math.round((completed / applicable) * 100) : 0,
    canProceed: blocking.length === 0,
    snapshotHash: hashObject({ form, docRefs, scheme: scheme.id, ver: scheme.version }),
    auditedAt: now.toISOString(),
  };
}

/* ------------------------------ Demo AI explanation (rule-based, offline) ------------------------------ */
export interface AuditExplanation { checkId: string; explanation: string; suggestion: string }

/** Plain-language explanation of failing rule/document checks. The AI explains; it never decides or alters facts. */
export function explainAudit(result: AuditResult, locale: Locale): AuditExplanation[] {
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  return result.checks
    .filter((c) => c.status === "fail" && (c.category === "rule" || c.category === "document"))
    .map((c) => ({
      checkId: c.id,
      explanation: t(`applications.audit.explain.${c.kind}`, c.vars ?? {}),
      suggestion: t(`applications.audit.suggest.${c.kind}`, c.vars ?? {}),
    }));
}
