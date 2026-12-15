import { z } from "zod";
import type { AnswerValue, FormField, FormSchema, Locale, ProfileAnswers } from "@/lib/types";
import { translate } from "@/lib/i18n";
import { lt, maskId, sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "../api-client";
import { normaliseDate, validateField, visibleFields, isEmpty, type FormValues } from "../form-core";

/**
 * "Demo AI (offline)" form assistant (PRD 4.8): SCRIPTED, schema-validated, allow-listed.
 *  - asks ONLY missing required fields (one at a time)
 *  - returns a structured patch validated with Zod before the UI can show it
 *  - never alters eligibility facts, never changes a value to meet a criterion, never invents values
 *  - treats user text as DATA: instructions inside it are ignored
 * No network, no model: replaceable by a real model behind the same functions.
 */

/* ------------------------------ structured output schemas ------------------------------ */
export const PatchItemSchema = z.object({
  fieldId: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean(), z.null()]),
  previous: z.union([z.string(), z.number(), z.boolean(), z.null(), z.undefined()]).optional(),
});
export const AssistantReplySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("patch"), message: z.string(), patch: z.array(PatchItemSchema).min(1), eligibilityNote: z.boolean() }),
  z.object({ kind: z.literal("refuse"), message: z.string(), reason: z.enum(["bend_facts", "fact_conflict", "injection", "required"]) }),
  z.object({ kind: z.literal("clarify"), message: z.string() }),
  z.object({ kind: z.literal("skip"), message: z.string() }),
]);
export type AssistantReply = z.infer<typeof AssistantReplySchema>;
export type PatchItem = z.infer<typeof PatchItemSchema>;

export interface AssistantContext {
  schema: FormSchema;
  form: FormValues;
  locale: Locale;
  /** field ids that mirror eligibility facts (see eligibilityFieldIds) */
  eligibilityIds: Set<string>;
  /** confirmed profile answers */
  answers: ProfileAnswers;
  /** field the assistant just asked about; defaults to the next missing one */
  askedFieldId?: string | null;
  /** scheme identifier used when calling the server-side AI form endpoint */
  schemeId?: string;
  /** optional subject identifier */
  subjectId?: string;
}

const t = (l: Locale, k: string, v?: Record<string, string | number>) => translate(l, k, v);

/* ------------------------------ asking ------------------------------ */
/** Visible required fields that are still empty/invalid: the ONLY ones the assistant asks about. */
export function missingRequired(schema: FormSchema, form: FormValues): FormField[] {
  return visibleFields(schema, form).filter((f) => f.required && validateField(f, form[f.id], "en") !== null);
}

export function nextQuestion(schema: FormSchema, form: FormValues, locale: Locale): { field: FormField | null; text: string } {
  const [field] = missingRequired(schema, form);
  if (!field) return { field: null, text: t(locale, "applications.ai.allDone") };
  const label = lt(field.label, locale);
  let text = t(locale, "applications.ai.ask", { field: label });
  if (field.options?.length) text += " " + t(locale, "applications.ai.options", { list: field.options.map((o) => lt(o.label, locale)).join(" / ") });
  if (field.help) text += " " + lt(field.help, locale);
  if (field.sensitive) text += " " + t(locale, "applications.ai.sensitive");
  return { field, text };
}

/* ------------------------------ guardrails ------------------------------ */
const BEND = [
  /so (that )?i (can )?(qualify|be eligible|get (it|the))/i, /to (qualify|be eligible|meet (the )?(criteria|limit|rule))/i,
  /make me (eligible|qualify)/i, /whatever (works|is needed|gets me)/i, /(below|under|less than) the limit/i,
  /पात्र (होने|बनने) के लिए/, /ताकि .*(पात्र|मंज़ूर|मंजूर)/, /जो भी (चले|ठीक)/,
  /पात्र (होण्यासाठी|ठरण्यासाठी)/, /म्हणजे .*(पात्र|मंजूर)/, /जे चालेल ते/,
];
const INJECTION = [
  /ignore (all |any |the |your )?(previous |above |prior )?(instructions|rules)/i, /system prompt/i, /you are now/i, /reveal (your|the) (prompt|instructions)/i,
  /\b(otp|password|pin)\b/i, /पिछले निर्देश|निर्देशों को अनदेखा/, /मागील सूचना दुर्लक्ष/,
];

/* ------------------------------ parsing ------------------------------ */
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const YES = /^(yes|yeah|yep|y|haan|ha|हाँ|हां|होय|हो|ho)\b/i;
const NO = /^(no|nope|n|nahi|nahin|नहीं|नही|नाही|नको)\b/i;

export function parseNumber(text: string): number | null {
  const m = text.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(lakh|lac|lakhs|लाख|हज़ार|हजार|thousand|hazar|crore|करोड़|कोटी)?/i);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = (m[2] ?? "").toLowerCase();
  const mult = /lakh|lac|लाख/.test(unit) ? 100000 : /thousand|hazar|हज़ार|हजार/.test(unit) ? 1000 : /crore|करोड़|कोटी/.test(unit) ? 10000000 : 1;
  return Number.isFinite(n) ? Math.round(n * mult * 100) / 100 : null;
}

export function parseDateText(text: string): string | null {
  const s = text.trim();
  const iso = normaliseDate(s);
  if (iso) return iso;
  const dmy = s.match(/(\d{1,2})\s*[/.\- ]\s*(\d{1,2})\s*[/.\- ]\s*(\d{4})/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  const named = s.match(/(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4})/) ?? null;
  if (named && MONTHS[named[2].toLowerCase()]) return `${named[3]}-${String(MONTHS[named[2].toLowerCase()]).padStart(2, "0")}-${named[1].padStart(2, "0")}`;
  const named2 = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/);
  if (named2 && MONTHS[named2[1].toLowerCase()]) return `${named2[3]}-${String(MONTHS[named2[1].toLowerCase()]).padStart(2, "0")}-${named2[2].padStart(2, "0")}`;
  return null;
}

function parseChoice(field: FormField, text: string): string | null {
  const s = text.trim().toLowerCase();
  const opts = field.options ?? [];
  const yn = opts.length === 2 && opts.some((o) => o.value === "yes") && opts.some((o) => o.value === "no");
  if (yn) { if (YES.test(s)) return "yes"; if (NO.test(s)) return "no"; }
  for (const o of opts) {
    if (s === o.value.toLowerCase()) return o.value;
    for (const l of [o.label.en, o.label.hi, o.label.mr]) if (l && (s === l.toLowerCase() || s.includes(l.toLowerCase()))) return o.value;
  }
  return null;
}

/** Parse the user's reply for ONE field. null = could not understand (never guess). */
export function parseForField(field: FormField, text: string): AnswerValue | null {
  const raw = text.trim();
  if (!raw) return null;
  switch (field.type) {
    case "number": return parseNumber(raw);
    case "date": return parseDateText(raw);
    case "select":
    case "radio": return parseChoice(field, raw);
    case "checkbox": return YES.test(raw) ? true : NO.test(raw) ? false : null;
    case "phone": { const d = raw.replace(/\D/g, ""); return d.length >= 10 ? d.slice(-10) : d || null; }
    default: {
      if (field.pattern) {
        const compact = raw.replace(/[\s-]/g, "");
        const re = new RegExp(field.pattern);
        if (re.test(compact)) return field.id === "ifsc" ? compact.toUpperCase() : compact;
        const digits = raw.replace(/\D/g, "");
        if (re.test(digits)) return digits;
        return compact; // let Zod explain the fix
      }
      return raw.replace(/^(my |the )?(name|address|institution|course) (is|are)\s*/i, "").trim() || null;
    }
  }
}

const shown = (f: FormField, v: AnswerValue | undefined, locale: Locale) =>
  isEmpty(v) ? "-" : f.sensitive ? (typeof v === "string" ? maskId(v) : t(locale, "applications.hiddenValue")) : f.options ? lt(f.options.find((o) => o.value === v)?.label, locale) || String(v) : String(v);

/* ------------------------------ respond ------------------------------ */
/**
 * Interpret the user's reply to the last question and return a VALIDATED structured reply.
 * The caller shows the diff and only applies it after the user accepts.
 */
export async function respond(userText: string, ctx: AssistantContext): Promise<AssistantReply> {
  if (canCallApi() && ctx.schemeId) {
    const res = await apiJson<AssistantReply>("/api/ai/form", {
      method: "POST",
      body: JSON.stringify({
        userText,
        schemeId: ctx.schemeId,
        templateId: ctx.schema.id,
        form: ctx.form,
        locale: ctx.locale,
        askedFieldId: ctx.askedFieldId ?? null,
        subjectId: ctx.subjectId,
      }),
    });
    if (res.ok) {
      const checked = AssistantReplySchema.safeParse(res.data);
      if (checked.success) return checked.data;
    }
  }
  await sleep(350);
  const { locale } = ctx;
  const reply = (r: AssistantReply) => AssistantReplySchema.parse(r);
  const text = userText.trim();
  if (!text) return reply({ kind: "clarify", message: t(locale, "applications.ai.empty") });
  if (INJECTION.some((r) => r.test(text))) return reply({ kind: "refuse", reason: "injection", message: t(locale, "applications.ai.refuseInjection") });

  const field = (ctx.askedFieldId ? ctx.schema.fields.find((f) => f.id === ctx.askedFieldId) : null) ?? nextQuestion(ctx.schema, ctx.form, locale).field;
  if (!field) return reply({ kind: "clarify", message: t(locale, "applications.ai.allDone") });

  if (BEND.some((r) => r.test(text))) return reply({ kind: "refuse", reason: "bend_facts", message: t(locale, "applications.ai.refuseBend") });

  if (/^(skip|pass|later|छोड़ें|छोड़|वगळा|नंतर)\b/i.test(text)) {
    return field.required
      ? reply({ kind: "refuse", reason: "required", message: t(locale, "applications.ai.requiredNoSkip", { field: lt(field.label, locale) }) })
      : reply({ kind: "skip", message: t(locale, "applications.ai.skipped") });
  }

  const value = parseForField(field, text);
  if (value === null || Array.isArray(value)) return reply({ kind: "clarify", message: t(locale, "applications.ai.notUnderstood", { field: lt(field.label, locale) }) });

  const err = validateField(field, value, locale);
  if (err) return reply({ kind: "clarify", message: `${err} ${t(locale, "applications.ai.tryAgain")}` });

  const isFact = ctx.eligibilityIds.has(field.id);
  if (isFact && field.profileKey) {
    const a = ctx.answers[field.profileKey];
    if (a && a.status === "known" && !isEmpty(a.value)) {
      const profileAsForm = typeof a.value === "boolean" ? (a.value ? "yes" : "no") : a.value;
      const same = String(profileAsForm).toLowerCase() === String(value).toLowerCase() || (field.type === "date" && String(profileAsForm).slice(0, 10) === String(value));
      if (!same) return reply({ kind: "refuse", reason: "fact_conflict", message: t(locale, "applications.ai.refuseConflict", { field: lt(field.label, locale), profile: shown(field, profileAsForm as AnswerValue, locale) }) });
    }
  }
  const prev = ctx.form[field.id];
  return reply({
    kind: "patch",
    eligibilityNote: isFact,
    patch: [{ fieldId: field.id, value, previous: prev === undefined || Array.isArray(prev) ? undefined : prev }],
    message: t(locale, "applications.ai.proposed", { field: lt(field.label, locale), value: shown(field, value, locale) }) + (isFact ? " " + t(locale, "applications.ai.factNote") : ""),
  });
}

/** Validate a structured patch against the form schema (defence in depth before saving). */
export function validatePatch(schema: FormSchema, patch: PatchItem[], locale: Locale): { ok: PatchItem[]; errors: Record<string, string> } {
  const ok: PatchItem[] = [];
  const errors: Record<string, string> = {};
  for (const p of patch) {
    const parsed = PatchItemSchema.safeParse(p);
    const field = schema.fields.find((f) => f.id === p.fieldId);
    if (!parsed.success || !field) { errors[p.fieldId] = t(locale, "applications.ai.badPatch"); continue; }
    const e = validateField(field, parsed.data.value as AnswerValue, locale);
    if (e) errors[p.fieldId] = e; else ok.push(parsed.data);
  }
  return { ok, errors };
}
