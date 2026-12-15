import type { DocType, ExtractedField, ProfileAnswers } from "./types";
import { DOC_CATALOG } from "../data/documents.catalog";
import { answerValue } from "./profile-fields";
import { maskId } from "./utils";

/**
 * Pure document analysis helpers used by services/documents.ts (and unit-tested):
 * classification by filename, name/DOB/address comparison, blur metric, explicit-expiry parsing,
 * deterministic extraction fixtures. Nothing here reads real document content (no OCR in the demo).
 */

/* ---------------- classification ---------------- */
const KEYWORDS: [DocType, RegExp][] = [
  ["aadhaar", /a?adh?a+r|\buid\b|आधार/i],
  ["bank_passbook", /passbook|bank|cheque|ifsc|पासबुक|बैंक|बँक/i],
  ["income_certificate", /income|उत्पन्न|आय प्र|tehsil|aay/i],
  ["caste_certificate", /caste|jaat|jati|जात|जाति/i],
  ["disability_certificate", /disab|udid|divyang|दिव्यांग|handicap/i],
  ["land_record", /7[-_ ]?12|satbara|8a|land|bhulekh|उतारा|जमीन|भूमि/i],
  ["ration_card", /ration|राशन|रेशन/i],
  ["bpl_card", /bpl|priority[-_ ]?household/i],
  ["marksheet", /mark[-_ ]?sheet|marks|result|hsc|ssc|grade[-_ ]?card|गुणपत्र|अंकतालिका/i],
  ["admission_proof", /admission|bonafide|bonafied|fee[-_ ]?receipt|प्रवेश/i],
  ["domicile", /domicile|nivas|adhiwas|अधिवास/i],
  ["death_certificate", /death|mrityu|मृत्यू|मृत्यु/i],
  ["birth_certificate", /birth|janm|जन्म/i],
  ["age_proof", /age[-_ ]?proof|\bdob\b|leaving/i],
  ["address_proof", /address|electricity|light[-_ ]?bill|voter|utility|पता|पत्ता/i],
  ["photo", /photo|passport|selfie|portrait|फोटो|फ़ोटो/i],
];

export interface Classification { type: DocType; confidence: number; method: "filename" | "fallback" }

/** Filename keywords first, then a deterministic fallback (stable for the same content hash). */
export function classifyDocument(fileName: string, hash: string, hint: DocType[] = []): Classification {
  const base = fileName.replace(/\.[^.]+$/, "");
  for (const [type, re] of KEYWORDS) if (re.test(base)) return { type, confidence: 0.9, method: "filename" };
  if (hint.length) {
    const n = parseInt(hash.slice(0, 6), 16);
    return { type: hint[(Number.isFinite(n) ? n : 0) % hint.length], confidence: 0.4, method: "fallback" };
  }
  return { type: "other", confidence: 0.4, method: "fallback" };
}

/* ---------------- dates ---------------- */
/** Accepts YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, DD.MM.YYYY; returns ISO date or null. */
export function normDate(s: string | undefined | null): string | null {
  if (!s) return null;
  const t = s.trim();
  let y: number, m: number, d: number;
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t);
  if (r) { y = +r[1]; m = +r[2]; d = +r[3]; }
  else {
    r = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t);
    if (!r) return null;
    d = +r[1]; m = +r[2]; y = +r[3];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Expiry is taken ONLY from an explicit date in the file name ("valid-till-2027-03-31"). Never inferred. */
export function parseExplicitExpiry(fileName: string): string | null {
  const m = /(?:valid(?:ity)?[-_ ]?(?:till|upto|until|to)|expir(?:y|es|ed)?|exp)[-_ ]?(\d{4}-\d{2}-\d{2}|\d{2}-\d{2}-\d{4})/i.exec(fileName);
  return m ? normDate(m[1]) : null;
}

export type ExpiryState = "none" | "valid" | "expiring" | "expired";
export const EXPIRING_DAYS = 30;
export function expiryState(expiresAt: string | null | undefined, now = new Date()): ExpiryState {
  if (!expiresAt) return "none";
  const t = new Date(expiresAt).getTime();
  if (Number.isNaN(t)) return "none";
  // valid through the end of the stated day
  const end = t + 86_400_000;
  if (end <= now.getTime()) return "expired";
  return t - now.getTime() <= EXPIRING_DAYS * 86_400_000 ? "expiring" : "valid";
}

/* ---------------- comparison with the profile ---------------- */
export function normText(s: string): string {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9ऀ-ॿ\s]/g, " ").replace(/\s+/g, " ").trim();
}

/** Names match when they are equal after normalisation, ignoring word order. */
export function namesMatch(a: string, b: string): boolean {
  const x = normText(a), y = normText(b);
  if (!x || !y) return true; // nothing to compare
  if (x === y) return true;
  return x.split(" ").sort().join(" ") === y.split(" ").sort().join(" ");
}

export function addressesMatch(a: string, b: string): boolean {
  const ta = new Set(normText(a).split(" ").filter((w) => w.length >= 3));
  const tb = new Set(normText(b).split(" ").filter((w) => w.length >= 3));
  if (!ta.size || !tb.size) return true;
  let hit = 0;
  for (const w of ta) if (tb.has(w)) hit++;
  return hit / Math.min(ta.size, tb.size) >= 0.5;
}

export interface ProfileFacts {
  fullName?: string; dob?: string; address?: string; annualIncome?: number; category?: string; disabilityPercent?: string; institution?: string;
}
export function factsFromAnswers(a: ProfileAnswers): ProfileFacts {
  const s = (k: string) => { const v = answerValue(a, k); return typeof v === "string" && v.trim() ? v.trim() : undefined; };
  const n = (k: string) => { const v = answerValue(a, k); return typeof v === "number" ? v : undefined; };
  const dp = answerValue(a, "disabilityPercent");
  return {
    fullName: s("fullName"), dob: normDate(s("dob")) ?? undefined, address: s("address"),
    annualIncome: n("householdIncome"), category: s("category"), institution: s("institution"),
    disabilityPercent: typeof dp === "number" || typeof dp === "string" ? String(dp) : undefined,
  };
}

export interface Mismatch { code: "name_mismatch" | "dob_mismatch" | "address_mismatch"; field: string; docValue: string; profileValue: string }
/** Compares extracted values with the active profile. Only fields present on BOTH sides are compared. */
export function findMismatches(fields: ExtractedField[], facts: ProfileFacts): Mismatch[] {
  const out: Mismatch[] = [];
  const get = (k: string) => fields.find((f) => f.key === k && f.value.trim() && !f.masked)?.value.trim();
  const name = get("fullName");
  if (name && facts.fullName && !namesMatch(name, facts.fullName)) out.push({ code: "name_mismatch", field: "fullName", docValue: name, profileValue: facts.fullName });
  const dob = normDate(get("dob"));
  if (dob && facts.dob && dob !== facts.dob) out.push({ code: "dob_mismatch", field: "dob", docValue: dob, profileValue: facts.dob });
  const addr = get("address");
  if (addr && facts.address && !addressesMatch(addr, facts.address)) out.push({ code: "address_mismatch", field: "address", docValue: addr, profileValue: facts.address });
  return out;
}

/** A believable but DIFFERENT spelling of a name (Patil -> Patel) for the deliberate mismatch demo. */
export function nameVariant(name: string): string {
  const parts = name.trim().split(/\s+/);
  const last = parts[parts.length - 1] ?? "";
  const map: Record<string, string> = { i: "e", e: "i", a: "e", o: "a", u: "o" };
  let idx = -1;
  for (let i = last.length - 1; i >= 0; i--) if (map[last[i].toLowerCase()]) { idx = i; break; }
  if (idx < 0) { parts[parts.length - 1] = `${last}e`; return parts.join(" "); }
  const ch = last[idx];
  const rep = map[ch.toLowerCase()];
  parts[parts.length - 1] = last.slice(0, idx) + (ch === ch.toUpperCase() ? rep.toUpperCase() : rep) + last.slice(idx + 1);
  return parts.join(" ");
}

/* ---------------- blur ---------------- */
/** Below this Laplacian variance (256px greyscale) an image is flagged as blurry. */
export const BLUR_VARIANCE_THRESHOLD = 80;
export const MIN_SHORT_SIDE_PX = 480;

export function toGray(rgba: ArrayLike<number>, w: number, h: number): Float32Array {
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
  return g;
}

/** Variance of the 4-neighbour Laplacian. Low value = few sharp edges = blurry. */
export function laplacianVariance(gray: ArrayLike<number>, w: number, h: number): number {
  if (w < 3 || h < 3) return 0;
  let sum = 0, sumSq = 0, n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      sum += v; sumSq += v * v; n++;
    }
  }
  const mean = sum / n;
  return sumSq / n - mean * mean;
}

/* ---------------- extraction fixtures ---------------- */
export const FIELD_LABEL_EN: Record<string, string> = {
  fullName: "Full name", dob: "Date of birth", idNumber: "ID number", address: "Address", annualIncome: "Annual income",
  issueDate: "Issue date", validTill: "Valid till", accountNumber: "Account number", ifsc: "IFSC", category: "Category",
  disabilityPercent: "Disability %", surveyNumber: "Survey number", area: "Area", cardNumber: "Card number", cardType: "Card type",
  percentage: "Percentage", year: "Year", institution: "Institution", course: "Course",
};
const MASKED_KEYS = new Set(["idNumber", "accountNumber"]);
const isMaskedKey = (key: string) => MASKED_KEYS.has(key);

function digitsFromHash(hash: string, len: number): string {
  let out = "";
  for (let i = 0; out.length < len; i++) out += String(parseInt(hash[(i * 2) % hash.length] + hash[(i * 2 + 1) % hash.length], 16) % 10);
  return out;
}
const confFor = (hash: string, key: string, base: number, span: number) => {
  const n = parseInt(hash.slice(0, 8) || "0", 16) + key.length * 7 + key.charCodeAt(0);
  return Math.round((base + ((n % 100) / 100) * span) * 100) / 100;
};
export const CONFIRM_BELOW = 0.85;

/**
 * Synthetic extraction (demo): values come from the profile or fixture overrides, NEVER from real OCR.
 * Identity/bank numbers are stored MASKED ONLY. Unknown values stay empty + need confirmation.
 */
export function buildExtraction(type: DocType, facts: ProfileFacts, hash: string, overrides: Record<string, string> = {}): ExtractedField[] {
  const out: ExtractedField[] = [];
  const keys = [...DOC_CATALOG[type].fields];
  if (overrides.validTill && !keys.includes("validTill")) keys.push("validTill");
  for (const key of keys) {
    const label = FIELD_LABEL_EN[key] ?? key;
    if (isMaskedKey(key)) {
      const raw = overrides[key] ?? digitsFromHash(hash, key === "idNumber" ? 12 : 11);
      out.push({ key, label, value: maskId(raw), confidence: confFor(hash, key, 0.88, 0.1), masked: true });
      continue;
    }
    if (key === "validTill" && !overrides.validTill) continue; // explicit expiry only
    const derived: Record<string, string | undefined> = {
      fullName: facts.fullName, dob: facts.dob, address: facts.address, category: facts.category, institution: facts.institution,
      disabilityPercent: facts.disabilityPercent, annualIncome: facts.annualIncome !== undefined ? String(facts.annualIncome) : undefined,
    };
    const value = (overrides[key] ?? derived[key] ?? "").trim();
    if (!value) { out.push({ key, label, value: "", confidence: 0.3, needsConfirmation: true }); continue; }
    const confidence = overrides[key] !== undefined ? confFor(hash, key, 0.9, 0.08) : confFor(hash, key, 0.74, 0.22);
    out.push({ key, label, value, confidence, needsConfirmation: confidence < CONFIRM_BELOW });
  }
  return out;
}

/** Pages expected for a document type when it is a PDF (heuristic missing-page check). */
export const EXPECTED_PDF_PAGES: Partial<Record<DocType, number>> = { land_record: 2 };
