import { SCHEMES, SCHEME_CATEGORIES, getScheme } from "@/data/schemes.seed";
import { evaluateScheme, isRecommendable } from "@/lib/eligibility/engine";
import type { EligibilityResult, Jurisdiction, Locale, ProfileAnswers, Scheme, SchemeCategory } from "@/lib/types";
import { lt, sleep } from "@/lib/utils";

/**
 * Scheme service (list / get / search / filter / natural-language parse / eligibility).
 * Async calls simulate latency over the seed catalogue so a real API (Supabase) can replace them.
 * Pure helpers (`parseNlQuery`, `searchSchemes`, `filterSchemes`) are synchronous and unit-tested.
 * Retrieval is GROUNDED: results only ever come from the catalogue; nothing is invented.
 */
const LATENCY = 140;

export async function listSchemes(): Promise<Scheme[]> {
  await sleep(LATENCY);
  return SCHEMES;
}
export async function getSchemeById(id: string): Promise<Scheme | null> {
  await sleep(LATENCY);
  return getScheme(id) ?? null;
}
export async function getSchemesByIds(ids: string[]): Promise<Scheme[]> {
  await sleep(LATENCY);
  return ids.map((id) => getScheme(id)).filter((s): s is Scheme => !!s);
}
/** Scheme + engine result for one person's answers. The engine decides; this only calls it. */
export async function getSchemeWithEligibility(id: string, answers: ProfileAnswers, now = new Date()): Promise<{ scheme: Scheme; result: EligibilityResult } | null> {
  await sleep(LATENCY);
  const scheme = getScheme(id);
  return scheme ? { scheme, result: evaluateScheme(scheme, answers, now) } : null;
}
export { isRecommendable, SCHEME_CATEGORIES };

/* --------------------------- filters --------------------------- */
export interface SchemeFilters { category?: SchemeCategory | null; jurisdiction?: Jurisdiction | null }
export function filterSchemes(schemes: Scheme[], f: SchemeFilters): Scheme[] {
  return schemes.filter((s) => (!f.category || s.category === f.category) && (!f.jurisdiction || s.jurisdiction === f.jurisdiction));
}

/* --------------------------- needs / natural language --------------------------- */
export type NeedId = "senior" | "farmer" | "student" | "woman" | "widow" | "girl" | "pregnant" | "lpg";
interface NeedDef { id: NeedId; /** scheme tags (substring, lower-case) that satisfy the need */ tags: string[] }
export const NEEDS: NeedDef[] = [
  { id: "senior", tags: ["senior", "old age", "वृद्ध", "ज्येष्ठ"] },
  { id: "farmer", tags: ["farmer", "kisan", "किसान", "शेती"] },
  { id: "student", tags: ["student", "school", "scholarship", "शिष्यवृत्ती", "छात्रवृत्ति"] },
  { id: "woman", tags: ["women", "widow", "girl child", "daughter", "pregnant", "mother", "maternity", "विधवा", "बालिका", "मुलगी", "गर्भवती"] },
  { id: "widow", tags: ["widow", "विधवा"] },
  { id: "girl", tags: ["girl child", "daughter", "बालिका", "मुलगी"] },
  { id: "pregnant", tags: ["pregnant", "maternity", "mother", "गर्भवती"] },
  { id: "lpg", tags: ["lpg", "gas", "गैस"] },
];
export const NEED_IDS: NeedId[] = NEEDS.map((n) => n.id);

type Dim = "category" | "jurisdiction" | "need";
interface Lex { dim: Dim; value: string; terms: string[] }
/** Latin terms match as word PREFIXES; Devanagari terms match as substrings (suffixes attach to the stem). */
const LEXICON: Lex[] = [
  { dim: "category", value: "pension", terms: ["pension", "retire", "पेंशन", "पेन्शन", "निवृत्ती", "निवृत्तिवेतन", "निवृत्त"] },
  { dim: "category", value: "education", terms: ["education", "scholarship", "tuition", "college", "छात्रवृत्ति", "शिक्षा", "पढ़ाई", "शिष्यवृत्ती", "शिक्षण"] },
  { dim: "category", value: "farming", terms: ["farming", "agri", "crop", "kheti", "खेती", "कृषि", "शेती"] },
  { dim: "category", value: "healthcare", terms: ["health", "hospital", "medical", "insurance", "treatment", "आरोग्य", "स्वास्थ्य", "अस्पताल", "इलाज", "रुग्णालय", "उपचार"] },
  { dim: "category", value: "housing", terms: ["housing", "house", "home", "shelter", "awas", "आवास", "मकान", "घर", "घरकुल"] },
  { dim: "category", value: "disability", terms: ["disab", "divyang", "handicap", "दिव्यांग", "विकलांग", "अपंग"] },
  { dim: "category", value: "women-child", terms: ["child", "children", "बाल", "बच्चे", "मुले"] },
  { dim: "category", value: "employment", terms: ["job", "employ", "wage", "mgnrega", "nrega", "rozgar", "रोज़गार", "रोजगार", "नौकरी", "मनरेगा"] },
  { dim: "jurisdiction", value: "maharashtra", terms: ["maharashtra", "महाराष्ट्र"] },
  { dim: "jurisdiction", value: "central", terms: ["central", "centre", "center", "national", "केंद्र", "केंद्रीय", "राष्ट्रीय"] },
  { dim: "need", value: "senior", terms: ["senior", "elderly", "old age", "old-age", "वृद्ध", "बुज़ुर्ग", "बुजुर्ग", "ज्येष्ठ", "वयोवृद्ध"] },
  { dim: "need", value: "farmer", terms: ["farmer", "kisan", "cultivator", "किसान", "शेतकर", "शेतकऱ्"] },
  { dim: "need", value: "student", terms: ["student", "pupil", "विद्यार्थी", "विद्यार्थिनी", "स्टूडेंट"] },
  { dim: "need", value: "woman", terms: ["women", "woman", "lady", "ladies", "महिला", "स्त्री", "स्त्रिया"] },
  { dim: "need", value: "widow", terms: ["widow", "विधवा"] },
  { dim: "need", value: "girl", terms: ["girl", "daughter", "बालिका", "बेटी", "मुलगी", "लड़की"] },
  { dim: "need", value: "pregnant", terms: ["pregnan", "maternity", "गर्भवती", "प्रसूती"] },
  { dim: "need", value: "lpg", terms: ["lpg", "gas", "ujjwala", "गैस", "उज्ज्वला", "उज्वला"] },
];

const STOP = new Set([
  "for", "in", "of", "the", "a", "an", "to", "and", "or", "me", "my", "i", "want", "need", "scheme", "schemes", "yojana", "show", "find", "get",
  "help", "any", "there", "is", "are", "with", "near", "benefit", "benefits", "please", "about", "on", "at", "from", "can", "which", "what",
  "के", "लिए", "में", "की", "का", "को", "से", "और", "योजना", "योजनाएँ", "योजनाएं", "मुझे", "चाहिए", "है", "हैं", "कोई",
  "साठी", "च्या", "मध्ये", "आणि", "योजनाः", "मला", "हवी", "हवे", "आहे", "ची", "चा", "चे", "साठीची", "कोणती",
]);
const isDeva = (s: string) => /[ऀ-ॿ]/.test(s);
const normalise = (s: string) => s.normalize("NFC").toLowerCase().replace(/[.,;:!?()"'“”‘’।]/g, " ").replace(/\s+/g, " ").trim();
const tokenise = (s: string) => normalise(s).split(" ").filter(Boolean);

function termHits(term: string, text: string, tokens: string[]): string[] {
  const t = term.normalize("NFC").toLowerCase();
  if (isDeva(t)) return tokens.filter((tok) => tok.includes(t)).concat(text.includes(t) && t.includes(" ") ? t.split(" ") : []);
  if (t.includes(" ") || t.includes("-")) return text.includes(t) ? t.split(/[ -]/) : [];
  return tokens.filter((tok) => tok.startsWith(t));
}

export interface NlChip { key: string; kind: Dim; value: string }
export interface ParsedQuery { raw: string; chips: NlChip[]; keywords: string[] }

/**
 * Maps a typed/spoken phrase (en / hi / mr) to category, jurisdiction and need filters plus leftover keywords.
 * "pension for farmers in Maharashtra" -> [pension][Farmers][Maharashtra]. Deterministic; no model involved.
 */
export function parseNlQuery(raw: string): ParsedQuery {
  const text = normalise(raw);
  const tokens = tokenise(raw);
  const chips: NlChip[] = [];
  const consumed = new Set<string>();
  for (const lex of LEXICON) {
    let hit = false;
    for (const term of lex.terms) {
      const hits = termHits(term, text, tokens);
      if (hits.length) { hit = true; hits.forEach((h) => consumed.add(h)); }
    }
    if (hit) chips.push({ key: `${lex.dim}:${lex.value}`, kind: lex.dim, value: lex.value });
  }
  const keywords = tokens.filter((tok) => !consumed.has(tok) && !STOP.has(tok) && tok.length >= (isDeva(tok) ? 2 : 3));
  return { raw, chips, keywords: [...new Set(keywords)] };
}

export interface SchemeQuery { categories: SchemeCategory[]; jurisdictions: Jurisdiction[]; needs: NeedId[]; keywords: string[] }
export const EMPTY_QUERY: SchemeQuery = { categories: [], jurisdictions: [], needs: [], keywords: [] };

export function chipsToQuery(chips: NlChip[], keywords: string[]): SchemeQuery {
  return {
    categories: chips.filter((c) => c.kind === "category").map((c) => c.value as SchemeCategory),
    jurisdictions: chips.filter((c) => c.kind === "jurisdiction").map((c) => c.value as Jurisdiction),
    needs: chips.filter((c) => c.kind === "need").map((c) => c.value as NeedId),
    keywords,
  };
}

const haystacks = (s: Scheme) => {
  const all = (x: { en: string; hi?: string; mr?: string }) => [x.en, x.hi, x.mr].filter(Boolean).join(" ").toLowerCase();
  return { title: all(s.title), tags: s.tags.join(" ").toLowerCase(), rest: [all(s.summary), all(s.department), all(s.benefit.description)].join(" ") };
};
function keywordScore(s: Scheme, keywords: string[]): number {
  if (!keywords.length) return 0;
  const h = haystacks(s);
  return keywords.reduce((sum, k) => sum + (h.title.includes(k) ? 3 : 0) + (h.tags.includes(k) ? 2 : 0) + (h.rest.includes(k) ? 1 : 0), 0);
}
function needMatches(s: Scheme, need: NeedId): boolean {
  const def = NEEDS.find((n) => n.id === need);
  const tags = s.tags.map((t) => t.toLowerCase());
  return !!def && def.tags.some((dt) => tags.some((t) => t.includes(dt.toLowerCase())));
}
function dimsMatched(s: Scheme, q: SchemeQuery): { matched: number; active: number } {
  let matched = 0; let active = 0;
  if (q.categories.length) { active++; if (q.categories.includes(s.category)) matched++; }
  if (q.jurisdictions.length) { active++; if (q.jurisdictions.includes(s.jurisdiction)) matched++; }
  if (q.needs.length) { active++; if (q.needs.some((n) => needMatches(s, n))) matched++; }
  return { matched, active };
}

export interface SearchResult { items: Scheme[]; /** true when nothing fits ALL filters, so the closest matches are shown */ relaxed: boolean }
/**
 * Filters within a dimension are OR, across dimensions AND. When nothing fits all of them the closest matches
 * (most dimensions satisfied) are returned with `relaxed: true`. Leftover keywords rank results (and filter when
 * there are no other filters).
 */
export function searchSchemes(schemes: Scheme[], q: SchemeQuery): SearchResult {
  const scored = schemes.map((s) => ({ s, d: dimsMatched(s, q), k: keywordScore(s, q.keywords) }));
  const active = scored[0]?.d.active ?? (q.categories.length ? 1 : 0) + (q.jurisdictions.length ? 1 : 0) + (q.needs.length ? 1 : 0);
  if (active === 0) {
    const rows = q.keywords.length ? scored.filter((r) => r.k > 0).sort((a, b) => b.k - a.k) : scored;
    return { items: rows.map((r) => r.s), relaxed: false };
  }
  const byRank = (a: (typeof scored)[number], b: (typeof scored)[number]) => b.d.matched - a.d.matched || b.k - a.k;
  const strict = scored.filter((r) => r.d.matched === active).sort(byRank);
  if (strict.length) return { items: strict.map((r) => r.s), relaxed: false };
  const near = scored.filter((r) => r.d.matched > 0).sort(byRank);
  return { items: near.map((r) => r.s), relaxed: near.length > 0 };
}

/** Human readable "Understood as" label, localised by the caller's translator. */
export function chipLabel(chip: NlChip, t: (k: string) => string): string {
  if (chip.kind === "category") return t(`cat.${chip.value}`);
  if (chip.kind === "jurisdiction") return t(`jur.${chip.value}`);
  return t(`schemes.need.${chip.value}`);
}

/** Text used for read-aloud / assistant context: one line per scheme, localised. */
export function schemeOneLine(s: Scheme, locale: Locale): string {
  return `${lt(s.title, locale)}: ${lt(s.benefit.description, locale)}`;
}
