/**
 * Domain / URL analysis for the scam detector. PURE (no DOM, no network, never fetches or opens a URL).
 * Heuristics only: an unusual domain is a warning sign, a familiar one is never proof of safety.
 */

/** Hosts (and everything beneath them) that belong to official Indian government / public bodies. */
export const OFFICIAL_SUFFIXES: readonly string[] = ["gov.in", "nic.in"];
/** Additional official hosts outside gov.in / nic.in that Saarthi links to. */
export const OFFICIAL_EXTRA_HOSTS: readonly string[] = ["csccloud.in", "rbi.org.in", "npscra.nsdl.co.in", "digitalindia.gov.in"];
/** Example allow-list entries shown to users ("these are the kinds of addresses official sites use"). */
export const OFFICIAL_EXAMPLES: readonly string[] = [
  "gov.in", "nic.in", "myscheme.gov.in", "pmkisan.gov.in", "digilocker.gov.in", "uidai.gov.in", "umang.gov.in",
  "scholarships.gov.in", "cybercrime.gov.in", "aaplesarkar.mahaonline.gov.in",
];

export const SHORTENERS: readonly string[] = [
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "cutt.ly", "is.gd", "rb.gy", "shorturl.at", "tiny.cc", "ow.ly", "t.ly",
  "rebrand.ly", "s.id", "v.gd", "buff.ly", "lnkd.in", "ln.run", "bitly.ws", "shrtco.de", "short.io", "tr.ee", "clck.ru", "cli.re", "han.gl",
];
export const MESSAGING_HOSTS: readonly string[] = ["t.me", "telegram.me", "telegram.dog", "chat.whatsapp.com", "wa.me"];
const SUSPICIOUS_TLDS = new Set([
  "xyz", "top", "click", "online", "site", "club", "icu", "live", "shop", "vip", "buzz", "tk", "ml", "ga", "cf", "gq", "work",
  "link", "cyou", "monster", "rest", "fit", "sbs", "support", "help", "cloud", "fun", "website", "space", "pw", "ws", "loan", "loans", "cash", "bid", "country",
]);
/** TLDs recognised when a bare domain (no http://) is found in free text. */
const KNOWN_TLDS = new Set([
  ...SUSPICIOUS_TLDS, "com", "in", "org", "net", "info", "me", "cc", "app", "store", "tech", "io", "co", "us", "uk", "gov", "nic", "edu", "ac",
  "ly", "gl", "gle", "be", "to", "im", "is", "id", "re", "at", "run", "page", "dev", "bio", "one", "pro", "biz", "mobi", "name", "today", "life",
  "world", "press", "news", "agency", "center", "company", "digital", "email", "finance", "financial", "money", "credit", "bank", "ru", "cn", "pk", "bd",
]);

/** Brand words people impersonate. `strong` = names of specific official services (critical when imitated). */
const STRONG_BRANDS = [
  "pmkisan", "pmkisansamman", "kisansamman", "myscheme", "digilocker", "uidai", "aadhaar", "aadhar", "nsap", "pmjay", "ayushman",
  "mgnrega", "nrega", "pmay", "ujjwala", "mahaonline", "aaplesarkar", "mahadbt", "incometax", "epfo", "umang", "scholarships", "cybercrime", "jeevandayee",
];
const WEAK_BRANDS = ["yojana", "yojna", "sarkari", "sarkar", "government", "govt", "scheme", "subsidy", "pension", "kisan", "ration", "sbi", "rbi", "npci"];

const CONFUSABLES: Record<string, string> = {
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "х": "x", "у": "y", "і": "i", "ј": "j", "ѕ": "s", "һ": "h", "ԁ": "d", "ɡ": "g", "к": "k", "м": "m", "т": "t", "н": "h", "в": "b",
  "ο": "o", "ν": "v", "α": "a", "ρ": "p", "ι": "i", "τ": "t", "κ": "k",
  "ı": "i", "ɑ": "a", "ⅼ": "l", "ǀ": "l", "ℓ": "l", "ᴏ": "o", "ｏ": "o",
};

export interface ParsedUrl { raw: string; host: string; path: string; scheme: "http" | "https" | "none"; hasUserInfo: boolean }

const TRAILING = /[.,;:!?)\]}>'"”’।]+$/u;
const BARE_RE = /(?:[\p{L}\p{N}-]+\.)+[\p{L}]{2,24}(?::\d{1,5})?(?:\/[^\s<>"'`]*)?/gu;
const SCHEME_RE = /(?:https?:\/\/|www\.)[^\s<>"'`]+/giu;

/** Extract URL-like strings from free text (deduplicated, in order of appearance). */
export function extractUrls(text: string): string[] {
  const found: { index: number; value: string }[] = [];
  for (const m of text.matchAll(SCHEME_RE)) found.push({ index: m.index ?? 0, value: m[0].replace(TRAILING, "") });
  for (const m of text.matchAll(BARE_RE)) {
    const idx = m.index ?? 0;
    if (text[idx - 1] === "@") continue; // email address
    const value = m[0].replace(TRAILING, "");
    const host = value.split(/[/:?#]/)[0].toLowerCase();
    const tld = host.split(".").pop() ?? "";
    if (!KNOWN_TLDS.has(tld)) continue;
    if (found.some((f) => f.index <= idx && idx < f.index + f.value.length)) continue; // already inside a scheme URL
    found.push({ index: idx, value });
  }
  found.sort((a, b) => a.index - b.index);
  return [...new Set(found.map((f) => f.value).filter((v) => v.length > 3))];
}

export function parseUrl(raw: string): ParsedUrl {
  let rest = raw.trim();
  let scheme: ParsedUrl["scheme"] = "none";
  const sm = /^(https?):\/\//i.exec(rest);
  if (sm) { scheme = sm[1].toLowerCase() as "http" | "https"; rest = rest.slice(sm[0].length); }
  const cut = rest.search(/[/?#]/);
  const authority = cut === -1 ? rest : rest.slice(0, cut);
  const path = cut === -1 ? "" : rest.slice(cut);
  const at = authority.lastIndexOf("@");
  const hostPort = at === -1 ? authority : authority.slice(at + 1);
  const host = hostPort.replace(/:\d+$/, "").toLowerCase().replace(/^www\./, "").replace(/\.$/, "");
  return { raw, host, path, scheme, hasUserInfo: at !== -1 };
}

export const hostMatches = (host: string, domain: string): boolean => host === domain || host.endsWith(`.${domain}`);

export function isOfficialHost(host: string, extra: readonly string[] = []): boolean {
  return [...OFFICIAL_SUFFIXES, ...OFFICIAL_EXTRA_HOSTS, ...extra].some((d) => hostMatches(host, d));
}

/** Levenshtein distance (small strings only). */
export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function deConfuse(s: string): string {
  return Array.from(s, (ch) => CONFUSABLES[ch] ?? ch).join("");
}

/** Variants of a label with look-alike digits / letter pairs swapped (pmk1san, digi1ocker, rnyscheme ...). */
export function leetVariants(label: string): string[] {
  const base = deConfuse(label).replace(/-/g, "");
  const swap = (s: string, one: string) => s.replace(/0/g, "o").replace(/1/g, one).replace(/3/g, "e").replace(/4/g, "a").replace(/5/g, "s").replace(/7/g, "t").replace(/rn/g, "m").replace(/vv/g, "w");
  return [...new Set([base, swap(base, "i"), swap(base, "l")])];
}

function fuzzyContains(label: string, brand: string): boolean {
  if (label.includes(brand)) return true;
  if (brand.length < 6) return false;
  const maxD = brand.length >= 10 ? 2 : 1;
  for (let size = brand.length - 1; size <= brand.length + 1; size++) {
    for (let i = 0; i + size <= label.length; i++) {
      if (levenshtein(label.slice(i, i + size), brand) <= maxD) return true;
    }
  }
  return false;
}

export type DomainFlag =
  | "apk_file" | "lookalike_domain" | "homoglyph_domain" | "embedded_official_domain" | "userinfo_url" | "ip_host"
  | "url_shortener" | "suspicious_tld" | "unknown_domain" | "insecure_http" | "messaging_app_link" | "scheme_word_domain";

export interface DomainAnalysis { official: boolean; flags: DomainFlag[]; brand?: string }

const FILE_EXT = /\.(apk|exe|scr|bat|msi|xapk)(?:$|[?#&])/i;

export function analyseDomain(url: ParsedUrl, extraOfficial: readonly string[] = []): DomainAnalysis {
  const { host } = url;
  const flags = new Set<DomainFlag>();
  if (FILE_EXT.test(url.path) || FILE_EXT.test(host)) flags.add("apk_file");
  if (url.hasUserInfo) flags.add("userinfo_url");
  const official = !url.hasUserInfo && isOfficialHost(host, extraOfficial);
  if (url.scheme === "http" && !official) flags.add("insecure_http");
  if (official) return { official: true, flags: [...flags] };

  if (SHORTENERS.some((d) => hostMatches(host, d))) flags.add("url_shortener");
  if (MESSAGING_HOSTS.some((d) => hostMatches(host, d))) flags.add("messaging_app_link");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) flags.add("ip_host");

  const labels = host.split(".");
  const tld = labels[labels.length - 1] ?? "";
  if (SUSPICIOUS_TLDS.has(tld)) flags.add("suspicious_tld");
  // non-ASCII letters or punycode in the host: possible homoglyph spoof
  const nonAscii = /[^\u0000-\u007f]/.test(host);
  if (nonAscii || labels.some((l) => l.startsWith("xn--"))) flags.add("homoglyph_domain");

  // "gov.in" / "nic.in" appearing as ordinary words inside an unrelated domain
  if (/(^|[.-])(gov|nic)([.-])in(\.|-|$)/.test(host) || labels.slice(0, -1).some((l) => l === "gov" || l === "nic")) flags.add("embedded_official_domain");

  let brand: string | undefined;
  const coreLabels = labels.slice(0, -1);
  for (const label of coreLabels) {
    for (const variant of leetVariants(label)) {
      const hit = STRONG_BRANDS.find((b) => fuzzyContains(variant, b));
      if (hit) { brand = hit; break; }
    }
    if (brand) break;
  }
  if (brand) flags.add("lookalike_domain");
  else if (coreLabels.some((l) => leetVariants(l).some((v) => WEAK_BRANDS.some((b) => v.includes(b))))) flags.add("scheme_word_domain");

  if (!flags.size || [...flags].every((f) => f === "insecure_http")) flags.add("unknown_domain");
  return { official: false, flags: [...flags], brand };
}
