/**
 * Pure spoken/typed answer parsers for en / hi / mr (PDF §12: STT -> editable transcript -> structured value).
 * No I/O, no React. Every parser is forgiving of code-mixing (people say "twenty hazaar") and returns `null`
 * when it cannot be sure: callers then ask the user to correct the transcript or use the buttons.
 */

/* ------------------------------ normalisation ------------------------------ */

/** Lower-case, Devanagari digits -> ASCII, drop nukta, unify chandrabindu/anusvara, remove apostrophes and thousands commas. */
export function norm(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[‌‍]/g, "")
    .replace(/़/g, "")
    .replace(/ँ/g, "ं")
    .toLowerCase()
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966))
    .replace(/[’'`´]/g, "")
    .replace(/(?<=\d),(?=\d)/g, "")
    .replace(/[^\p{L}\p{M}\p{N}./\-\s]/gu, " ")
    .replace(/(?<!\d)\.|\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/** `norm` plus hyphens as word breaks, for phrase matching. */
export const normWords = (s: string): string => norm(s).replace(/-/g, " ").replace(/\s+/g, " ").trim();

const L = "\\p{L}\\p{M}";
const isLatin = (s: string) => /^[\x00-\x7f]+$/.test(s);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const PHRASE_RE_CACHE = new Map<string, RegExp>();

/** Index of `phrase` in already-normalised `text`; Latin phrases need word boundaries, Devanagari uses substring (inflections). */
export function findPhrase(text: string, phrase: string, from = 0): number {
  if (!phrase) return -1;
  const rough = text.indexOf(phrase, from);
  if (rough < 0) return -1;
  if (!isLatin(phrase)) return rough;
  let re = PHRASE_RE_CACHE.get(phrase);
  if (!re) {
    re = new RegExp(`(?<![${L}\\d])${escapeRe(phrase)}(?![${L}\\d])`, "gu");
    if (PHRASE_RE_CACHE.size < 2000) PHRASE_RE_CACHE.set(phrase, re);
  }
  re.lastIndex = rough;
  const m = re.exec(text);
  return m ? m.index : -1;
}

/* ------------------------------ numbers ------------------------------ */

const EN_UNITS = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const EN_TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

const HI_1_99 =
  "एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस " +
  "इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस चौवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास " +
  "इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर " +
  "इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे " +
  "इक्यानवे बानवे तिरानवे चौरानवे पंचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे";
const MR_1_99 =
  "एक दोन तीन चार पाच सहा सात आठ नऊ दहा अकरा बारा तेरा चौदा पंधरा सोळा सतरा अठरा एकोणीस वीस एकवीस बावीस तेवीस चोवीस पंचवीस सव्वीस सत्तावीस अठ्ठावीस एकोणतीस तीस " +
  "एकतीस बत्तीस तेहतीस चौतीस पस्तीस छत्तीस सदतीस अडतीस एकोणचाळीस चाळीस एक्केचाळीस बेचाळीस त्रेचाळीस चव्वेचाळीस पंचेचाळीस सेहेचाळीस सत्तेचाळीस अठ्ठेचाळीस एकोणपन्नास पन्नास " +
  "एक्कावन्न बावन्न त्रेपन्न चोपन्न पंचावन्न छप्पन्न सत्तावन्न अठ्ठावन्न एकोणसाठ साठ एकसष्ठ बासष्ठ त्रेसष्ठ चौसष्ठ पासष्ठ सहासष्ठ सदुसष्ठ अडुसष्ठ एकोणसत्तर सत्तर " +
  "एकाहत्तर बाहत्तर त्र्याहत्तर चौर्‍याहत्तर पंच्याहत्तर शहात्तर सत्त्याहत्तर अठ्ठ्याहत्तर एकोणऐंशी ऐंशी एक्क्याऐंशी ब्याऐंशी त्र्याऐंशी चौर्‍याऐंशी पंच्याऐंशी शहाऐंशी सत्त्याऐंशी अठ्ठ्याऐंशी एकोणनव्वद नव्वद " +
  "एक्क्याण्णव ब्याण्णव त्र्याण्णव चौर्‍याण्णव पंच्याण्णव शहाण्णव सत्त्याण्णव अठ्ठ्याण्णव नव्व्याण्णव";

export const HI_NUMBER_WORDS = HI_1_99.split(" ");
export const MR_NUMBER_WORDS = MR_1_99.split(" ");

const NUM_WORDS: Record<string, number> = {};
const put = (word: string, n: number) => { const k = norm(word); if (k && NUM_WORDS[k] === undefined) NUM_WORDS[k] = n; };
EN_UNITS.forEach((w, i) => put(w, i));
Object.entries(EN_TENS).forEach(([w, n]) => put(w, n));
HI_NUMBER_WORDS.forEach((w, i) => put(w, i + 1));
MR_NUMBER_WORDS.forEach((w, i) => put(w, i + 1));
// common alternative spellings / ASR outputs
[["छः", 6], ["छे", 6], ["पन्द्रह", 15], ["अठाईस", 28], ["शून्य", 0], ["झीरो", 0], ["ज़ीरो", 0], ["पांच", 5], ["चौबिस", 24], ["एकोणीस", 19], ["अठ्ठावीस", 28]].forEach(([w, n]) => put(w as string, n as number));
// English-script Hindi/Marathi (people dictate in Latin)
[["ek", 1], ["teen", 3], ["char", 4], ["paanch", 5], ["panch", 5], ["chhe", 6], ["saat", 7], ["aath", 8], ["nau", 9], ["das", 10], ["bees", 20], ["tees", 30], ["chalis", 40], ["pachas", 50], ["saath", 60], ["sattar", 70], ["assi", 80], ["nabbe", 90],
  ["paach", 5], ["saha", 6], ["nau", 9], ["daha", 10], ["vees", 20], ["pannas", 50]].forEach(([w, n]) => put(w as string, n as number));

const HUNDRED = new Set(["hundred", "सौ", "शे", "शंभर", "सौं", "sau", "shambhar"].map(norm));
const MULT: Record<string, number> = {};
[["thousand", 1e3], ["hazar", 1e3], ["hazaar", 1e3], ["hajar", 1e3], ["hajaar", 1e3], ["हजार", 1e3], ["सहस्र", 1e3],
  ["lakh", 1e5], ["lakhs", 1e5], ["lac", 1e5], ["lacs", 1e5], ["लाख", 1e5], ["लक्ष", 1e5],
  ["crore", 1e7], ["crores", 1e7], ["cr", 1e7], ["करोड", 1e7], ["करोड़", 1e7], ["कोटी", 1e7]].forEach(([w, n]) => { MULT[norm(w as string)] = n as number; });
const FRACTION: Record<string, number> = {};
[["डेढ़", 1.5], ["डेढ", 1.5], ["दीड", 1.5], ["ढाई", 2.5], ["अढाई", 2.5], ["अडीच", 2.5], ["सवा", 1.25], ["सव्वा", 1.25], ["पौन", 0.75], ["पाऊण", 0.75]].forEach(([w, n]) => { FRACTION[norm(w as string)] = n as number; });
const HALF_PREFIX = new Set(["साढ़े", "साढे", "साडे", "sade", "sadhe", "saadhe"].map(norm));
const HALF_WORD = new Set(["half", "आधा", "अर्धा", "आधी"].map(norm));

/** Parse "20000", "₹50,000", "twenty thousand", "1.5 lakh", "बीस हज़ार", "वीस हजार", "डेढ़ लाख", "साढ़े तीन लाख". */
export function parseNumber(text: string): number | null {
  const toks = norm(text).split(/[\s/-]+/).filter(Boolean);
  let total = 0, current = 0, seen = false, half = false;
  for (const tk of toks) {
    const m = /^(\d+(?:\.\d+)?)(k|l|lakh|lac|cr|crore)?$/.exec(tk);
    if (m) {
      seen = true;
      let n = parseFloat(m[1]);
      if (half) { n += 0.5; half = false; }
      const suf = m[2];
      if (suf === "k") total += n * 1e3;
      else if (suf === "l" || suf === "lakh" || suf === "lac") total += n * 1e5;
      else if (suf === "cr" || suf === "crore") total += n * 1e7;
      else current += n;
      continue;
    }
    if (NUM_WORDS[tk] !== undefined) {
      seen = true;
      current += NUM_WORDS[tk] + (half ? 0.5 : 0);
      half = false;
    } else if (HUNDRED.has(tk)) {
      seen = true; current = (current || 1) * 100;
    } else if (MULT[tk] !== undefined) {
      seen = true; total += (current || 1) * MULT[tk]; current = 0;
    } else if (FRACTION[tk] !== undefined) {
      seen = true; current += FRACTION[tk];
    } else if (HALF_PREFIX.has(tk)) {
      half = true;
    } else if (HALF_WORD.has(tk) && seen) {
      current += 0.5;
    }
  }
  if (!seen) return null;
  return Math.round((total + current) * 100) / 100;
}

/** Whole-number age 0..120 from "62", "I am 62 years old", "साठ साल", "बासष्ठ वर्षे". */
export function parseAge(text: string): number | null {
  const n = parseNumber(text);
  if (n === null || !Number.isInteger(n) || n < 0 || n > 120) return null;
  return n;
}

/* ------------------------------ intents: unknown / prefer-not / skip / yes / no ------------------------------ */

const PREFER_NOT = [
  "prefer not", "rather not", "dont want to say", "do not want to say", "dont want to tell", "do not want to tell", "would not like to say", "no comment", "not comfortable",
  "बताना नहीं", "नहीं बताना", "नहीं बताऊंगा", "नहीं बताऊंगी", "बताना नही", "बताने की इच्छा नहीं", "बताना पसंद नहीं",
  "सांगू इच्छित नाही", "सांगायचे नाही", "सांगायचं नाही", "सांगणार नाही", "सांगायला नको", "सांगू इच्छीत नाही",
].map(normWords);
const UNKNOWN = [
  "dont know", "do not know", "not sure", "no idea", "unknown", "cant say", "cant remember", "dont remember", "no clue", "unsure",
  "पता नहीं", "पता नही", "नहीं पता", "नही पता", "मालूम नहीं", "मालूम नही", "नहीं मालूम", "याद नहीं", "पता ही नहीं",
  "माहीत नाही", "माहिती नाही", "माहित नाही", "ठाऊक नाही", "कळत नाही", "आठवत नाही", "नाही माहीत", "नाही माहित", "माहीत नाहीये", "ठाऊक नाहीये",
].map(normWords);
const SKIP = ["skip", "pass", "next", "next question", "छोड़", "छोड़ो", "छोड़िए", "आगे", "वगळा", "वगळ", "पुढे", "सोडा", "सोड"].map(normWords);

export type Intent = "unknown" | "prefer_not" | "skip";
export function parseIntent(text: string): Intent | null {
  const t = normWords(text);
  if (!t) return null;
  if (PREFER_NOT.some((p) => findPhrase(t, p) >= 0)) return "prefer_not";
  if (UNKNOWN.some((p) => findPhrase(t, p) >= 0)) return "unknown";
  if (SKIP.some((p) => findPhrase(t, p) >= 0)) return "skip";
  return null;
}

const YES = new Set(["yes", "yeah", "yep", "yup", "sure", "correct", "right", "ok", "okay", "absolutely", "definitely", "haan", "han", "haa", "ji", "haanji",
  "हाँ", "हां", "हाँजी", "हांजी", "बिल्कुल", "सही", "ठीक", "जरूर", "होय", "हो", "बरोबर", "नक्की", "बरं", "हा"].map(norm));
const NO = new Set(["no", "nope", "nah", "not", "never", "dont", "doesnt", "cant", "none", "nothing", "nahi", "nahin", "naa",
  "नहीं", "नही", "ना", "नहि", "मत", "नाही", "नको", "नव्हे", "नव्हता", "नाहीये", "नाहीत", "नाय", "नव्हते"].map(norm));
const WEAK_YES = ["i do", "i have", "i am", "we do", "we have", "i own", "i pay", "it is", "there is", "मेरे पास है", "माझ्याकडे आहे", "आहे"].map(normWords);

/** "yes" | "no" | null. Unknown / prefer-not phrases are NOT yes/no: use parseIntent first. */
export function parseYesNo(text: string): "yes" | "no" | null {
  if (parseIntent(text) === "unknown" || parseIntent(text) === "prefer_not") return null;
  const toks = normWords(text).split(" ").filter(Boolean);
  const yi = toks.findIndex((t) => YES.has(t) && t !== norm("ji"));
  const ni = toks.findIndex((t) => NO.has(t));
  if (yi >= 0 && ni >= 0) return yi < ni ? "yes" : "no";
  if (ni >= 0) return "no";
  if (yi >= 0) return "yes";
  if (toks.includes(norm("ji"))) return "yes";
  const t = toks.join(" ");
  if (WEAK_YES.some((p) => findPhrase(t, p) >= 0)) return "yes";
  return null;
}

/* ------------------------------ choices ------------------------------ */

export interface MatchableOption { value: string; synonyms: string[] }

/**
 * Match free text to option values by synonyms. Longest synonym first, matched spans are blanked so
 * "अविवाहित" is not also read as "विवाहित" and "unmarried" is not "married". Returns matched values in order of appearance.
 */
export function matchOptions(text: string, options: MatchableOption[]): string[] {
  let work = normWords(text);
  if (!work) return [];
  const syns = options
    .flatMap((o) => o.synonyms.map((s) => ({ s: normWords(s), v: o.value })))
    .filter((x) => x.s)
    .sort((a, b) => b.s.length - a.s.length);
  const hits: { v: string; at: number }[] = [];
  for (const { s, v } of syns) {
    let from = 0;
    for (;;) {
      const at = findPhrase(work, s, from);
      if (at < 0) break;
      if (!hits.some((h) => h.v === v)) hits.push({ v, at });
      work = work.slice(0, at) + " ".repeat(s.length) + work.slice(at + s.length);
      from = at + s.length;
    }
  }
  return hits.sort((a, b) => a.at - b.at).map((h) => h.v);
}

/* ------------------------------ dates ------------------------------ */

const MONTH_NAMES: [number, string[]][] = [
  [1, ["january", "jan", "जनवरी", "जानेवारी"]], [2, ["february", "feb", "फरवरी", "फेब्रुवारी"]], [3, ["march", "mar", "मार्च"]],
  [4, ["april", "apr", "अप्रैल", "एप्रिल"]], [5, ["may", "मई", "मे"]], [6, ["june", "jun", "जून"]], [7, ["july", "jul", "जुलाई", "जुलै"]],
  [8, ["august", "aug", "अगस्त", "ऑगस्ट", "ऑगस्ट"]], [9, ["september", "sept", "sep", "सितंबर", "सितम्बर", "सप्टेंबर"]],
  [10, ["october", "oct", "अक्टूबर", "ऑक्टोबर", "अक्तूबर"]], [11, ["november", "nov", "नवंबर", "नवम्बर", "नोव्हेंबर"]], [12, ["december", "dec", "दिसंबर", "दिसम्बर", "डिसेंबर"]],
];
const MONTH_MAP = new Map<string, number>();
MONTH_NAMES.forEach(([n, names]) => names.forEach((w) => MONTH_MAP.set(norm(w), n)));

export function isoDate(y: number, m: number, d: number, now = new Date()): string | null {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  if (dt.getTime() > today) return null;
  if (y < now.getFullYear() - 120) return null;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
const fullYear = (yy: number, now: Date) => (yy >= 100 ? yy : yy <= now.getFullYear() % 100 ? 2000 + yy : 1900 + yy);

/** Day-first. Handles "15/03/1962", "1962-03-15", "15 March 1962", "March 15 1962", "१५ मार्च १९६२", "15th of Mar 62". Returns ISO or null. */
export function parseDate(text: string, now = new Date()): string | null {
  const t = norm(text);
  if (!t) return null;
  const iso = /(?<!\d)(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})(?!\d)/.exec(t);
  if (iso) return isoDate(+iso[1], +iso[2], +iso[3], now);
  const toks = t.split(/[\s/\-.,]+/).filter(Boolean);
  let month: number | null = null;
  const nums: number[] = [];
  for (const raw of toks) {
    const w = raw.replace(/(st|nd|rd|th)$/, "");
    if (/^\d+$/.test(w)) { nums.push(parseInt(w, 10)); continue; }
    const mm = MONTH_MAP.get(raw) ?? (MONTH_MAP.get(w) ?? null);
    if (mm && month === null) month = mm;
  }
  if (month !== null) {
    const yearIdx = nums.findIndex((n) => n >= 100);
    let year: number | null = yearIdx >= 0 ? nums[yearIdx] : null;
    const rest = nums.filter((_, i) => i !== yearIdx);
    let day: number | null = null;
    if (rest.length >= 1) day = rest[0];
    if (year === null && rest.length >= 2) year = fullYear(rest[1], now);
    if (day === null || year === null) return null;
    return isoDate(year, month, day, now);
  }
  const numeric = /(?<!\d)(\d{1,2})[/\-.\s]+(\d{1,2})[/\-.\s]+(\d{4}|\d{2})(?!\d)/.exec(t);
  if (numeric) {
    let d = +numeric[1], m = +numeric[2];
    const y = fullYear(+numeric[3], now);
    if (m > 12 && d <= 12) [d, m] = [m, d];
    return isoDate(y, m, d, now);
  }
  return null;
}

/* ------------------------------ phone ------------------------------ */

const DIGIT_WORDS: Record<string, string> = {};
["zero one two three four five six seven eight nine", "शून्य एक दो तीन चार पाँच छह सात आठ नौ", "शून्य एक दोन तीन चार पाच सहा सात आठ नऊ"].forEach((list) =>
  list.split(" ").forEach((w, i) => { DIGIT_WORDS[norm(w)] = String(i); }));
DIGIT_WORDS[norm("oh")] = "0";

/** Indian 10-digit mobile (starts 6-9). Accepts +91 / 0 prefix, spaces and spoken digit words. */
export function parsePhone(text: string): string | null {
  let digits = "";
  for (const tk of norm(text).split(/[\s\-/]+/).filter(Boolean)) {
    if (/^\d+$/.test(tk)) digits += tk;
    else if (DIGIT_WORDS[tk] !== undefined) digits += DIGIT_WORDS[tk];
  }
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

/* ------------------------------ names / free text ------------------------------ */

const NAME_PREFIX = [
  /^(?:hello|hi|namaste|namaskar|नमस्ते|नमस्कार)[\s,!.]+/i,
  /^(?:my\s+(?:full\s+)?name\s+is|my\s+name's|name\s+is|this\s+is|i\s+am|i'm|im|call\s+me|it\s+is|it's)\s+/i,
  /^(?:मेरा\s+(?:पूरा\s+)?नाम(?:\s+है)?|मेरा\s+नाम|मैं|मैं\s+हूँ|मैं\s+हूं)\s+/,
  /^(?:माझे\s+(?:पूर्ण\s+)?नाव(?:\s+आहे)?|माझं\s+(?:पूर्ण\s+)?नाव(?:\s+आहे)?|माझे\s+नाव|माझं\s+नाव|मी)\s+/,
];
const NAME_SUFFIX = [/\s+(?:है|हैं|हूँ|हूं|आहे|आहेत|hai|ahe|aahe)\s*$/i, /[.!,\s]+$/];

/** Strip lead-ins like "my name is" / "मेरा नाम" / "माझे नाव", Title-Case Latin names. Null if it does not look like a name. */
export function parseName(text: string): string | null {
  let s = text.trim().replace(/\s+/g, " ");
  for (let i = 0; i < 2; i++) for (const re of NAME_PREFIX) s = s.replace(re, "");
  for (const re of NAME_SUFFIX) s = s.replace(re, "");
  s = s.trim();
  if (s.length < 2 || s.length > 80 || /\d/.test(s) || !/^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(s)) return null;
  if (/^[\x00-\x7f]+$/.test(s)) s = s.toLowerCase().replace(/(^|[\s.'-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
  return s;
}

/** Free text (district / address / institution / occupation): trimmed, collapse whitespace, strip "I live in"-style lead-ins. */
export function parseFreeText(text: string, min = 2, max = 200): string | null {
  let s = text.trim().replace(/\s+/g, " ");
  s = s.replace(/^(?:i\s+(?:live|stay|study|work)\s+(?:in|at|as)|i\s+am\s+(?:in|at|a|an)|it\s+is|it's|my\s+\w+\s+is)\s+/i, "");
  s = s.replace(/^(?:मैं|मी)\s+/, "").replace(/\s+(?:में\s+रहता\s+हूँ|में\s+रहती\s+हूँ|मध्ये\s+राहतो|मध्ये\s+राहते|मध्ये\s+राहतो\.)$/, "");
  s = s.replace(/[.!\s]+$/, "").trim();
  return s.length >= min && s.length <= max ? s : null;
}
