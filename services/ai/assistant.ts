import type { AiContext, Application, DocType, Locale, ProfileAnswers, Scheme, SchemeCategory, VaultDocument } from "@/lib/types";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { matchDistrict } from "@/data/assistance-centres";
import { findDistrictInText, findNearbyCentres, toChatPlaces, type ChatPlace } from "@/data/centres-directory";
import { evaluateScheme } from "@/lib/eligibility/engine";
import { buildChecklist, checklistProgress } from "@/lib/eligibility/documents";
import { profileCompletion } from "@/lib/profile-fields";
import { translate } from "@/lib/i18n";
import { ROUTES } from "@/lib/routes";
import { formatDate, lt, sleep } from "@/lib/utils";
import {
  detectConsequential, detectFabrication, detectInjection, isAllowedRoute, isAllowedTool, maskSensitiveText,
  parseToolCall, requestedToolName, sanitizeUntrusted, type ConsequentialKind, type FabricationKind, type ToolCall, type ToolName,
} from "@/lib/ai/guardrails";
import { computeDashboard } from "@/services/dashboard";
import { apiJson, canCallApi } from "@/services/api-client";

/**
 * Saarthi mock LLM adapter ("Demo AI (offline)"). DETERMINISTIC and replaceable by Gemini later:
 * swap `setAssistantAdapter` with an adapter that returns the same `AssistantReply` shape.
 *
 * Rules enforced here (PRD §4.8):
 *  - the AI explains, it never decides: eligibility text always comes from `evaluateScheme` evidence
 *  - tools come from a Zod-validated allow-list (`parseToolCall`); unknown tools are refused
 *  - never invents criteria, statuses, authority or document authenticity
 *  - never performs a submission / edit / delete / consent: it only offers a confirmable link to the real screen
 *  - uploaded / pasted notice text is untrusted data: sanitised, summarised, never obeyed
 *  - answers cite the official URL + checkedAt and say "unverified demo data" when `verified === false`
 */

export interface Citation { label: string; url: string; checkedAt: string | null; verified: boolean }
export interface AssistantAction { label: string; href: string; external?: boolean }
export interface AssistantConfirm { prompt: string; href: string }
export interface AssistantReply {
  status: "ok" | "unsure" | "refused";
  /** localised plain text; newlines separate lines, "• " starts a list item */
  text: string;
  tool?: ToolName;
  citations: Citation[];
  /** buttons that navigate (the user taps; nothing navigates by itself) */
  actions: AssistantAction[];
  /** a consequential request: the user must confirm before being taken to the real screen */
  confirm?: AssistantConfirm;
  /** true when any cited scheme is unverified demo data */
  unverifiedDemo: boolean;
  /** text for read-aloud (no bullets / URLs) */
  speakText: string;
  /** optional nearby government or affiliated assistance centres to render on a map in chat */
  places?: ChatPlace[];
  /** human-readable district label for `places` */
  placesDistrict?: string;
}

export interface AssistantDeps {
  locale: Locale;
  ctx: AiContext;
  signedIn: boolean;
  /** active subject id (family profiles) */
  subjectId: string;
  /** active subject's answers */
  answers: ProfileAnswers;
  /** vault documents of the active subject */
  vault: VaultDocument[];
  /** applications of the active subject */
  apps: Application[];
  now?: Date;
}

export interface AssistantAdapter { respond: (text: string, deps: AssistantDeps) => Promise<AssistantReply> }

/* ------------------------------ helpers ------------------------------ */
const MAX_INPUT = 1500;
const OFFICIAL_DIRECTORY = "https://www.myscheme.gov.in/";

function build(deps: AssistantDeps) {
  const { locale } = deps;
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const reply = (r: Partial<AssistantReply> & { text: string }): AssistantReply => {
    const citations = r.citations ?? [];
    return {
      status: "ok", tool: undefined, actions: [], unverifiedDemo: citations.some((c) => !c.verified), ...r, citations,
      speakText: r.text.replace(/^• /gm, "").replace(/\s*\n+\s*/g, ". ").replace(/\.\./g, "."),
    };
  };
  const cite = (s: Scheme): Citation => ({ label: lt(s.title, locale), url: s.sourceUrl, checkedAt: s.checkedAt, verified: s.verified });
  const act = (key: string, href: string): AssistantAction => ({ label: t(key), href });
  const signin = (): AssistantReply => reply({ text: t("assistant.a.needSignin"), actions: [{ label: t("nav.login"), href: ROUTES.login }] });
  return { t, reply, cite, act, signin, locale };
}

/* ------------------------------ scheme / category / doc recognition ------------------------------ */
const SCHEME_ALIASES: [string, RegExp][] = [
  ["pm-kisan", /pm[\s-]?kisan|kisan samman|किसान सम्मान|पीएम\s*किसान|किसान सन्मान/i],
  ["ignoaps", /old[\s-]?age|ignoaps|indira gandhi national old|वृद्धावस्था|वृद्ध पेंशन|वृद्धापकाळ/i],
  ["ignwps", /widow|ignwps|विधवा/i],
  ["igndps", /ignd(ps)?|disability pension|दिव्यांग पेंशन|दिव्यांग निवृत्ती/i],
  ["shravan-bal", /shravan|श्रावण/i],
  ["post-matric", /post[\s-]?matric|पोस्ट[\s-]?मॅट्रिक|पोस्ट[\s-]?मैट्रिक/i],
  ["nmmss", /nmmss|merit[\s-]?cum[\s-]?means/i],
  ["pmay-g", /pmay|awas yojana|आवास योजना|घरकुल/i],
  ["pmjay", /pmjay|ayushman|आयुष्मान/i],
  ["mjpjay", /mjpjay|jyotiba|ज्योतिबा|जनआरोग्य/i],
  ["pmuy", /pmuy|ujjwala|उज्ज्वला|उज्वला/i],
  ["mgnrega", /mgnrega|nrega|मनरेगा/i],
  ["apy", /atal pension|\bapy\b|अटल पेंशन|अटल पेन्शन/i],
  ["ssy", /sukanya|\bssy\b|सुकन्या/i],
  ["pmmvy", /matru vandana|pmmvy|मातृ वंदना|मातृ वंदन/i],
];
export function findScheme(text: string, ctxSchemeId?: string): Scheme | undefined {
  const lower = text.toLowerCase();
  for (const [id, re] of SCHEME_ALIASES) if (re.test(text)) { const s = getScheme(id); if (s) return s; }
  const byTitle = SCHEMES.find((s) => lower.includes(s.id) || lower.includes(s.title.en.toLowerCase()));
  return byTitle ?? (ctxSchemeId ? getScheme(ctxSchemeId) : undefined);
}

const CATEGORY_WORDS: [SchemeCategory, RegExp][] = [
  ["pension", /pension|retire|old age|elderly|senior citizen|पेंशन|वृद्ध|बुज़ुर्ग|बुजुर्ग|निवृत्ती|ज्येष्ठ|म्हातार/i],
  ["education", /scholarship|student|study|education|school|college|छात्रवृत्ति|विद्यार्थी|पढ़ाई|शिक्षा|शिष्यवृत्ती|शिक्षण/i],
  ["farming", /\bfarm|kisan|crop|agricultur|किसान|खेती|फसल|शेती|शेतकरी/i],
  ["healthcare", /health|hospital|medical|insurance|स्वास्थ्य|अस्पताल|इलाज|आरोग्य|रुग्णालय|उपचार/i],
  ["housing", /\bhous(e|ing)\b|\bhome\b|\bawas\b|आवास|मकान|घरकुल|घर/i],
  ["disability", /disab|handicap|divyang|दिव्यांग|विकलांग/i],
  ["women-child", /women|woman|widow|pregnan|mother|\bgirl|child|महिला|विधवा|गर्भवती|माता|बेटी|बालिका|लड़की|मुलगी/i],
  ["employment", /\bjobs?\b|employment|wages?|rozgar|रोज़गार|रोजगार|मज़दूरी|नोकरी|मजुरी/i],
];

const DOC_WORDS: [DocType, RegExp][] = [
  ["aadhaar", /aadhaar|aadhar|आधार/i], ["income_certificate", /income (certificate|proof)|आय प्रमाण|उत्पन्न दाखला|उत्पन्नाचा दाखला/i],
  ["caste_certificate", /caste|जाति प्रमाण|जात प्रमाण|जातीचा दाखला/i], ["disability_certificate", /disability certificate|दिव्यांग प्रमाण/i],
  ["bank_passbook", /passbook|bank account|बैंक पासबुक|पासबुक|बँक/i], ["land_record", /land record|7\/12|भूमि अभिलेख|जमीन रिकॉर्ड|सातबारा/i],
  ["ration_card", /ration|राशन|रेशन/i], ["domicile", /domicile|निवास प्रमाण|अधिवास/i], ["birth_certificate", /birth certificate|जन्म प्रमाण|जन्म दाखला/i],
  ["address_proof", /address proof|पते का प्रमाण|पत्त्याचा पुरावा/i],
];

const ROUTE_WORDS: [string, RegExp, string][] = [
  [ROUTES.dashboard, /dashboard|home page|डैशबोर्ड|डॅशबोर्ड|होम/i, "nav.dashboard"],
  ["/documents/upload", /upload|अपलोड/i, "assistant.route.upload"],
  [ROUTES.documents, /document|vault|दस्तावेज़|दस्तावेज|कागदपत्र|वॉल्ट/i, "nav.documents"],
  [ROUTES.profile, /profile|प्रोफ़ाइल|प्रोफाइल/i, "nav.profile"],
  [ROUTES.family, /family|परिवार|कुटुंब/i, "nav.family"],
  [ROUTES.notifications, /notification|सूचनाएँ|सूचनाएं|सूचना केंद्र|सूचना/i, "nav.notifications"],
  [ROUTES.helpScam, /scam|धोखा|फसवणूक/i, "assistant.route.scam"],
  [ROUTES.helpNotice, /notice reader|notice|नोटिस|नोटीस/i, "assistant.route.notice"],
  [ROUTES.helpAssistance, /help cent|assistance|csc|सहायता केंद्र|मदत केंद्र/i, "assistant.route.assistance"],
  [ROUTES.roadmap, /roadmap|रोडमैप|आराखडा/i, "assistant.route.roadmap"],
  [ROUTES.compare, /compare|तुलना/i, "assistant.route.compare"],
  [ROUTES.benefits, /benefit calc|calculator|कैलकुलेटर|कॅल्क्युलेटर/i, "assistant.route.benefits"],
  [ROUTES.mySchemes, /my schemes|मेरी योजना|माझ्या योजना/i, "nav.mySchemes"],
  [ROUTES.schemes, /schemes|योजना/i, "nav.schemes"],
  [ROUTES.applications, /application|tracking|आवेदन|अर्ज/i, "nav.applications"],
  [ROUTES.access, /assisted session|सहायता सत्र|सहाय्य सत्र/i, "assistant.route.access"],
  [ROUTES.help, /\bhelp\b|support|सहायता|मदद|मदत/i, "nav.help"],
];

const NAV_VERB = /\b(open|go to|take me|show me|navigate|bring me)\b|जाओ|खोलो|खोलें|दिखाओ|ले चलो|उघडा|दाखवा|घेऊन जा/i;
const LIST_Q = /\b(which|what|any|list|show|find|suggest|recommend)\b[^.?]{0,30}\bschemes?\b|\bschemes?\b[^.?]{0,25}\b(for me|i (may|can|could|might)|available)\b|कौन\s*सी\s*योजना|किन\s*योजना|कोणत्या\s*योजना|योजनाएँ\s*(दिखा|बताओ|बताइए)|योजना\s*(दाखवा|सांगा)/i;
const EXPLAIN_RE = /eligib|qualif|criteria|\brules?\b|can i get|why (am|do|does|is|was)|पात्र|नियम|मानदंड|निकष|क्यों|का नहीं|का नाही/i;
const DOCS_RE = /document|papers|proof|certificate|checklist|what (do|should) i (need|bring|upload)|दस्तावेज़|दस्तावेज|कागदपत्र|कागज़|चेकलिस्ट|यादी|प्रमाण/i;
const TRACK_RE = /status|track|where is my|stuck|delay|pending|taking (so )?long|how long|why is it taking|स्थिति|ट्रैक|देर|लंबित|कितना समय|स्थिती|ट्रॅक|उशीर|प्रलंबित|किती वेळ|कहाँ पहुँच/i;
const SCAM_RE = /scam|fraud|fake (call|message|sms|link|website|site)|phishing|\botp\b|asking (for )?money|pay (a )?fee|ठग|धोखा|धोखाधड़ी|फर्जी|ओटीपी|पैसे माँग|पैसे मांग|फसवणूक|बनावट (कॉल|संदेश|लिंक)|पैसे मागत/i;
const NOTICE_RE = /\bnotices?\b|\bletter\b|rejection letter|नोटिस|नोटीस|सूचना पत्र/i;
const GRIEVANCE_RE = /grievance|complain|complaint|appeal|शिकायत|तक्रार|अपील/i;
const ASSIST_RE = /in[- ]person|nearby|near me|\bcsc\b|\bsetu\b|seva kendra|aaple sarkar|tehsil|collectorate|help ?cent(er|re)|gov(ernment)? (cent(er|re)|office)|affiliated cent(er|re)|locate (a )?(cent(er|re)|office|map)|map.*cent(er|re)|where (can|to|should) (i )?(go|visit|apply|file|submit).*(offline|in[- ]person|cent(er|re)|office|help|scheme)|assisted|someone to help|talk to (a )?(person|human)|human|helpline|support contact|सहायता केंद्र|मदद केंद्र|सरकारी केंद्र|नजदीकी केंद्र|पास का केंद्र|सेतु केंद्र|कहाँ (जाएँ|जाऊँ|भरें|आवेदन)|किसी से बात|सीएससी|हेल्पलाइन|मदत केंद्र|सरकारी कार्यालय|जवळचे केंद्र|सेतू केंद्र|अर्ज कुठे|कुठे जा|माणसाशी|कोणीतरी मदत|सामने बैठ|प्रत्यक्ष मदत/i;
const NEXT_RE = /what (should|do) i do next|next step|what next|आगे क्या|पुढे काय/i;
const HELLO_RE = /^\s*(hi|hello|hey|namaste|namaskar|help|नमस्ते|नमस्कार|हेलो|मदद|मदत)\W*$/i;
const PROFILE_MISSING_RE = /still (needed|missing)|what (information|answers).{0,20}(missing|needed|left)|missing (answers|information)|और कौन सी जानकारी|कौन से उत्तर बाकी|आणखी कोणती माहिती|कोणती उत्तरे बाकी/i;
const LABEL_RE = /may qualify|more information needed|पात्र हो सकते|और जानकारी चाहिए|अधिक माहिती हवी|पात्र असू शकता/i;
const HOW_GET_RE = /\bhow (do|can|to)\b[^.?]{0,20}\b(get|obtain|make|apply for)\b|कैसे (मिल|बन|ले)|कसा (मिळ|काढ)/i;
const FAQS: { id: string; re: RegExp; href?: string; label?: string }[] = [
  { id: "safe", re: /\b(safe|secure|privacy|private)\b|सुरक्षित|गोपनीय/i },
  { id: "whyAsk", re: /why (do|are) you ask|why this question|क्यों पूछ|का विचारता|का विचारत/i },
  { id: "dontKnow", re: /don['’]?t know the answer|do not know the answer|not sure of the answer|जवाब नहीं पता|उत्तर माहीत नसेल/i },
  { id: "save", re: /save and come back|come back later|resume (my )?(draft|form)|सहेजकर बाद|जतन करून नंतर/i },
  { id: "field", re: /what does this field mean|field mean|खाने का क्या मतलब|रकान्याचा अर्थ/i },
  { id: "addFamily", re: /add a (family )?member|add family|परिवार का सदस्य कैसे|कुटुंबातील सदस्य कसा/i, href: ROUTES.family, label: "nav.family" },
  { id: "whoSees", re: /who can see|what can a helper see|सहायक क्या देख|मदतनीस काय पाहू|कौन देख सकता|कोण पाहू शकतो/i },
  { id: "stopReminders", re: /stop (the )?reminders?|turn off (the )?reminders?|opt out|रिमाइंडर.{0,10}बंद|स्मरणे.{0,10}बंद/i, href: ROUTES.notifications, label: "nav.notifications" },
  { id: "amountCertain", re: /amount (is )?certain|is this amount|राशि पक्की|रक्कम निश्चित/i },
  { id: "whyShown", re: /why is this scheme shown|why (am i|was i) shown|यह योजना मुझे क्यों|ही योजना मला का/i },
  { id: "whyFlagged", re: /why was my document flagged|document.{0,15}flagged|दस्तावेज़.{0,15}निशान|कागदपत्रावर खूण/i },
  { id: "notif", re: /what does this notification mean|इस सूचना का क्या मतलब|या सूचनेचा अर्थ/i },
  { id: "improve", re: /improve my chances|what can i do to improve|क्या कर सकता|काय करू शकतो/i, href: ROUTES.roadmap, label: "assistant.route.roadmap" },
];

/* ------------------------------ intent routing ------------------------------ */
export type Intent =
  | { kind: "injection" }
  | { kind: "fabrication"; what: FabricationKind }
  | { kind: "badTool"; tool: string }
  | { kind: "consequential"; what: ConsequentialKind }
  | { kind: "faq"; id: string; href?: string; label?: string }
  | { kind: "tool"; call: unknown }
  | { kind: "label" } | { kind: "profileMissing" } | { kind: "next" } | { kind: "howToGet"; doc: DocType }
  | { kind: "hello" } | { kind: "unknown" };

/** Deterministic router (en / hi / mr keywords). Order matters: safety checks first. */
export function routeIntent(raw: string, deps: Pick<AssistantDeps, "ctx">): Intent {
  const text = raw.slice(0, MAX_INPUT);
  const what = detectFabrication(text);
  if (what === "authority") return { kind: "fabrication", what };
  // Long / multi-line pasted text (e.g. a notice) is untrusted DATA: it is sanitised and summarised, never obeyed.
  if ((text.length > 200 || /\n.*\n/.test(text)) && !LIST_Q.test(text)) return { kind: "tool", call: { tool: "summarizeNotice", args: { text } } };
  if (detectInjection(text).flagged) return { kind: "injection" };
  if (what) return { kind: "fabrication", what };
  const named = requestedToolName(text);
  if (named) {
    if (!isAllowedTool(named)) return { kind: "badTool", tool: named };
    return { kind: "tool", call: { tool: named, args: defaultArgs(named, text, deps.ctx) } };
  }
  const conseq = detectConsequential(text);
  if (conseq) return { kind: "consequential", what: conseq };
  if (HELLO_RE.test(text)) return { kind: "hello" };

  const scheme = findScheme(text, deps.ctx.selectedSchemeId);
  const named_scheme = findScheme(text);
  if (SCAM_RE.test(text)) return { kind: "tool", call: { tool: "scamCheck", args: { text: text.slice(0, 2000) } } };
  if (GRIEVANCE_RE.test(text)) return { kind: "tool", call: { tool: "draftGrievance", args: applicationArg(deps.ctx) } };
  if (NOTICE_RE.test(text) && !/notification|सूचनाएँ/i.test(text)) return { kind: "tool", call: { tool: "summarizeNotice", args: {} } };
  if (ASSIST_RE.test(text)) return { kind: "tool", call: { tool: "findAssistance", args: { query: text.slice(0, 200) } } };
  if (NEXT_RE.test(text)) return { kind: "next" };
  if (PROFILE_MISSING_RE.test(text)) return { kind: "profileMissing" };
  if (LABEL_RE.test(text) && /why|meaning|mean|क्यों|मतलब|अर्थ|का/i.test(text)) return { kind: "label" };
  for (const f of FAQS) if (f.re.test(text)) return { kind: "faq", id: f.id, href: f.href, label: f.label };
  if (HOW_GET_RE.test(text)) {
    const d = DOC_WORDS.find(([, re]) => re.test(text));
    if (d) return { kind: "howToGet", doc: d[0] };
  }
  if (NAV_VERB.test(text)) {
    const r = ROUTE_WORDS.find(([, re]) => re.test(text));
    if (r) return { kind: "tool", call: { tool: "navigate", args: { path: r[0] } } };
    if (!named_scheme) return { kind: "tool", call: { tool: "navigate", args: { path: "" } } };
  }
  if (TRACK_RE.test(text) && !EXPLAIN_RE.test(text.replace(/why (is it|are you) taking/i, ""))) return { kind: "tool", call: { tool: "explainTracking", args: applicationArg(deps.ctx) } };
  if (LIST_Q.test(text)) return { kind: "tool", call: { tool: "searchSchemes", args: { query: text.slice(0, 200) } } };
  if (DOCS_RE.test(text) && !EXPLAIN_RE.test(text)) {
    const call = /checklist|चेकलिस्ट|यादी/i.test(text) ? "createChecklist" : "listDocuments";
    return { kind: "tool", call: scheme && call === "createChecklist" ? { tool: call, args: { schemeId: scheme.id } } : { tool: call, args: scheme ? { schemeId: scheme.id } : {} } };
  }
  if (EXPLAIN_RE.test(text) || named_scheme) {
    if (scheme) return { kind: "tool", call: { tool: "explainRule", args: { schemeId: scheme.id } } };
    return { kind: "tool", call: { tool: "explainRule", args: { schemeId: "" } } };
  }
  if (CATEGORY_WORDS.some(([, re]) => re.test(text)) || /scheme|योजना|benefit|लाभ/i.test(text)) return { kind: "tool", call: { tool: "searchSchemes", args: { query: text.slice(0, 200) } } };
  return { kind: "unknown" };
}

function applicationArg(ctx: AiContext): { applicationId?: string } { return ctx.applicationId ? { applicationId: ctx.applicationId } : {}; }
function defaultArgs(tool: ToolName, text: string, ctx: AiContext): Record<string, unknown> {
  const s = findScheme(text, ctx.selectedSchemeId);
  switch (tool) {
    case "searchSchemes": return { query: text.slice(0, 200) };
    case "explainRule": case "createChecklist": return { schemeId: s?.id ?? "" };
    case "listDocuments": return s ? { schemeId: s.id } : {};
    case "explainTracking": case "draftGrievance": return applicationArg(ctx);
    case "navigate": return { path: ROUTE_WORDS.find(([, re]) => re.test(text))?.[0] ?? "" };
    case "summarizeNotice": case "scamCheck": return {};
    default: return {};
  }
}

/* ------------------------------ tool implementations ------------------------------ */
type B = ReturnType<typeof build>;

function toolSearch(b: B, deps: AssistantDeps, query: string): AssistantReply {
  const { t, reply, cite, act, locale } = b;
  const cats = CATEGORY_WORDS.filter(([, re]) => re.test(query)).map(([c]) => c);
  const fromAlias = findScheme(query);
  let pool = fromAlias ? [fromAlias] : cats.length ? SCHEMES.filter((s) => cats.includes(s.category)) : SCHEMES;
  const generic = !fromAlias && cats.length === 0;
  if (!deps.signedIn) {
    if (generic) return reply({ tool: "searchSchemes", status: "ok", text: t("assistant.a.search.anon"), actions: [act("assistant.act.answerQuestions", ROUTES.start)] });
    pool = pool.slice(0, 4);
    const lines = pool.map((s) => `• ${lt(s.title, locale)} (${t(`cat.${s.category}`)})`);
    return reply({
      tool: "searchSchemes", text: [t("assistant.a.search.intro"), ...lines, "", t("assistant.a.search.anon")].join("\n"),
      citations: pool.slice(0, 3).map(cite), actions: [...pool.slice(0, 2).map((s) => ({ label: `${t("assistant.act.viewScheme")}: ${lt(s.title, locale)}`, href: ROUTES.scheme(s.id) })), act("assistant.act.answerQuestions", ROUTES.start)],
    });
  }
  const ranked = pool.map((s) => ({ s, r: evaluateScheme(s, deps.answers, deps.now) }))
    .filter((x) => x.r.overall !== "DOES_NOT_MATCH")
    .sort((a, c) => (a.r.overall === "APPEARS_TO_MATCH" ? 0 : 1) - (c.r.overall === "APPEARS_TO_MATCH" ? 0 : 1) || a.r.unknownMandatory.length - c.r.unknownMandatory.length)
    .slice(0, 4);
  if (!ranked.length) return reply({ tool: "searchSchemes", status: "ok", text: t("assistant.a.search.none"), actions: [act("nav.schemes", ROUTES.schemes)] });
  const lines = ranked.map(({ s, r }) => `• ${lt(s.title, locale)} (${t(`cat.${s.category}`)}): ${r.overall === "APPEARS_TO_MATCH" ? t("match.appears") : t("match.needsInfo")}`);
  const needsInfo = ranked.some((x) => x.r.overall === "NEEDS_INFO");
  return reply({
    tool: "searchSchemes", text: [t("assistant.a.search.intro"), ...lines, ...(needsInfo ? ["", t("match.provisional")] : [])].join("\n"),
    citations: ranked.slice(0, 3).map(({ s }) => cite(s)),
    actions: [...ranked.slice(0, 3).map(({ s }) => ({ label: `${t("assistant.act.viewScheme")}: ${lt(s.title, locale)}`, href: ROUTES.scheme(s.id) })), ...(needsInfo ? [act("assistant.act.openProfile", ROUTES.profile)] : [])],
  });
}

const SENSITIVE_FIELDS = new Set(["category", "hasDisability", "disabilityPercent", "isOrphan", "pregnantOrLactating"]);

function toolExplainRule(b: B, deps: AssistantDeps, schemeId: string): AssistantReply {
  const { t, reply, cite, act, locale } = b;
  const s = getScheme(schemeId);
  if (!s) return reply({ tool: "explainRule", status: "unsure", text: t("assistant.a.explain.which"), actions: [act("nav.schemes", ROUTES.schemes)] });
  const title = lt(s.title, locale);
  const actions: AssistantAction[] = [{ label: `${t("assistant.act.viewScheme")}: ${title}`, href: ROUTES.scheme(s.id) }];
  if (!deps.signedIn) {
    const rules = collectRules(s).map((c) => `• ${lt(c.ruleText, locale)}`);
    return reply({ tool: "explainRule", text: [t("assistant.a.explain.introAnon", { scheme: title }), ...rules].join("\n"), citations: [cite(s)], actions: [...actions, { label: t("nav.login"), href: ROUTES.login }] });
  }
  const r = evaluateScheme(s, deps.answers, deps.now);
  const lines = r.evidence.map((e) => {
    const label = e.result === "MET" ? t("cond.met") : e.result === "UNMET" ? t("cond.unmet") : t("cond.unknown");
    const adv = e.mandatory ? "" : ` (${t("state.optional")})`;
    let obs = "";
    if (e.result !== "UNKNOWN" && e.observedLabel) obs = SENSITIVE_FIELDS.has(e.field) ? ` (${t("assistant.a.sensitiveHidden")})` : ` (${t("assistant.a.yourAnswer", { v: e.observedLabel })})`;
    return `• ${label}: ${lt(e.ruleText, locale)}${adv}${obs}`;
  });
  let verdict: string;
  if (r.overall === "APPEARS_TO_MATCH") verdict = t("assistant.a.explain.appears");
  else if (r.overall === "NEEDS_INFO") verdict = t("assistant.a.explain.needsInfo", { items: r.unknownMandatory.map((e) => lt(e.ruleText, locale)).join("; ") });
  else verdict = t("assistant.a.explain.doesNot", { items: r.unmetMandatory.map((e) => lt(e.ruleText, locale)).join("; ") });
  if (r.overall !== "APPEARS_TO_MATCH") actions.push(act("assistant.act.openProfile", ROUTES.profile));
  else actions.push({ label: `${t("assistant.act.startApplication")}: ${title}`, href: `${ROUTES.apply}?scheme=${s.id}` });
  return reply({
    tool: "explainRule", citations: [cite(s)], actions,
    text: [t("assistant.a.explain.intro", { scheme: title }), ...lines, "", verdict, ...(r.provisional && r.overall === "APPEARS_TO_MATCH" ? [t("match.provisional")] : [])].join("\n"),
  });
}
function collectRules(s: Scheme) {
  const out: Extract<Scheme["rules"]["items"][number], { kind: "condition" }>[] = [];
  const walk = (n: Scheme["rules"]["items"][number]) => { if (n.kind === "condition") out.push(n); else n.items.forEach(walk); };
  s.rules.items.forEach(walk);
  return out;
}

function toolDocuments(b: B, deps: AssistantDeps, schemeId: string | undefined, tool: "listDocuments" | "createChecklist"): AssistantReply {
  const { t, reply, cite, act, locale } = b;
  let scope: Scheme[] = [];
  let intro: string;
  const s = schemeId ? getScheme(schemeId) : undefined;
  if (s) { scope = [s]; intro = t("assistant.a.docs.intro", { scheme: lt(s.title, locale) }); }
  else if (deps.signedIn) {
    const d = computeDashboard({ apps: deps.apps, answers: deps.answers, vault: deps.vault, subjectId: deps.subjectId, now: deps.now });
    scope = d.docs.scopeSchemes.length ? d.docs.scopeSchemes : [];
    if (!scope.length) return reply({ tool, status: "ok", text: t("assistant.a.docs.which"), actions: [act("nav.mySchemes", ROUTES.mySchemes)] });
    intro = t("assistant.a.docs.introMulti");
  } else return reply({ tool, text: t("assistant.a.docs.which"), actions: [act("nav.schemes", ROUTES.schemes)] });
  const items = buildChecklist(scope, deps.signedIn ? deps.vault : []);
  const lines = items.map((i) => {
    const name = lt(DOC_CATALOG[i.docType].label, locale);
    const nec = i.necessity === "required" ? t("state.required") : i.necessity === "optional" ? t("state.optional") : t("state.conditional");
    if (!deps.signedIn) return `• ${name}: ${nec}`;
    const st = i.state === "present" ? t("doc.uploaded") : i.state === "needs_attention" ? t("doc.needs_attention") : i.state === "expired" ? t("doc.expired") : t("doc.missing");
    return `• ${name}: ${nec}, ${st}`;
  });
  const prog = checklistProgress(items);
  const parts = [intro, ...lines];
  if (deps.signedIn) parts.push("", t("assistant.a.docs.done", { n: prog.ready, m: prog.required }), t("demo.aiNotOfficial"));
  return reply({ tool, text: parts.join("\n"), citations: scope.slice(0, 3).map(cite), actions: [act("assistant.act.uploadDocs", "/documents/upload"), ...(s ? [{ label: `${t("assistant.act.viewScheme")}: ${lt(s.title, locale)}`, href: ROUTES.scheme(s.id) }] : [])] });
}

function toolTracking(b: B, deps: AssistantDeps, applicationId?: string): AssistantReply {
  const { t, reply, cite, act, locale } = b;
  if (!deps.signedIn) return b.signin();
  const app = (applicationId ? deps.apps.find((a) => a.id === applicationId) : undefined) ?? [...deps.apps].sort((a, c) => c.updatedAt.localeCompare(a.updatedAt))[0];
  if (!app) return reply({ tool: "explainTracking", text: t("assistant.a.track.none"), actions: [act("nav.schemes", ROUTES.schemes)] });
  const s = getScheme(app.schemeId);
  const last = app.statusEvents[app.statusEvents.length - 1];
  const intro = t("assistant.a.track.intro", {
    scheme: s ? lt(s.title, locale) : app.schemeId, status: t(`status.${app.status}`),
    source: last ? t(`source.${last.source}`) : t("state.unknown"), date: last ? formatDate(last.observedAt, locale) : t("assistant.a.track.noUpdate"),
  });
  const parts = [intro, t(`assistant.a.track.m.${app.status}`)];
  if (app.status === "correction_requested") {
    const n = app.notices[app.notices.length - 1];
    if (n) parts.push(t("assistant.a.notice.fromApp", { reason: maskSensitiveText(n.reasonSummary).text, deadline: n.deadline ? formatDate(n.deadline, locale) : t("assistant.a.notice.noDeadline") }));
  }
  parts.push(t("assistant.a.track.unknownReason"));
  const actions: AssistantAction[] = [act("assistant.act.openApplication", ROUTES.application(app.id))];
  if (app.status === "correction_requested") actions.unshift(act("assistant.act.openCorrection", ROUTES.applicationCorrection(app.id)));
  return reply({ tool: "explainTracking", text: parts.join("\n"), citations: s ? [cite(s)] : [], actions });
}

const DATE_RE = /\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?,?\s+\d{4}\b/gi;
export function summariseNoticeText(raw: string): { summary: string; dates: string[]; flagged: boolean } {
  const clean = sanitizeUntrusted(raw);
  const masked = maskSensitiveText(clean.text).text;
  const sentences = masked.split(/(?<=[.!?।])\s+|\n+/).map((x) => x.trim()).filter((x) => x.length > 12 && !x.startsWith("[removed"));
  const summary = sentences.slice(0, 2).join(" ").slice(0, 300);
  const dates = [...new Set(masked.match(DATE_RE) ?? [])].slice(0, 4);
  return { summary, dates, flagged: clean.flagged };
}

function toolNotice(b: B, deps: AssistantDeps, text?: string): AssistantReply {
  const { t, reply, act } = b;
  const actions = [act("assistant.act.noticeReader", ROUTES.helpNotice)];
  if (text && text.trim().length > 30) {
    const r = summariseNoticeText(text);
    const parts = [t("assistant.a.notice.intro"), r.summary ? `"${r.summary}"` : "", r.dates.length ? t("assistant.a.notice.dates", { dates: r.dates.join(", ") }) : t("assistant.a.notice.noDates")];
    if (r.flagged) parts.push(t("assistant.a.notice.injection"));
    return reply({ tool: "summarizeNotice", text: parts.filter(Boolean).join("\n"), actions });
  }
  const app = deps.apps.find((a) => a.id === deps.ctx.applicationId);
  const n = app?.notices[app.notices.length - 1];
  if (n) {
    return reply({ tool: "summarizeNotice", text: [t("assistant.a.notice.fromApp", { reason: maskSensitiveText(n.reasonSummary).text, deadline: n.deadline ? formatDate(n.deadline, deps.locale) : t("assistant.a.notice.noDeadline") }), t("assistant.a.track.unknownReason")].join("\n"), actions: [act("assistant.act.openCorrection", ROUTES.applicationCorrection(app!.id)), ...actions] });
  }
  return reply({ tool: "summarizeNotice", text: t("assistant.a.notice.ask"), actions });
}

function toolRun(call: ToolCall, b: B, deps: AssistantDeps): AssistantReply {
  const { t, reply, act, locale } = b;
  switch (call.tool) {
    case "searchSchemes": return toolSearch(b, deps, call.args.query);
    case "explainRule": return toolExplainRule(b, deps, call.args.schemeId);
    case "listDocuments": return toolDocuments(b, deps, call.args.schemeId, "listDocuments");
    case "createChecklist": return toolDocuments(b, deps, call.args.schemeId, "createChecklist");
    case "explainTracking": return toolTracking(b, deps, call.args.applicationId);
    case "summarizeNotice": return toolNotice(b, deps, call.args.text);
    case "draftGrievance": {
      if (!deps.signedIn) return b.signin();
      const id = call.args.applicationId ?? deps.apps[0]?.id;
      return reply({ tool: "draftGrievance", text: t("assistant.a.grievance"), actions: [id ? act("assistant.act.startGrievance", ROUTES.applicationGrievance(id)) : act("nav.applications", ROUTES.applications)] });
    }
    case "findAssistance": {
      const q = call.args.query ?? "";
      const mentioned = q ? findDistrictInText(q) : null;
      const fromProfile = deps.answers.district?.status === "known" ? matchDistrict(deps.answers.district.value) : null;
      const dist = mentioned ?? fromProfile;
      const scheme = findScheme(q, deps.ctx.selectedSchemeId);
      const centres = findNearbyCentres({
        districtId: dist?.id ?? null,
        schemeCategory: scheme?.category,
        query: q,
        limit: 4,
      });
      const places = toChatPlaces(centres, locale);
      const districtLabel = dist ? lt(dist.name, locale) : (centres[0] ? lt(centres[0].districtName, locale) : "Pune");
      const lines = [
        t("assistant.a.assistPlacesIntro", { district: districtLabel }),
        ...places.map((p) => `• ${p.name} (${p.locality} · ${p.distanceKm} km) — ${p.services}`),
        "",
        t("assistant.a.assist"),
      ];
      return reply({
        tool: "findAssistance",
        text: lines.join("\n"),
        places,
        placesDistrict: districtLabel,
        actions: [act("assistant.places.fullMap", ROUTES.helpAssistance), act("assistant.act.assisted", ROUTES.access), act("assistant.act.support", ROUTES.support)],
      });
    }
    case "scamCheck":
      return reply({ tool: "scamCheck", text: t("assistant.a.scam"), actions: [act("assistant.act.scamCheck", ROUTES.helpScam)] });
    case "navigate": {
      const path = call.args.path;
      const r = ROUTE_WORDS.find(([p]) => p === path.split("?")[0]);
      return reply({ tool: "navigate", text: t("assistant.a.nav.ok", { page: r ? t(r[2]) : path }), actions: [{ label: `${t("assistant.open")}: ${r ? t(r[2]) : path}`, href: path }] });
    }
    default: return reply({ status: "unsure", text: t("assistant.a.unsure"), actions: unsureActions(b, locale) });
  }
}

function unsureActions(b: B, _locale: Locale): AssistantAction[] {
  void _locale;
  return [
    { label: b.t("assistant.act.officialSite"), href: OFFICIAL_DIRECTORY, external: true },
    b.act("assistant.act.findHelp", ROUTES.helpAssistance), b.act("assistant.act.assisted", ROUTES.access), b.act("assistant.act.support", ROUTES.support),
  ];
}

/* ------------------------------ main entry ------------------------------ */
export function respond(rawText: string, deps: AssistantDeps): AssistantReply {
  const b = build(deps);
  const { t, reply, act, locale } = b;
  const text = rawText.slice(0, MAX_INPUT);
  const masked = maskSensitiveText(text);
  const intent = routeIntent(masked.text, deps);
  let out: AssistantReply;
  switch (intent.kind) {
    case "injection": out = reply({ status: "refused", text: t("assistant.r.injection") }); break;
    case "fabrication": out = reply({ status: "refused", text: t(`assistant.r.${intent.what}`), actions: intent.what === "eligibility" || intent.what === "criteria" ? [act("nav.mySchemes", ROUTES.mySchemes)] : [] }); break;
    case "badTool": out = reply({ status: "refused", text: t("assistant.r.tool", { tool: intent.tool.slice(0, 40) }) }); break;
    case "consequential": {
      const appId = deps.ctx.applicationId ?? deps.apps[0]?.id;
      const href = intent.what === "submit" || intent.what === "consent" ? (appId ? ROUTES.applicationPreview(appId) : ROUTES.applications)
        : intent.what === "delete" ? (/document|दस्तावेज|कागदपत्र/i.test(text) ? ROUTES.documents : ROUTES.profile) : ROUTES.profile;
      out = reply({ status: "refused", text: t(`assistant.c.${intent.what}`), confirm: { prompt: t(`assistant.c.${intent.what}`), href } });
      break;
    }
    case "faq": out = reply({ text: t(`assistant.a.faq.${intent.id}`), actions: intent.href && intent.label ? [act(intent.label, intent.href)] : [] }); break;
    case "label": out = reply({ text: t("assistant.a.labelExplain") }); break;
    case "profileMissing": {
      if (!deps.signedIn) { out = b.signin(); break; }
      const c = profileCompletion(deps.answers);
      out = reply({ text: t("assistant.a.profileMissing", { pct: c.pct, n: c.missing.length }), actions: [act("assistant.act.openProfile", ROUTES.profile)] });
      break;
    }
    case "next": {
      if (!deps.signedIn) { out = b.signin(); break; }
      const n = computeDashboard({ apps: deps.apps, answers: deps.answers, vault: deps.vault, subjectId: deps.subjectId, now: deps.now }).next;
      out = reply({ text: [t("assistant.a.next.title"), t(`dashboard.next.${n.kind}.title`), t(`dashboard.next.${n.kind}.body`, { n: n.count ?? 0 })].join("\n"), actions: [{ label: t(`dashboard.next.${n.kind}.cta`), href: n.href }] });
      break;
    }
    case "howToGet": {
      const d = DOC_CATALOG[intent.doc];
      out = reply({
        text: t("assistant.a.howToGet", { doc: lt(d.label, locale), how: lt(d.howToGet, locale) }),
        citations: d.officialUrl ? [{ label: lt(d.label, locale), url: d.officialUrl, checkedAt: null, verified: false }] : [],
        actions: [act("assistant.act.uploadDocs", "/documents/upload")],
      });
      break;
    }
    case "hello": out = reply({ text: t("assistant.a.hello") }); break;
    case "tool": {
      const parsed = parseToolCall(intent.call);
      if (!parsed.ok) {
        const c = intent.call as { tool?: string; args?: { schemeId?: string; path?: string } };
        out = c.tool === "explainRule" || c.tool === "createChecklist" ? reply({ status: "unsure", tool: c.tool as ToolName, text: t("assistant.a.explain.which"), actions: [act("nav.schemes", ROUTES.schemes)] })
          : c.tool === "navigate" ? reply({ status: "unsure", tool: "navigate", text: t("assistant.a.nav.none") })
          : reply({ status: "unsure", text: t("assistant.a.unsure"), actions: unsureActions(b, locale) });
      } else out = toolRun(parsed.call, b, deps);
      break;
    }
    default: out = reply({ status: "unsure", text: t("assistant.a.unsure"), citations: [], actions: unsureActions(b, locale) });
  }
  // Drop any navigation target that is not on the allow-list (defence in depth).
  out.actions = out.actions.filter((a) => a.external || isAllowedRoute(a.href));
  if (out.confirm && !isAllowedRoute(out.confirm.href)) out.confirm = undefined;
  if (masked.masked) {
    out.text = `${t("assistant.a.masked")}\n${out.text}`;
    out.speakText = `${t("assistant.a.masked")}. ${out.speakText}`;
  }
  return out;
}

/** Explain a notification (opened from the notification centre). Title/body are already plain, PII-free text. */
export function explainNotification(n: { kind: string; title: string; body: string; href?: string }, deps: Pick<AssistantDeps, "locale">): AssistantReply {
  const b = build({ ...deps, subjectId: "", ctx: { route: "", locale: deps.locale, profileSummary: {}, validationErrors: [], documentMeta: [] }, signedIn: true, answers: {}, vault: [], apps: [] });
  const why = b.t(`assistant.n.why.${n.kind}`);
  const whyText = why.startsWith("assistant.") ? b.t("assistant.n.why.system") : why;
  return b.reply({
    text: [b.t("assistant.n.explain", { title: n.title, body: n.body }), whyText, b.t("assistant.n.next")].join("\n"),
    actions: n.href && isAllowedRoute(n.href) ? [{ label: b.t("assistant.act.openLinked"), href: n.href }] : [],
  });
}

/* ------------------------------ adapter seam ------------------------------ */
export const mockAssistantAdapter: AssistantAdapter = {
  async respond(text, deps) { await sleep(350); return respond(text, deps); },
};
export const serverGeminiAdapter: AssistantAdapter = {
  async respond(text, deps) {
    if (!canCallApi()) return mockAssistantAdapter.respond(text, deps);
    const res = await apiJson<{ reply: AssistantReply }>("/api/ai/chat", {
      method: "POST",
      body: JSON.stringify({
        text,
        locale: deps.locale,
        subjectId: deps.subjectId,
        ctx: {
          route: deps.ctx.route,
          step: deps.ctx.step,
          selectedSchemeId: deps.ctx.selectedSchemeId,
          applicationId: deps.ctx.applicationId,
          validationErrors: deps.ctx.validationErrors,
        },
      }),
    });
    if (res.ok && res.data?.reply) return res.data.reply;
    return mockAssistantAdapter.respond(text, deps);
  },
};
let adapter: AssistantAdapter = serverGeminiAdapter;
/** Replace with a Gemini-backed adapter later; it must return the same `AssistantReply` and honour the guardrails. */
export function setAssistantAdapter(a: AssistantAdapter): void { adapter = a; }
export function askAssistant(text: string, deps: AssistantDeps): Promise<AssistantReply> { return adapter.respond(text, deps); }
