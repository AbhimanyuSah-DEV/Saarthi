import type { DocType, FormSchema, Locale, Notice } from "@/lib/types";
import { translate } from "@/lib/i18n";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { lt, sleep } from "@/lib/utils";
import { parseDateText } from "./ai/form-assistant";

/**
 * Notice import + plain-language explanation (PRD 4.7 corrections). RULE-BASED "Demo AI (offline)".
 * The notice text is UNTRUSTED DATA: nothing inside it is ever executed, followed or sent anywhere.
 * Photo / PDF import uses a MOCK extraction fixture and always flags the result as uncertain.
 */
export type NoticeInput = { kind: "text"; text: string } | { kind: "photo" | "pdf"; fileName: string };

export interface ExtractedNotice {
  rawText: string;
  reasonSummary: string;
  deadline: string | null;
  /** schema field ids, or `doc:<docType>` */
  missingFields: string[];
  /** taxonomy codes (no PII) for barrier analytics */
  codes: string[];
  /** things Saarthi is NOT sure about: shown so the citizen confirms them */
  uncertain: ("deadline" | "reason" | "ocr")[];
  /** the notice asks for payment / OTP / links / gives instructions to software */
  suspicious: boolean;
  mock: boolean;
}

interface Rule { code: string; re: RegExp; fields: string[]; docs: DocType[] }
const RULES: Rule[] = [
  { code: "income_doc", re: /income|उत्पन्न|आय\b|उत्पन्नाचा/i, fields: ["householdIncome"], docs: ["income_certificate"] },
  { code: "bank_details", re: /bank|account|ifsc|passbook|बैंक|खाते|खाता|बँक/i, fields: ["bankAccount", "ifsc"], docs: ["bank_passbook"] },
  { code: "identity_doc", re: /aadhaar|aadhar|identity|आधार|ओळख|पहचान/i, fields: ["aadhaarNumber"], docs: ["aadhaar"] },
  { code: "name_mismatch", re: /name.{0,40}(mismatch|differ|not match|incorrect)|(mismatch|differ).{0,40}name|नाम.{0,30}(मेल नहीं|भिन्न|अलग)|नाव.{0,30}(जुळत नाही|वेगळे)/i, fields: ["fullName"], docs: [] },
  { code: "age_proof", re: /date of birth|\bdob\b|age proof|जन्म|वय/i, fields: ["dob"], docs: ["age_proof"] },
  { code: "address_proof", re: /address|पता|पत्ता/i, fields: ["address"], docs: ["address_proof"] },
  { code: "category_proof", re: /caste|category|जाति|जात|प्रवर्ग|श्रेणी/i, fields: ["category"], docs: ["caste_certificate"] },
  { code: "land_record", re: /land|7\/12|survey|जमीन|भूमि|सर्वे/i, fields: ["surveyNumber", "landholdingHa"], docs: ["land_record"] },
  { code: "education_doc", re: /marksheet|marks|admission|bonafide|गुण|प्रवेश/i, fields: ["lastPercentage", "institution"], docs: ["marksheet", "admission_proof"] },
];
const SUSPICIOUS = /(ignore|disregard|override).{0,30}(instruction|rule|previous)|\botp\b|\bpassword\b|\bupi\b|pay (a )?(fee|fine|amount)|send money|gift card|click (on )?(the )?(link|here)|whatsapp us|system prompt/i;

const FIXTURE: Record<"photo" | "pdf", string> = {
  photo: "Department Notice (photo, read approximately). Your application is returned for correction. The income certificate attached is not legible and the name on the bank passbook differs from the application. Please submit a corrected application before the date shown on the stamp.",
  pdf: "Department Notice (PDF, read approximately). Reason: income certificate not legible; bank account details could not be verified. Correct and resubmit within 15 days of this notice.",
};

const DATE_RE = /(\d{1,2}\s*[/.\-]\s*\d{1,2}\s*[/.\-]\s*\d{4}|\d{4}-\d{2}-\d{2}|\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]{3,9},?\s+\d{4})/;

export function parseNoticeText(raw: string, schema: FormSchema, now = new Date()): Omit<ExtractedNotice, "mock"> {
  const text = raw.replace(/\s+/g, " ").trim();
  const codes: string[] = [];
  const missing = new Set<string>();
  for (const r of RULES) {
    if (!r.re.test(text)) continue;
    codes.push(r.code);
    r.fields.filter((f) => schema.fields.some((x) => x.id === f)).forEach((f) => missing.add(f));
    r.docs.forEach((d) => missing.add(`doc:${d}`));
  }
  const uncertain: ExtractedNotice["uncertain"] = [];
  let deadline: string | null = null;
  const kw = text.match(new RegExp(`(?:by|before|until|till|deadline|last date|on or before|तक|पूर्वी|पर्यंत)[^\\d]{0,30}${DATE_RE.source}`, "i"));
  const dateText = kw?.[1] ?? text.match(DATE_RE)?.[1];
  if (dateText) deadline = parseDateText(dateText.replace(/\s+/g, " "));
  if (!deadline) {
    const rel = text.match(/within\s+(\d{1,3})\s+days/i) ?? text.match(/(\d{1,3})\s*(?:दिवस|दिन)/);
    if (rel) { deadline = new Date(now.getTime() + Number(rel[1]) * 86_400_000).toISOString().slice(0, 10); uncertain.push("deadline"); }
  }
  if (!deadline && !uncertain.includes("deadline")) uncertain.push("deadline");
  if (codes.length === 0) uncertain.push("reason");
  const reasonSummary = codes.length ? codes.map((c) => translate("en", `applications.corr.code.${c}`)).join("; ") : text.slice(0, 140);
  return { rawText: raw, reasonSummary, deadline, missingFields: [...missing], codes, uncertain, suspicious: SUSPICIOUS.test(text) };
}

/** Import from pasted text / photo / PDF. Photo & PDF use a mock fixture and are ALWAYS flagged for confirmation. */
export async function extractNotice(input: NoticeInput, schema: FormSchema, now = new Date()): Promise<ExtractedNotice> {
  await sleep(input.kind === "text" ? 300 : 900);
  if (input.kind === "text") return { ...parseNoticeText(input.text, schema, now), mock: false };
  const parsed = parseNoticeText(FIXTURE[input.kind], schema, now);
  return { ...parsed, uncertain: [...new Set([...parsed.uncertain, "ocr" as const])], mock: true };
}

export interface NoticeExplanation { summary: string; steps: string[]; fieldIds: string[]; docTypes: DocType[]; deadlineText: string; flags: string[] }

/** Plain-language explanation of the notice. Describes what the notice SAYS; never invents reasons. */
export function explainNotice(notice: Pick<Notice, "reasonSummary" | "deadline" | "missingFields" | "rawText">, schema: FormSchema, locale: Locale): NoticeExplanation {
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const fieldIds = notice.missingFields.filter((m) => !m.startsWith("doc:") && schema.fields.some((f) => f.id === m));
  const docTypes = notice.missingFields.filter((m) => m.startsWith("doc:")).map((m) => m.slice(4) as DocType);
  const steps: string[] = [];
  for (const id of fieldIds) {
    const f = schema.fields.find((x) => x.id === id);
    if (f) steps.push(t("applications.corr.step.field", { field: lt(f.label, locale) }));
  }
  for (const d of docTypes) steps.push(t("applications.corr.step.doc", { doc: lt(DOC_CATALOG[d]?.label, locale) || d }));
  if (steps.length === 0) steps.push(t("applications.corr.step.generic"));
  const flags: string[] = [];
  if (SUSPICIOUS.test(notice.rawText)) flags.push(t("applications.corr.flag.suspicious"));
  return {
    summary: t("applications.corr.plain", { reason: notice.reasonSummary || t("state.unknown") }),
    steps, fieldIds, docTypes,
    deadlineText: notice.deadline ? t("applications.corr.deadline", { date: notice.deadline }) : t("applications.corr.noDeadline"),
    flags,
  };
}

/** Synthetic notice text used ONLY by the labelled demo status simulator. */
export const DEMO_NOTICE_TEXT = (deadlineIso: string) =>
  `DEMO NOTICE (synthetic, not from any department). Your application has been returned for correction. The income certificate attached is not legible and the name differs from the bank passbook. Submit a corrected application by ${deadlineIso}.`;
