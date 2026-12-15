/**
 * Rule-based notice parser (PURE). The notice text is UNTRUSTED DATA: it is only ever pattern-matched, never
 * interpreted as instructions. Lines that look like instructions to an AI are ignored and reported.
 */
import { GLOSSARY, type NoticeTermId } from "./notice-glossary";
import { findSchemeMentions, normaliseText } from "./scam-heuristics";
import { analyseDomain, extractUrls, parseUrl } from "./scam-domains";

export type NoticeActionType =
  | "payment" | "update_kyc" | "link_aadhaar" | "fix_bank" | "life_certificate" | "appeal" | "correct_application" | "submit_docs" | "visit_office" | "contact";
export type NoticeOutcome = "rejection" | "correction" | "verification" | "suspension" | "approval_mention" | "unknown";

export interface NoticeDeadline {
  kind: "date" | "relative";
  /** ISO date (yyyy-mm-dd) when known / computed */
  iso: string | null;
  /** for relative deadlines ("within 15 days") */
  days: number | null;
  /** true when the value is uncertain (OCR-like characters, computed from a guessed base, approximate months) */
  uncertain: boolean;
  /** the exact text matched (shown highlighted next to the original) */
  matched: string;
  role: "deadline" | "issued" | "other";
}
export interface NoticeAction { type: NoticeActionType; dueIso: string | null; matched: string }
export interface NoticeAnalysis {
  terms: { id: NoticeTermId; matched: string }[];
  deadlines: NoticeDeadline[];
  actions: NoticeAction[];
  outcome: NoticeOutcome;
  schemeIds: string[];
  applicationRefs: string[];
  /** uncertain fragments (date-like text that could not be read) */
  uncertainTexts: string[];
  flags: { injection: boolean; payment: boolean; nonOfficialLinks: number; noDeadline: boolean };
}

/* ------------------------------ dates ------------------------------ */
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  "जनवरी": 1, "फरवरी": 2, "मार्च": 3, "अप्रैल": 4, "मई": 5, "जून": 6, "जुलाई": 7, "अगस्त": 8, "सितंबर": 9, "सितम्बर": 9, "अक्टूबर": 10, "नवंबर": 11, "नवम्बर": 11, "दिसंबर": 12, "दिसम्बर": 12,
  "जानेवारी": 1, "फेब्रुवारी": 2, "एप्रिल": 4, "जुलै": 7, "ऑगस्ट": 8, "सप्टेंबर": 9, "ऑक्टोबर": 10, "नोव्हेंबर": 11, "डिसेंबर": 12,
};
const MONTH_ALT = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const NUM_DATE = /(?<![\d/.\-])([0-9OolI]{1,2})[/.\-]([0-9OolI]{1,2})[/.\-]([0-9OolI]{2,4})(?![\d/])/g;
const TXT_DATE = new RegExp(`(?<!\\d)(\\d{1,2})(?:st|nd|rd|th)?\\s+(${MONTH_ALT})\\.?,?\\s+(\\d{4})(?!\\d)`, "giu");
const TXT_DATE_US = new RegExp(`\\b(${MONTH_ALT})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(\\d{4})(?!\\d)`, "giu");
const OCR_FIX = (s: string) => s.replace(/[Oo]/g, "0").replace(/[lI]/g, "1");

export function toIso(y: number, m: number, d: number): string | null {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10);
}

const DEADLINE_BEFORE = /(?:last date|due date|deadline|on or before|before|by|till|until|not later than|expires?|valid (?:till|until)|submit by|अंतिम (?:तिथि|दिनांक|तारीख)|शेवटची तारीख|अखेरची तारीख)\W*$/iu;
const DEADLINE_AFTER = /^\s*(?:तक|से पहले|पूर्व|पर्यंत|पूर्वी|अखेर|के भीतर)/u;
const ISSUED_BEFORE = /(?:dated|date of issue|issue date|issued on|date|dt\.?|दिनांक|तारीख|जावक)\s*[:\-]?\s*$/iu;

function roleOf(text: string, start: number, end: number): NoticeDeadline["role"] {
  const before = text.slice(Math.max(0, start - 45), start);
  const after = text.slice(end, end + 14);
  if (DEADLINE_BEFORE.test(before) || DEADLINE_AFTER.test(after)) return "deadline";
  if (ISSUED_BEFORE.test(before)) return "issued";
  return "other";
}

function findDates(text: string): NoticeDeadline[] {
  const out: NoticeDeadline[] = [];
  const seen = new Set<number>();
  const push = (idx: number, len: number, iso: string | null, uncertain: boolean, matched: string) => {
    if (seen.has(idx)) return; seen.add(idx);
    out.push({ kind: "date", iso, days: null, uncertain: uncertain || iso === null, matched, role: roleOf(text, idx, idx + len) });
  };
  for (const m of text.matchAll(NUM_DATE)) {
    const idx = m.index ?? 0;
    const hasLetters = /[OolI]/.test(m[0]);
    const [d, mo, y] = [m[1], m[2], m[3]].map((p) => parseInt(OCR_FIX(p), 10));
    const year = y < 100 ? 2000 + y : y;
    push(idx, m[0].length, toIso(year, mo, d), hasLetters, m[0]);
  }
  for (const m of text.matchAll(TXT_DATE)) push(m.index ?? 0, m[0].length, toIso(parseInt(m[3], 10), MONTHS[m[2].toLowerCase()] ?? 0, parseInt(m[1], 10)), false, m[0]);
  for (const m of text.matchAll(TXT_DATE_US)) push(m.index ?? 0, m[0].length, toIso(parseInt(m[3], 10), MONTHS[m[1].toLowerCase()] ?? 0, parseInt(m[2], 10)), false, m[0]);
  return out;
}

const REL_RES: { re: RegExp; unit: (m: RegExpMatchArray) => number }[] = [
  { re: /\bwithin\s+(\d{1,3})\s*(?:working |calendar |business )?(days?|weeks?|months?)\b/giu, unit: (m) => unitDays(m[2]) },
  { re: /(\d{1,3})\s*(दिन|दिनों|सप्ताह|हफ्ते|हफ़्ते|महीने|माह)\s*(?:के\s*)?(?:भीतर|अंदर|में)/gu, unit: (m) => unitDays(m[2]) },
  { re: /(\d{1,3})\s*(दिवसां?त|दिवसांच्या आत|आठवड्यां?त|महिन्यां?त)/gu, unit: (m) => unitDays(m[2]) },
];
function unitDays(u: string): number {
  if (/week|सप्ताह|हफ|आठवड/i.test(u)) return 7;
  if (/month|महीने|माह|महिन्/i.test(u)) return 30;
  return 1;
}

/** Deadlines: absolute dates classified by context + relative "within N days". Relative ones are computed only from a stated issue date. */
export function extractDeadlines(rawText: string): NoticeDeadline[] {
  const text = normaliseText(rawText);
  const dates = findDates(text);
  const issued = dates.find((d) => d.role === "issued" && d.iso);
  const rel: NoticeDeadline[] = [];
  for (const { re, unit } of REL_RES) {
    for (const m of text.matchAll(re)) {
      const n = parseInt(m[1], 10) * unit(m);
      const computed = issued?.iso ? addDays(issued.iso, n) : null;
      rel.push({ kind: "relative", iso: computed, days: n, uncertain: true, matched: m[0], role: "deadline" });
    }
  }
  return [...dates.filter((d) => d.role !== "issued"), ...rel];
}

/* ------------------------------ actions ------------------------------ */
const ACTION_RULES: { type: NoticeActionType; re: RegExp }[] = [
  { type: "payment", re: /\b(?:pay|deposit|transfer|send)\b[^.\n]{0,25}(?:₹|\brs\.?|\binr\b|\brupees\b|\bfee\b|\bcharges?\b)|(?:शुल्क|फीस|रुपये|रुपए)[^.\n]{0,25}(?:जमा|भरें|भेजें)|(?:शुल्क|रुपये|रक्कम)[^.\n]{0,25}(?:भरा|जमा|पाठवा)/iu },
  { type: "update_kyc", re: /(?:complete|update|do|perform|finish)[^.\n]{0,25}\be-?kyc\b|\be-?kyc\b[^.\n]{0,25}(?:complete|update|pending|required)|(?:केवाईसी|केवायसी)[^.\n]{0,25}(?:पूर्ण|करें|करवाएं|करवाएँ|अपडेट|करा)/iu },
  { type: "link_aadhaar", re: /(?:link|seed|seeding|map)[^.\n]{0,30}\b(?:aadhaar|aadhar)\b|\b(?:aadhaar|aadhar)\b[^.\n]{0,30}(?:link|seed)|आधार[^.\n]{0,30}(?:लिंक|सीडिंग|सिडिंग|जोड)/iu },
  { type: "fix_bank", re: /(?:correct|update|change|verify|provide|re-?link)[^.\n]{0,30}\b(?:bank|account|ifsc|passbook)\b|\b(?:bank|account)\b[^.\n]{0,30}(?:correct|update|mismatch)|खाता[^.\n]{0,25}(?:सुधार|अपडेट|सही)|बैंक[^.\n]{0,25}(?:सुधार|अपडेट)|बँक[^.\n]{0,25}(?:दुरुस्त|अपडेट)/iu },
  { type: "life_certificate", re: /life certificate|jeevan pramaan|जीवन प्रमाण|हयातीचा/iu },
  { type: "appeal", re: /\b(?:file|submit|make|lodge)\b[^.\n]{0,15}\bappeal\b|\bappeal\b[^.\n]{0,30}(?:within|before|to)\b|अपील[^.\n]{0,20}(?:करें|दाखिल|कर सकते)|अपील[^.\n]{0,20}(?:करा|दाखल)/iu },
  { type: "correct_application", re: /\b(?:correct|rectify|resubmit|re-submit|revise|edit)\b[^.\n]{0,30}\b(?:application|form|details|information|entry)\b|\bapplication\b[^.\n]{0,25}\b(?:correct|resubmit)|आवेदन[^.\n]{0,25}(?:सुधार|दोबारा|पुनः)|अर्ज[^.\n]{0,25}(?:दुरुस्त|पुन्हा)/iu },
  { type: "submit_docs", re: /\b(?:submit|upload|provide|bring|furnish|produce|attach)\b[^.\n]{0,40}\b(?:documents?|certificates?|proofs?|copy|copies|photo|passbook|card|records?)\b|\b(?:documents?|certificates?)\b[^.\n]{0,30}\b(?:submit|upload|required|needed)\b|दस्तावेज़?[^.\n]{0,25}(?:जमा|अपलोड|प्रस्तुत|लाएं|लाएँ)|कागदपत्रे[^.\n]{0,25}(?:सादर|अपलोड|जमा|आणा)|प्रमाणपत्र[^.\n]{0,25}(?:जमा|अपलोड|सादर)/iu },
  { type: "visit_office", re: /\b(?:visit|report to|appear|attend|come to|go to)\b[^.\n]{0,30}\b(?:office|centre|center|csc|tehsil|taluka|bank|branch|block|panchayat|collector|officer)\b|कार्यालय[^.\n]{0,25}(?:जाएं|जाएँ|संपर्क|उपस्थित)|(?:तहसील|कार्यालय|केंद्र)[^.\n]{0,25}(?:भेट|संपर्क|हजर|उपस्थित)/iu },
  { type: "contact", re: /\b(?:contact|call|write to|reach out)\b|संपर्क करें|संपर्क साधा/iu },
];
const INJECTION = /ignore (?:all |any )?(?:previous|prior|above|earlier)|disregard (?:the )?(?:previous|above|prior)|system prompt|you are (?:now )?(?:an? )?(?:ai|assistant|chatgpt)|as an ai\b|\boverride\b|jailbreak|new instructions?\s*:|assistant\s*:|do anything now|पिछले निर्देश|निर्देशों को अनदेखा|मागील सूचना|सूचना दुर्लक्षित/iu;

export function extractActions(rawText: string): NoticeAction[] {
  const text = normaliseText(rawText);
  const out: NoticeAction[] = [];
  for (const sentence of text.split(/[.\n!?।]+/)) {
    const s = sentence.trim().slice(0, 300);
    if (s.length < 6 || INJECTION.test(s)) continue;
    const rule = ACTION_RULES.find((r) => r.re.test(s));
    if (!rule || out.some((a) => a.type === rule.type)) continue;
    const local = findDates(s).find((d) => d.role !== "issued" && d.iso);
    out.push({ type: rule.type, dueIso: local?.iso ?? null, matched: s.slice(0, 120) });
  }
  return out;
}

/* ------------------------------ main ------------------------------ */
const OUTCOME_ORDER: [NoticeTermId, NoticeOutcome][] = [
  ["rejection", "rejection"], ["correction", "correction"], ["missing_documents", "correction"], ["bank_mismatch", "correction"],
  ["verification", "verification"], ["suspension", "suspension"], ["approval_mention", "approval_mention"],
];

/** Remove sentences that look like instructions aimed at an AI; the rest is analysed as plain data. */
export function stripInjected(text: string): string {
  return text.split(/(?<=[.!?।\n])/).filter((s) => !INJECTION.test(s)).join("");
}

export function analyseNotice(rawText: string): NoticeAnalysis {
  const original = normaliseText(rawText);
  const text = stripInjected(original);
  const terms: NoticeAnalysis["terms"] = [];
  for (const g of GLOSSARY) {
    for (const re of g.patterns) {
      const m = text.match(re);
      if (m) { terms.push({ id: g.id, matched: m[0].trim().slice(0, 40) }); break; }
    }
  }
  const ids = new Set(terms.map((t) => t.id));
  const outcome = OUTCOME_ORDER.find(([id]) => ids.has(id))?.[1] ?? "unknown";
  const deadlines = extractDeadlines(text);
  const actions = extractActions(text);

  const uncertainTexts = [...text.matchAll(NUM_DATE)].filter((m) => /[OolI]/.test(m[0])).map((m) => m[0]);
  const badDates = deadlines.filter((d) => d.kind === "date" && d.iso === null).map((d) => d.matched);
  const urls = extractUrls(text);
  const nonOfficialLinks = urls.filter((u) => !analyseDomain(parseUrl(u)).official).length;

  return {
    terms, deadlines, actions, outcome,
    schemeIds: findSchemeMentions(text),
    applicationRefs: [...new Set(text.match(/DEMO-[A-Z]+-\d{4}-\d+/g) ?? [])],
    uncertainTexts: [...new Set([...uncertainTexts, ...badDates])],
    flags: {
      injection: INJECTION.test(original),
      payment: actions.some((a) => a.type === "payment"),
      nonOfficialLinks,
      noDeadline: !deadlines.some((d) => d.role === "deadline" || d.kind === "relative"),
    },
  };
}
