import { z } from "zod";
import type { Application, AnswerValue, DocType, FormField, FormSchema, Locale, ProfileAnswers, Provenance, Scheme, VaultDocument, RuleNode } from "@/lib/types";
import { translate } from "@/lib/i18n";
import { maskId, lt } from "@/lib/utils";

/**
 * Pure form logic shared by manual mode, AI mode, audit and preview (PRD 4.6: ONE schema, two modes).
 * No stores, no I/O: unit-testable.
 */
export type FormValues = Record<string, AnswerValue>;
export type FieldProvenance = Record<string, Provenance | "ai-proposed" | "manual">;

export const isEmpty = (v: AnswerValue | undefined): boolean =>
  v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0) || (typeof v === "number" && Number.isNaN(v));

export function isVisible(field: FormField, form: FormValues): boolean {
  const c = field.showIf;
  if (!c) return true;
  const v = form[c.field];
  if (c.equals !== undefined) return v === c.equals;
  if (c.in) return c.in.includes(v as AnswerValue);
  return true;
}
export const visibleFields = (schema: FormSchema, form: FormValues): FormField[] => schema.fields.filter((f) => isVisible(f, form));

/* ------------------------------ validation (Zod) ------------------------------ */
const E = (locale: Locale, key: string, vars?: Record<string, string | number>) => translate(locale, key, vars);

function validDate(v: unknown): v is string {
  return typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(new Date(v).getTime());
}

/** Zod schema for ONE field. Optional + empty always passes; present values are always validated. */
export function fieldZod(field: FormField, locale: Locale): z.ZodType {
  const label = lt(field.label, locale);
  const required = E(locale, "applications.err.required", { field: label });
  let inner: z.ZodType;
  switch (field.type) {
    case "number": {
      let n = z.number({ error: E(locale, "applications.err.number", { field: label }) });
      if (field.min !== undefined) n = n.min(field.min, E(locale, "applications.err.min", { field: label, min: field.min }));
      if (field.max !== undefined) n = n.max(field.max, E(locale, "applications.err.max", { field: label, max: field.max }));
      inner = n;
      break;
    }
    case "checkbox":
      inner = field.required ? z.literal(true, { error: E(locale, "applications.err.checkbox") }) : z.boolean();
      break;
    case "date":
      inner = z.string({ error: required }).refine(validDate, E(locale, "applications.err.date", { field: label })).refine(
        (s) => (field.profileKey === "dob" ? new Date(s).getTime() <= Date.now() && new Date(s).getFullYear() >= 1900 : true),
        E(locale, "applications.err.dob"),
      );
      break;
    case "select":
    case "radio": {
      const values = (field.options ?? []).map((o) => o.value);
      inner = z.string({ error: required }).refine((s) => values.includes(s), E(locale, "applications.err.option", { field: label }));
      break;
    }
    default: {
      let s = z.string({ error: required }).trim().min(1, required);
      if (field.pattern) s = s.regex(new RegExp(field.pattern), field.patternMessage ? lt(field.patternMessage, locale) : E(locale, "applications.err.format", { field: label }));
      inner = s;
    }
  }
  if (field.required) return inner;
  return z.preprocess((v) => (isEmpty(v as AnswerValue) ? undefined : v), inner.optional());
}

/** Validate one value; returns the plain-language fix, or null when fine. */
export function validateField(field: FormField, value: AnswerValue | undefined, locale: Locale): string | null {
  const required = E(locale, "applications.err.required", { field: lt(field.label, locale) });
  if (isEmpty(value) && !(field.type === "checkbox" && value === false && !field.required)) {
    return field.required ? (field.type === "checkbox" ? E(locale, "applications.err.checkbox") : required) : null;
  }
  const r = fieldZod(field, locale).safeParse(typeof value === "string" ? value.trim() : value);
  return r.success ? null : (r.error.issues[0]?.message ?? required);
}

/** Zod object schema for the currently visible fields (hidden conditional fields are not validated). */
export function buildZodSchema(schema: FormSchema, form: FormValues, locale: Locale = "en") {
  const shape: Record<string, z.ZodType> = {};
  for (const f of visibleFields(schema, form)) shape[f.id] = fieldZod(f, locale);
  return z.object(shape);
}

export function validateForm(schema: FormSchema, form: FormValues, locale: Locale): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const f of visibleFields(schema, form)) {
    const msg = validateField(f, form[f.id], locale);
    if (msg) errors[f.id] = msg;
  }
  return errors;
}

export interface FormProgress { done: number; total: number; pct: number; missing: FormField[] }
/** Progress = valid required visible fields / required visible fields. */
export function formProgress(schema: FormSchema, form: FormValues): FormProgress {
  const req = visibleFields(schema, form).filter((f) => f.required);
  const missing = req.filter((f) => validateField(f, form[f.id], "en") !== null);
  const done = req.length - missing.length;
  return { done, total: req.length, pct: req.length ? Math.round((done / req.length) * 100) : 100, missing };
}

/* ------------------------------ eligibility facts ------------------------------ */
function ruleFields(node: RuleNode, out: Set<string>) {
  if (node.kind === "condition") out.add(node.field === "age" ? "dob" : node.field);
  else node.items.forEach((i) => ruleFields(i, out));
}
/** Form field ids that carry an eligibility fact (mapped by profileKey). The AI may never rewrite these. */
export function eligibilityFieldIds(schema: FormSchema, scheme: Pick<Scheme, "rules">): Set<string> {
  const keys = new Set<string>();
  ruleFields(scheme.rules, keys);
  return new Set(schema.fields.filter((f) => f.profileKey && keys.has(f.profileKey)).map((f) => f.id));
}

/* ------------------------------ prefill ------------------------------ */
export function normaliseDate(v: string): string | null {
  const iso = v.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const dmy = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return null;
}

/** Profile answer value -> form value of this field's type; undefined when it does not fit. */
export function fromProfileValue(field: FormField, v: AnswerValue): AnswerValue | undefined {
  if (v === null || v === "" || field.type === "checkbox") return undefined;
  if (field.type === "radio" || field.type === "select") {
    const asStr = typeof v === "boolean" ? (v ? "yes" : "no") : String(v);
    return field.options?.some((o) => o.value === asStr) ? asStr : undefined;
  }
  if (field.type === "number") {
    const n = typeof v === "number" ? v : Number(v);
    return Number.isFinite(n) ? n : undefined;
  }
  if (field.type === "date") return typeof v === "string" ? normaliseDate(v) ?? undefined : undefined;
  if (field.type === "phone") {
    const d = String(v).replace(/\D/g, "");
    return d.length >= 10 ? d.slice(-10) : undefined;
  }
  return typeof v === "string" ? v : String(v);
}

/** Inverse mapping for comparing a form value with the profile fact it mirrors. */
export function toComparable(field: FormField, v: AnswerValue | undefined): string {
  if (isEmpty(v)) return "";
  if (field.type === "radio" || field.type === "select") return String(v);
  if (typeof v === "boolean") return v ? "yes" : "no";
  return String(v).trim().toLowerCase();
}

/** Which extracted-field key feeds which form field (doc type -> extraction key). */
const EXTRACT_MAP: Record<string, { doc: DocType[]; key: string }> = {
  fullName: { doc: ["aadhaar"], key: "fullName" },
  dob: { doc: ["age_proof", "aadhaar"], key: "dob" },
  address: { doc: ["address_proof", "aadhaar"], key: "address" },
  aadhaarNumber: { doc: ["aadhaar"], key: "idNumber" },
  bankAccount: { doc: ["bank_passbook"], key: "accountNumber" },
  ifsc: { doc: ["bank_passbook"], key: "ifsc" },
  surveyNumber: { doc: ["land_record"], key: "surveyNumber" },
  institution: { doc: ["admission_proof"], key: "institution" },
  course: { doc: ["admission_proof"], key: "course" },
  lastPercentage: { doc: ["marksheet"], key: "percentage" },
  householdIncome: { doc: ["income_certificate"], key: "annualIncome" },
};

export interface Prefill { form: FormValues; provenance: FieldProvenance; fromProfile: string[]; fromDocuments: string[] }

/**
 * Prefill from the CONFIRMED profile first (known answers only: unknown/skipped never become values),
 * then from reviewed/confirmed extracted document fields. Provenance is recorded per field.
 */
export function computePrefill(schema: FormSchema, answers: ProfileAnswers, docs: VaultDocument[]): Prefill {
  const form: FormValues = {};
  const provenance: FieldProvenance = {};
  const fromProfile: string[] = [];
  const fromDocuments: string[] = [];
  for (const f of schema.fields) {
    const a = f.profileKey ? answers[f.profileKey] : undefined;
    if (a && a.status === "known") {
      const v = fromProfileValue(f, a.value);
      if (v !== undefined) { form[f.id] = v; provenance[f.id] = a.provenance; fromProfile.push(f.id); continue; }
    }
    const m = EXTRACT_MAP[f.id];
    if (!m) continue;
    for (const type of m.doc) {
      const doc = docs.find((d) => d.type === type && d.status !== "expired" && d.status !== "missing");
      const ver = doc?.versions.find((v) => v.id === doc.currentVersionId);
      const ef = ver?.extraction.find((e) => e.key === m.key);
      if (!ver || !ef || (ver.reviewStatus !== "reviewed" && !ef.confirmed)) continue;
      if (/[xX*•]/.test(ef.value)) continue; // masked extraction can never prefill
      const raw: AnswerValue = f.type === "number" ? Number(ef.value.replace(/[^\d.]/g, "")) : f.type === "text" ? ef.value.replace(/\s+/g, f.sensitive ? "" : " ") : ef.value;
      const v = fromProfileValue(f, raw);
      if (v !== undefined && validateField(f, v, "en") === null) { form[f.id] = v; provenance[f.id] = "extracted"; fromDocuments.push(f.id); break; }
    }
  }
  return { form, provenance, fromProfile, fromDocuments };
}

/* ------------------------------ display ------------------------------ */
export function optionLabel(field: FormField, value: AnswerValue | undefined, locale: Locale): string {
  const o = field.options?.find((x) => x.value === value);
  return o ? lt(o.label, locale) : String(value ?? "");
}

/** Human-readable value. Sensitive values are masked unless `reveal` is true (read-aloud never reveals). */
export function displayValue(field: FormField, value: AnswerValue | undefined, locale: Locale, opts: { reveal?: boolean } = {}): string {
  if (isEmpty(value) && value !== false) return "";
  if (field.type === "checkbox") return value ? translate(locale, "act.yes") : translate(locale, "act.no");
  if (field.type === "radio" || field.type === "select") return field.sensitive && !opts.reveal ? translate(locale, "applications.hiddenValue") : optionLabel(field, value, locale);
  const s = String(value);
  if (field.sensitive && !opts.reveal) return maskId(s);
  return s;
}

/* ------------------------------ duplicate guard ------------------------------ */

const EDITABLE_STATUSES = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];
const PENDING_STATUSES = ["handoff_pending", "submission_pending"];
const REAPPLY_OK = ["rejected", "withdrawn", "closed"];

export type StartGuard =
  | { kind: "none" }
  | { kind: "resume"; app: Application }
  | { kind: "block"; reason: "pending_submission" | "in_flight" | "benefit_active"; app: Application };

/**
 * Duplicate guard for starting an application for (subject, scheme):
 *  - an editable draft exists -> RESUME it (never create a second draft)
 *  - a submission is pending / uncertain -> BLOCK (a retry could create a duplicate)
 *  - already in flight at the department -> BLOCK with explanation
 *  - approved / benefit running -> BLOCK (not a re-application; use renewal / tracking)
 *  - rejected / withdrawn / closed -> a fresh application is allowed
 */
export function guardStart(apps: Application[], subjectId: string, schemeId: string): StartGuard {
  const mine = apps.filter((a) => a.subjectId === subjectId && a.schemeId === schemeId);
  const editable = mine.find((a) => EDITABLE_STATUSES.includes(a.status));
  if (editable) return { kind: "resume", app: editable };
  const pending = mine.find((a) => PENDING_STATUSES.includes(a.status));
  if (pending) return { kind: "block", reason: "pending_submission", app: pending };
  const active = mine.find((a) => !REAPPLY_OK.includes(a.status));
  if (active) return { kind: "block", reason: ["approved", "disbursement_pending", "benefit_received"].includes(active.status) ? "benefit_active" : "in_flight", app: active };
  return { kind: "none" };
}
