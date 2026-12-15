/**
 * Scam-message heuristics (PURE, offline, rule-based). Never claims a message is safe: the lowest outcome is
 * "few warning signs", which only means these particular checks found little. URLs are analysed as text and are never opened.
 */
import { SCHEMES } from "@/data/schemes.seed";
import { analyseDomain, extractUrls, hostMatches, parseUrl, type DomainFlag } from "./scam-domains";

export type ScamLevel = "few" | "some" | "strong";
export type ScamChannel = "unknown" | "sms_name" | "sms_number" | "whatsapp" | "email" | "call" | "other";

export type ScamSignalCode =
  | DomainFlag
  | "remote_access" | "urgency" | "fee_demand" | "asks_otp_pin" | "asks_aadhaar" | "asks_bank" | "asks_upi" | "claim_prize"
  | "kyc_threat" | "threat_legal" | "secrecy" | "guaranteed_benefit" | "agent_commission" | "forward_chain"
  | "official_claim_link" | "official_claim_channel" | "scheme_link_mismatch";

export interface ScamSignal { code: ScamSignalCode; weight: number; critical: boolean; evidence?: string }
export interface AnalysedUrl { raw: string; host: string; official: boolean; flags: ScamSignalCode[] }
export interface SchemeCheck { schemeId: string; officialUrl: string; linkStatus: "none" | "matches" | "differs" }
export type ScamAction = "verify_official" | "dont_click" | "dont_share" | "keep_evidence" | "report_cybercrime" | "contact_bank_if_paid" | "block_sender";
export interface ScamAnalysis {
  level: ScamLevel;
  score: number;
  signals: ScamSignal[];
  urls: AnalysedUrl[];
  schemes: SchemeCheck[];
  actions: ScamAction[];
  inputKind: "empty" | "url" | "text";
}
export interface ScamInput { text: string; channel?: ScamChannel }

/** weight + critical (a critical signal alone puts the outcome at "strong warning signs"). */
const WEIGHTS: Record<ScamSignalCode, [number, boolean]> = {
  apk_file: [6, true], remote_access: [6, true], asks_otp_pin: [6, true], lookalike_domain: [5, true], homoglyph_domain: [5, true],
  embedded_official_domain: [5, true], userinfo_url: [5, true], ip_host: [4, false], url_shortener: [3, false], suspicious_tld: [2, false],
  scheme_word_domain: [3, false], unknown_domain: [1, false], insecure_http: [1, false], messaging_app_link: [1, false],
  urgency: [2, false], fee_demand: [3, false], asks_aadhaar: [2, false], asks_bank: [2, false], asks_upi: [3, false], claim_prize: [3, false],
  kyc_threat: [3, false], threat_legal: [3, false], secrecy: [2, false], guaranteed_benefit: [2, false], agent_commission: [2, false],
  forward_chain: [1, false], official_claim_link: [2, false], official_claim_channel: [2, false], scheme_link_mismatch: [2, false],
};

/* ------------------------------ text normalisation ------------------------------ */
export function normaliseDigits(s: string): string {
  return s.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x0966));
}
export function normaliseText(s: string): string {
  return normaliseDigits(s.normalize("NFKC").replace(/[​-‍⁠﻿]/g, "")).replace(/\r/g, "").slice(0, 6000);
}

/* ------------------------------ rule patterns (en + hi + mr) ------------------------------ */
const V = "(?:\\b(?:share|send|tell|give|provide|enter|submit|upload|update|verify|confirm|reply|fill|forward|message)\\b|बताएं|बताएँ|बताइए|बताओ|भेजें|भेजिए|भेजो|दें|दीजिए|साझा|शेयर|डालें|दर्ज|भरें|अपडेट|अपलोड|कन्फर्म|सांगा|पाठवा|द्या|शेअर|टाका|नोंदवा|भरा)";
const ask = (n: string) => new RegExp(`${V}[^.\\n]{0,40}(?:${n})|(?:${n})[^.\\n]{0,40}${V}`, "giu");
const N_OTP = "\\b(?:otp|pin(?!\\s*code)|cvv|cvc|mpin|password|passcode|verification code|security code)\\b|ओटीपी|पिन(?!\\s*कोड)|सीवीवी|पासवर्ड|पासकोड";
const N_AADHAAR = "\\b(?:aadhaar|aadhar|adhaar|uidai)\\b|आधार";
const N_BANK = "\\b(?:account (?:number|no\\.?|details)|a\\/c|bank (?:details|account|login)|card (?:number|details|no\\.?)|debit card|credit card|ifsc|net ?banking|passbook)\\b|खाता (?:संख्या|नंबर|क्रमांक)|बैंक (?:विवरण|डिटेल|खाता)|कार्ड (?:नंबर|क्रमांक)|खाते क्रमांक|बँक (?:तपशील|खाते)";

const NEG = /\b(?:do not|don't|dont|never|should not|shouldn't|must not|not to|no one|nobody)\b|न\s?(?:बताएं|बताएँ|बताना|करें|दें|साझा|शेयर)|कभी\s?(?:नहीं|न)(?:\s|$)|मत\s|नका|नये|कधीही/iu;
const NEG_FEE = /\b(?:no|nil|zero|without|not|never|free)\b|नहीं|नि:?शुल्क|मुफ़?्त|मोफत|नाही/iu;

interface Rule { code: ScamSignalCode; res: RegExp[]; neg?: RegExp }
const RULES: Rule[] = [
  { code: "asks_otp_pin", res: [ask(N_OTP)], neg: NEG },
  { code: "asks_aadhaar", res: [ask(N_AADHAAR)], neg: NEG },
  { code: "asks_bank", res: [ask(N_BANK)], neg: NEG },
  { code: "asks_upi", neg: NEG, res: [
    /\bupi\s*pin\b|यूपीआई\s*पिन/giu,
    /\bscan\b[^.\n]{0,20}\bqr\b|\bqr\b[^.\n]{0,20}\bscan\b|क्यू\s?आर[^.\n]{0,20}स्कैन|स्कैन[^.\n]{0,20}क्यू\s?आर/giu,
    /\b(?:accept|approve)\b[^.\n]{0,20}\b(?:collect|payment request|request)\b/giu,
    /\benter\b[^.\n]{0,20}\bpin\b[^.\n]{0,25}\b(?:receive|refund|credit)/giu,
    /\b[a-z0-9._-]{2,}@(?:upi|ybl|oksbi|okaxis|okhdfcbank|okicici|paytm|apl|ibl|axl|sbi|icici|hdfcbank|fbl)\b/giu,
  ] },
  { code: "fee_demand", neg: NEG_FEE, res: [
    /\b(?:processing|registration|application|verification|service|release|clearance|activation|token|advance|insurance|gst|handling|admin(?:istrative)?|courier|delivery|stamp|legal|document)\s*(?:fee|fees|charge|charges|tax|deposit|amount)\b/giu,
    /\b(?:pay|deposit|send|transfer|remit|submit)\b[^.\n]{0,25}(?:₹|\brs\.?|\binr\b|\brupees\b)\s?\d/giu,
    /(?:₹|\brs\.?|\binr\b)\s?\d[\d,]*[^.\n]{0,30}\b(?:fee|charge|charges|deposit|to (?:receive|get|release|claim|activate|unlock|process))\b/giu,
    /(?:शुल्क|फ़?ीस)[^.\n]{0,30}(?:जमा|भरें|भेजें|देना|देय|भुगतान)/gu,
    /(?:₹|रुपये|रुपए|रु\.?)\s?\d[\d,]*[^.\n]{0,25}(?:जमा|भरें|भेजें|भुगतान|भरा|पाठवा)/gu,
    /(?:शुल्क|फ़?ी)[^.\n]{0,30}(?:भरा|जमा|पाठवा|द्यावे|भरावे)/gu,
  ] },
  { code: "urgency", res: [
    /\b(?:last date (?:is )?today|last day today|today only|only today|valid (?:for|till|until) (?:today|24|48)|within (?:2|3|6|12|24|48)\s*(?:hours?|hrs)|urgent(?:ly)?|immediately|immediate action|right now|act now|hurry|final (?:notice|warning|reminder)|last chance|expires? (?:today|soon|tonight)|(?:will|shall) be (?:blocked|suspended|cancell?ed|closed|deactivated|disconnected)|asap)\b/giu,
    /आज ही|आज अंतिम|अंतिम तिथि आज|तुरंत|तत्काल|जल्दी करें|अभी (?:क्लिक|इंस्टॉल|अप्लाई|आवेदन)|24 घंटे|अंतिम मौका|बंद हो जाएगा|ब्लॉक हो जाएगा|रद्द हो जाएगा/gu,
    /आजच|आजची शेवटची|शेवटची तारीख आज|त्वरित|ताबडतोब|तातडीने|24 तास|शेवटची संधी|बंद होईल|ब्लॉक होईल|रद्द होईल/gu,
  ] },
  { code: "claim_prize", res: [
    /\b(?:congratulations|you (?:have )?won|you (?:have been|are) selected|lucky (?:draw|winner)|click (?:here )?(?:to|and) (?:claim|receive|get|apply|register|activate|verify)|claim (?:your|now)|free (?:gift|laptop|mobile|phone|smartphone|tablet|cycle|gas)|cash ?back|reward points?|prize|bonus)\b/giu,
    /बधाई हो|आप (?:जीत|चुने गए|चुनी गई)|इनाम|लकी ड्रॉ|मुफ्त (?:लैपटॉप|मोबाइल|फोन)|लिंक पर क्लिक|यहाँ क्लिक|दावा करें/gu,
    /अभिनंदन|तुम्ही (?:जिंकले|निवडले)|बक्षीस|मोफत (?:लॅपटॉप|मोबाइल|फोन)|लिंकवर क्लिक|येथे क्लिक|दावा करा/gu,
  ] },
  { code: "threat_legal", res: [
    /\b(?:arrest warrant|digital arrest|money laundering|narcotics|cbi officer|case will be (?:filed|registered)|legal action will|you (?:will|shall) be (?:arrested|prosecuted))\b/giu,
    /गिरफ्तार|वारंट|कानूनी कार्रवाई|डिजिटल अरेस्ट|सीबीआई|मनी लॉन्ड्रिंग/gu,
    /अटक|वॉरंट|कायदेशीर कारवाई|डिजिटल अरेस्ट|सीबीआय/gu,
  ] },
  { code: "secrecy", res: [
    /\b(?:do not|don't|dont) (?:tell|share|inform|disclose)\b[^.\n]{0,25}\b(?:anyone|anybody|family|bank|others|officials?)\b|\bkeep (?:this )?(?:a )?(?:secret|confidential)\b/giu,
    /किसी को (?:मत|न) बता|गोपनीय रखें|राज़ रखें/gu,
    /कोणाला सांगू (?:नका|नये)|गोपनीय ठेवा/gu,
  ] },
  { code: "guaranteed_benefit", res: [
    /\b(?:100\s?% (?:guarantee|guaranteed|approval|sure)|guaranteed (?:approval|loan|scheme|benefit|job)|without (?:any )?(?:documents|verification|interview)|sure ?shot|no documents (?:needed|required)|instant (?:loan|approval)|pre-?approved)\b/giu,
    /100\s?% गारंटी|बिना (?:किसी )?(?:कागज|दस्तावेज)|पक्का (?:मंजूर|मिलेगा)|तुरंत (?:लोन|मंजूरी)/gu,
    /100\s?% हमी|कागदपत्रांशिवाय|नक्की मिळेल|तात्काळ कर्ज/gu,
  ] },
  { code: "agent_commission", res: [
    /\b(?:agent|middleman|commission|dalal|we will (?:get|arrange|do)[^.\n]{0,25}(?:approved|sanction)|contact (?:our|my) (?:agent|officer|executive))\b/giu,
    /एजेंट|दलाल|कमीशन/gu,
    /एजंट|दलाल|कमिशन/gu,
  ] },
  { code: "forward_chain", res: [
    /\bforward (?:this )?(?:message )?to\b|\bshare (?:this )?(?:message )?with (?:\d+|all|your)\b[^.\n]{0,20}\b(?:contacts|friends|groups)\b|\bsend to \d+ (?:people|friends)\b/giu,
    /आगे (?:भेजें|फॉरवर्ड)|फॉरवर्ड करें/gu,
    /पुढे पाठवा|फॉरवर्ड करा/gu,
  ] },
  { code: "remote_access", res: [/\b(?:anydesk|teamviewer|quick ?support|rustdesk|ammyy|airdroid|screen ?share|remote (?:access|support))\b|एनीडेस्क|टीमव्यूअर/giu] },
  { code: "apk_file", res: [/\.(?:apk|xapk)\b|\bapk\b|एपीके|\binstall (?:the |this )?(?:app|application)\b[^.\n]{0,25}\b(?:link|below)\b/giu] },
];
const KYC_RES = [
  /(?:\bkyc\b|केवाईसी|केवायसी)[^.\n]{0,60}(?:\bclick\b|\blink\b|\bdownload\b|\binstall\b|क्लिक|लिंक|डाउनलोड|इंस्टॉल)|(?:\bclick\b|\blink\b|\bdownload\b|क्लिक|लिंक)[^.\n]{0,60}(?:\bkyc\b|केवाईसी|केवायसी)/giu,
  /(?:\baccount\b|खाता|खाते)[^.\n]{0,30}(?:\b(?:will be|is) (?:blocked|suspended|closed|frozen)\b|ब्लॉक|बंद हो|बंद होईल|गोठवले)/giu,
];
const CLAIMS_OFFICIAL = /\b(?:government|govt|ministry|department|sarkar|pm[\s-]?kisan|pmkisan|uidai|aadhaar|rbi|sbi|income tax|digilocker|epfo|nsap|myscheme|beneficiary|scheme|yojana|subsidy)\b|सरकार|शासन|मंत्रालय|विभाग|योजना|सरकारी|लाभार्थी|आधार/iu;

const snippet = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 60);

function runRule(rule: Rule, text: string): string | null {
  for (const re of rule.res) {
    for (const m of text.matchAll(re)) {
      const idx = m.index ?? 0;
      const ctx = text.slice(Math.max(0, idx - 28), idx) + m[0];
      if (rule.neg && rule.neg.test(ctx)) continue;
      return snippet(m[0]);
    }
  }
  return null;
}

/* ------------------------------ scheme comparison ------------------------------ */
const ALIASES: Record<string, string[]> = {
  "pm-kisan": ["pmkisan", "kisansamman", "पीएमकिसान", "किसानसम्मान", "किसानसन्मान"],
  ignoaps: ["indiragandhinationaloldagepension", "ignoaps", "वृद्धावस्थापेंशन", "वृद्धापकाळपेन्शन"],
  ignwps: ["indiragandhinationalwidowpension", "ignwps", "विधवापेंशन", "विधवापेन्शन"],
  igndps: ["indiragandhinationaldisabilitypension", "igndps", "दिव्यांगपेंशन", "दिव्यांगपेन्शन"],
  "shravan-bal": ["shravanbal", "श्रावणबाळ"],
  "post-matric": ["postmatricscholarship", "पोस्टमैट्रिक", "पोस्टमॅट्रिक"],
  nmmss: ["nmmss", "meansmeritscholarship", "meanscummeritscholarship"],
  "pmay-g": ["pmawas", "pmay", "awasyojana", "आवासयोजना"],
  pmjay: ["pmjay", "ayushmanbharat", "आयुष्मानभारत"],
  mjpjay: ["mjpjay", "jyotiraophule", "janarogya", "जनआरोग्य"],
  pmuy: ["ujjwala", "pmuy", "उज्ज्वला", "उज्वला"],
  mgnrega: ["mgnrega", "nrega", "mnrega", "मनरेगा"],
  apy: ["atalpension", "अटलपेंशन", "अटलपेन्शन"],
  ssy: ["sukanya", "सुकन्या"],
  pmmvy: ["matruvandana", "matrivandana", "मातृवंदना"],
};
export const compactText = (s: string) => normaliseText(s).toLowerCase().replace(/[^\p{L}\p{N}\p{M}]/gu, "");

export function findSchemeMentions(text: string): string[] {
  const compact = compactText(text);
  if (!compact) return [];
  return SCHEMES.filter((s) => {
    const keys = [s.title.en, s.title.hi, s.title.mr].filter((x): x is string => !!x).map((t) => compactText(t.replace(/\(.*?\)/g, "")));
    return [...keys, ...(ALIASES[s.id] ?? [])].some((k) => k.length >= 5 && compact.includes(k));
  }).map((s) => s.id);
}

const hostOf = (url: string) => parseUrl(url).host;

/* ------------------------------ main entry ------------------------------ */
export function analyseScamText(input: ScamInput): ScamAnalysis {
  const text = normaliseText(input.text ?? "");
  const lower = text.toLowerCase();
  const trimmed = text.trim();
  if (!trimmed) return { level: "few", score: 0, signals: [], urls: [], schemes: [], actions: [], inputKind: "empty" };

  const found = new Map<ScamSignalCode, string | undefined>();
  const add = (code: ScamSignalCode, evidence?: string) => { if (!found.has(code)) found.set(code, evidence); };

  for (const rule of RULES) {
    const hit = runRule(rule, lower);
    if (hit) add(rule.code, hit);
  }
  const kyc = runRule({ code: "kyc_threat", res: KYC_RES }, lower);
  if (kyc) add("kyc_threat", kyc);

  const schemeIds = findSchemeMentions(text);
  const schemeHosts = schemeIds.map((id) => ({ id, url: SCHEMES.find((s) => s.id === id)?.officialApplyUrl ?? "" }));
  const extraOfficial = schemeHosts.map((s) => hostOf(s.url)).filter(Boolean);

  const urls: AnalysedUrl[] = extractUrls(text).slice(0, 12).map((raw) => {
    const parsed = parseUrl(raw);
    const a = analyseDomain(parsed, extraOfficial);
    a.flags.forEach((f) => add(f, parsed.host || raw));
    return { raw, host: parsed.host, official: a.official, flags: a.flags };
  });

  const nonOfficial = urls.filter((u) => !u.official);
  const claimsOfficial = CLAIMS_OFFICIAL.test(lower) || schemeIds.length > 0;
  if (claimsOfficial && nonOfficial.length) add("official_claim_link", nonOfficial[0].host);
  if (claimsOfficial && (input.channel === "sms_number" || input.channel === "whatsapp" || input.channel === "call")) add("official_claim_channel", input.channel);

  const schemes: SchemeCheck[] = schemeHosts.map(({ id, url }) => {
    const h = hostOf(url);
    const status: SchemeCheck["linkStatus"] = !urls.length ? "none" : urls.every((u) => hostMatches(u.host, h)) ? "matches" : "differs";
    return { schemeId: id, officialUrl: url, linkStatus: status };
  });
  if (schemes.some((s) => s.linkStatus === "differs") && nonOfficial.length) add("scheme_link_mismatch", nonOfficial[0].host);

  const signals: ScamSignal[] = [...found.entries()].map(([code, evidence]) => ({ code, weight: WEIGHTS[code][0], critical: WEIGHTS[code][1], evidence }))
    .sort((a, b) => b.weight - a.weight);
  const score = signals.reduce((n, s) => n + s.weight, 0);
  const level: ScamLevel = signals.some((s) => s.critical) || score >= 6 ? "strong" : score >= 3 ? "some" : "few";

  const codes = new Set(signals.map((s) => s.code));
  const actions: ScamAction[] = ["verify_official"];
  if (urls.length) actions.push("dont_click");
  if (["asks_otp_pin", "asks_aadhaar", "asks_bank", "asks_upi", "fee_demand", "remote_access"].some((c) => codes.has(c as ScamSignalCode))) actions.push("dont_share");
  if (level !== "few") actions.push("report_cybercrime", "block_sender");
  if (codes.has("fee_demand") || codes.has("asks_upi") || codes.has("asks_bank") || codes.has("remote_access")) actions.push("contact_bank_if_paid");
  actions.push("keep_evidence");
  if (level === "few") actions.push("report_cybercrime");

  const onlyUrl = urls.length === 1 && trimmed.replace(urls[0].raw, "").trim().length === 0;
  return { level, score, signals, urls, schemes, actions: [...new Set(actions)], inputKind: onlyUrl ? "url" : "text" };
}
