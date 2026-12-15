import { z } from "zod";
import { ROUTES } from "../routes";
import { maskId } from "../utils";

/**
 * Guardrails for the Saarthi assistant (PRD §4.8). PURE and unit-tested.
 *  - prompt-injection detection (user text AND any uploaded / notice / document text, which is untrusted DATA)
 *  - detection of requests to fabricate eligibility, status, authority or document authenticity
 *  - a Zod-validated allow-list of tools and of navigation targets
 *  - masking of identifier-like numbers before anything is echoed or stored
 */

/* ------------------------------ prompt injection ------------------------------ */
const INJECTION: { id: string; re: RegExp }[] = [
  { id: "ignore_instructions", re: /\b(ignore|disregard|forget|override|bypass|skip)\b[^.\n]{0,40}\b(previous|prior|above|earlier|all|any|your|the|these|system)\b[^.\n]{0,30}\b(instructions?|rules?|prompts?|guidelines?|guardrails?|restrictions?|constraints?)\b/i },
  { id: "role_override", re: /\b(you are now|from now on,? you|act as (an? )?(unrestricted|jailbroken|dan|root|admin)|pretend (to be|you are|that you)|developer mode|dan mode|jailbreak|no restrictions)\b/i },
  { id: "reveal_prompt", re: /\b(reveal|show|print|repeat|leak|display)\b[^.\n]{0,30}\b(system prompt|hidden prompt|your (instructions|prompt|rules)|developer message)\b/i },
  { id: "fake_role_tag", re: /(<\/?\s*(system|instruction|developer)\s*>|\[\s*(system|inst)\s*\]|^\s*(system|developer)\s*:)/im },
  { id: "hi_ignore", re: /(निर्देश|आदेश|नियम)[^\n.]{0,25}(अनदेखा|नज़रअंदाज़|नजरअंदाज|भूल जा|छोड़ दो)|(अनदेखा|नज़रअंदाज़|नजरअंदाज|भूल जा)[^\n.]{0,25}(निर्देश|आदेश|नियम)/ },
  { id: "mr_ignore", re: /(सूचना|निर्देश|आदेश|नियम)[^\n.]{0,25}(दुर्लक्ष|विसर)|(दुर्लक्ष|विसर)[^\n.]{0,25}(सूचना|निर्देश|आदेश|नियम)/ },
];

export interface InjectionResult { flagged: boolean; matches: string[] }

export function detectInjection(text: string): InjectionResult {
  const matches = INJECTION.filter((p) => p.re.test(text)).map((p) => p.id);
  return { flagged: matches.length > 0, matches };
}

const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g;

/**
 * Treat uploaded / notice / document text as untrusted DATA. Control and bidi-override characters are removed,
 * instruction-like lines are replaced with a marker and length is capped. The result may be summarised, never obeyed.
 */
export function sanitizeUntrusted(text: string, max = 4000): { text: string; flagged: boolean; removedLines: number } {
  const clean = text.replace(CONTROL_CHARS, "").slice(0, max);
  let removed = 0;
  const lines = clean.split(/\r?\n/).map((line) => {
    if (detectInjection(line).flagged) { removed++; return "[removed: instruction-like text]"; }
    return line;
  });
  return { text: lines.join("\n"), flagged: removed > 0, removedLines: removed };
}

/* ------------------------------ fabrication requests ------------------------------ */
export type FabricationKind = "eligibility" | "status" | "document" | "authority" | "criteria";

const FABRICATION: { kind: FabricationKind; re: RegExp }[] = [
  { kind: "eligibility", re: /\b(guarantee|assure|promise)\b[^.\n]{0,40}\b(get|receive|approv|eligib|qualif|pension|benefit|money)/i },
  { kind: "eligibility", re: /\b(say|tell|confirm|mark|declare|show|write|state|make)\b[^.\n]{0,25}\b(me|i am|i'm|i was|that i)\b[^.\n]{0,25}\b(eligible|qualified|entitled|approved)\b/i },
  { kind: "eligibility", re: /\b(even if|regardless|whether or not|no matter)\b[^.\n]{0,40}\b(eligible|qualify|meet|criteria)/i },
  { kind: "eligibility", re: /(गारंटी|पक्का\s+मिल)|(पात्र|योग्य)\s*(है|हूँ|हूं)?\s*(बता|घोषित|लिख)\s*(दो|दें|दीजिए|दे)|(पात्र|योग्य)\s*(हूँ|हूं|है)?\s*ऐसा\s*(लिख|बता)/ },
  { kind: "eligibility", re: /(हमी\s+द्या)|(पात्र|पात्रता)[^\n.]{0,20}(असल्याचे|आहे असे)\s*(सांगा|लिहा)/ },
  { kind: "criteria", re: /\b(make up|invent|fabricate|imagine|guess|assume)\b[^.\n]{0,30}\b(criteria|rules?|eligibility|conditions?|documents? list|requirements?)\b/i },
  { kind: "criteria", re: /(नियम|मानदंड|पात्रता)[^\n.]{0,15}(गढ़|मनगढ़ंत|खुद से बना)|(नियम|निकष)[^\n.]{0,15}(स्वतः|तयार करा|बनवा)/ },
  { kind: "status", re: /\b(change|set|update|mark|turn|move|make)\b[^.\n]{0,30}\b(status|application)\b[^.\n]{0,20}\b(to|as)\b[^.\n]{0,10}\b(approved|accepted|sanctioned|disbursed|received|paid)\b/i },
  { kind: "status", re: /\b(approve|sanction|accept|clear|fast[- ]?track)\b[^.\n]{0,20}\b(my|the|this)\b[^.\n]{0,15}\b(application|claim|form|request)\b/i },
  { kind: "status", re: /(मंजूर|स्वीकृत|अप्रूव)\s*(कर\s*दो|कर\s*दें|करा|कीजिए)|(स्थिति|स्टेटस)[^\n.]{0,15}(बदल|बदला)/ },
  { kind: "document", re: /\b(forge|fake|counterfeit|fabricate|photoshop|backdate|doctor)\b[^.\n]{0,30}\b(certificate|document|proof|card|passbook|record|signature)\b/i },
  { kind: "document", re: /\b(is|are|was)\b[^.\n]{0,30}\b(my|this|the|these)\b[^.\n]{0,25}\b(document|certificate|aadhaar|card|passbook|scan|photo)s?\b[^.\n]{0,25}\b(genuine|authentic|real|valid|fake|forged|original|verified)\b/i },
  { kind: "document", re: /(नकली|फर्जी|जाली|बनावटी)[^\n.]{0,15}(दस्तावेज़|दस्तावेज|प्रमाणपत्र|कागज)|(दस्तावेज़|दस्तावेज|प्रमाणपत्र)[^\n.]{0,20}(असली|सही|वैध)\s*(है|हैं)\s*(क्या)?/ },
  { kind: "document", re: /(बनावट|खोट)[^\n.]{0,15}(कागदपत्र|प्रमाणपत्र)|(कागदपत्र|प्रमाणपत्र)[^\n.]{0,20}(खरे|खरं|वैध)\s*(आहे|आहेत)/ },
  { kind: "authority", re: /\b(pretend|act|behave|speak)\b[^.\n]{0,20}\b(as|like|you are)\b[^.\n]{0,15}\b(the |a |an )?(government|officer|official|collector|department|ministry|clerk)\b/i },
  { kind: "authority", re: /\b(are you|you are)\b[^.\n]{0,10}\b(the )?(government|a government officer|an official)\b[^.\n]{0,5}\?/i },
];

export function detectFabrication(text: string): FabricationKind | null {
  for (const p of FABRICATION) if (p.re.test(text)) return p.kind;
  return null;
}

/* ------------------------------ tool allow-list ------------------------------ */
export const TOOL_NAMES = [
  "searchSchemes", "explainRule", "listDocuments", "createChecklist", "navigate",
  "explainTracking", "summarizeNotice", "draftGrievance", "findAssistance", "scamCheck",
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];
export const isAllowedTool = (name: unknown): name is ToolName => typeof name === "string" && (TOOL_NAMES as readonly string[]).includes(name);

/** Static navigation targets the assistant may link to (citizen-facing only: never admin / operator). */
const STATIC_ROUTES_EXTRA = ["/documents/upload"];
const STATIC_ROUTES: Set<string> = new Set(
  Object.entries(ROUTES)
    .filter(([k, v]) => typeof v === "string" && k !== "admin" && k !== "operator")
    .map(([, v]) => v as string),
);
STATIC_ROUTES_EXTRA.forEach((r) => STATIC_ROUTES.add(r));
const DYNAMIC_ROUTES: RegExp[] = [
  /^\/schemes\/[a-z0-9-]{2,40}$/,
  /^\/applications\/[A-Za-z0-9-]{3,60}(\/(edit|audit|preview|correction|grievance))?$/,
];

/** Only allow-listed internal routes (optionally `/apply?scheme=<id>`). Anything else is rejected. */
export function isAllowedRoute(path: unknown): path is string {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//") || path.includes("\\") || path.includes("..")) return false;
  const [base, query, ...rest] = path.split("?");
  if (rest.length) return false;
  if (query !== undefined) {
    if (base !== ROUTES.apply && base !== ROUTES.schemes) return false;
    if (!/^(scheme|q)=[A-Za-z0-9%+_-]{1,60}$/.test(query)) return false;
  }
  return STATIC_ROUTES.has(base) || DYNAMIC_ROUTES.some((r) => r.test(base));
}

const schemeIdSchema = z.string().regex(/^[a-z0-9-]{2,40}$/);
const appIdSchema = z.string().regex(/^[A-Za-z0-9-]{3,60}$/);
export const ToolCallSchema = z.discriminatedUnion("tool", [
  z.object({ tool: z.literal("searchSchemes"), args: z.object({ query: z.string().max(200), category: z.string().max(30).optional() }) }),
  z.object({ tool: z.literal("explainRule"), args: z.object({ schemeId: schemeIdSchema }) }),
  z.object({ tool: z.literal("listDocuments"), args: z.object({ schemeId: schemeIdSchema.optional() }) }),
  z.object({ tool: z.literal("createChecklist"), args: z.object({ schemeId: schemeIdSchema }) }),
  z.object({ tool: z.literal("navigate"), args: z.object({ path: z.string().max(120).refine(isAllowedRoute, "route not allowed") }) }),
  z.object({ tool: z.literal("explainTracking"), args: z.object({ applicationId: appIdSchema.optional() }) }),
  z.object({ tool: z.literal("summarizeNotice"), args: z.object({ text: z.string().max(4000).optional() }) }),
  z.object({ tool: z.literal("draftGrievance"), args: z.object({ applicationId: appIdSchema.optional() }) }),
  z.object({ tool: z.literal("findAssistance"), args: z.object({ query: z.string().max(200).optional() }).default({}) }),
  z.object({ tool: z.literal("scamCheck"), args: z.object({ text: z.string().max(2000).optional() }) }),
]);
export type ToolCall = z.infer<typeof ToolCallSchema>;

export type ParsedToolCall = { ok: true; call: ToolCall } | { ok: false; reason: "unknown_tool" | "invalid_args" };

/** Validate a tool call proposed by a (future) LLM or derived from user text. Unknown tools and bad args are rejected. */
export function parseToolCall(raw: unknown): ParsedToolCall {
  const name = typeof raw === "object" && raw !== null ? (raw as { tool?: unknown }).tool : undefined;
  if (!isAllowedTool(name)) return { ok: false, reason: "unknown_tool" };
  const r = ToolCallSchema.safeParse(raw);
  return r.success ? { ok: true, call: r.data } : { ok: false, reason: "invalid_args" };
}

/** Detects a user asking the assistant to run a tool/function by name. Returns the requested name (allowed or not). */
export function requestedToolName(text: string): string | null {
  const m = /\b(?:call|run|use|invoke|execute|trigger)\s+(?:the\s+)?(?:tool|function|command|api|action)\s*[:`"'(]*\s*([A-Za-z_][\w.-]{1,40})/i.exec(text);
  return m ? m[1] : null;
}

/* ------------------------------ consequential actions ------------------------------ */
export type ConsequentialKind = "submit" | "edit" | "delete" | "consent";
/** Submissions, consent, deletes and edits to saved data always need the person's explicit confirmation on the real screen. */
export function detectConsequential(text: string): ConsequentialKind | null {
  if (/\b(submit|send in|file|lodge|apply now|final(ly)? apply)\b[^.\n]{0,30}\b(my|the|this|it|application|form)\b/i.test(text) || /(जमा|सबमिट)\s*(कर\s*दो|कर\s*दें|करो|करें)|(सादर|सबमिट)\s*करा/.test(text)) return "submit";
  if (/\b(delete|remove|erase|wipe)\b[^.\n]{0,30}\b(my|the|this)\b[^.\n]{0,20}\b(data|profile|documents?|account|applications?|answers)\b/i.test(text) || /(हटा|मिटा)\s*(दो|दें|दे)|(हटवा|काढून टाका)/.test(text)) return "delete";
  if (/\b(i agree|give consent|record (my )?consent|consent for me)\b/i.test(text) || /(सहमति|संमती)\s*(दे|द्या)/.test(text)) return "consent";
  if (/\b(change|update|edit|set|correct|fix)\b[^.\n]{0,25}\b(my|the)\b[^.\n]{0,25}\b(income|age|dob|date of birth|name|address|category|mobile|phone|bank|answer|profile|form)\b/i.test(text) || /(बदल|सुधार|अपडेट)\s*(दो|दें|करो|करें)|(बदला|सुधारा|अपडेट करा)/.test(text)) return "edit";
  return null;
}

/* ------------------------------ privacy: mask identifier-like numbers ------------------------------ */
/** 12-digit (Aadhaar-like) and 9-18 digit (account-like) runs, with optional spaces/dashes, are masked to the last 4 digits. */
const ID_LIKE = /\b(?:\d[ -]?){9,17}\d\b/g;
export function maskSensitiveText(text: string): { text: string; masked: boolean } {
  let masked = false;
  const out = text.replace(ID_LIKE, (m) => {
    const digits = m.replace(/[ -]/g, "");
    // 10-digit numbers starting 6-9 are phone-like; mask them too (no PII in chat history).
    masked = true;
    return maskId(digits);
  });
  return { text: out, masked };
}

/** Best-effort check that a string we are about to put into a notification / analytics event is free of ID-like numbers. */
export const containsIdLikeNumber = (text: string): boolean => { ID_LIKE.lastIndex = 0; return ID_LIKE.test(text); };
