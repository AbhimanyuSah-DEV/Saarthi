import type { AnswerValue, EligibilityResult, Locale, LocalText, ProfileAnswers, Provenance, Relationship, RuleNode, Scheme, SubjectProfile } from "@/lib/types";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateAll, isRecommendable } from "@/lib/eligibility/engine";
import { INCOME_RANGES, ageOf, mkAnswer, profileCompletion } from "@/lib/profile-fields";
import { translate } from "@/lib/i18n";
import { ROUTES } from "@/lib/routes";
import { hashString, sleep } from "@/lib/utils";
import { useProfile } from "@/store/profile";
import { useNotifications } from "@/store/notifications";
import { logAudit, trackBarrier } from "@/store/analytics";
import { useSession } from "@/store/session";
import { apiJson, canCallApi } from "./api-client";
import {
  QUESTION_BY_ID, isoDateOk, rawToAnswer, straddles, type AnswerErr, type BuiltAnswer, type Question, type Raw,
} from "@/data/questions";

/**
 * Profile service layer (PDF §7: UI talks only to services). Async wrappers over the zustand stores so
 * Supabase can replace them later. Everything here is subject-scoped: callers pass the subject id explicitly,
 * so one person's data can never leak into another person's flow.
 */

/* ------------------------------ saving answers ------------------------------ */

export interface SaveOptions { provenance?: Provenance }

/** Persist one answer (known / unknown / skipped). Autosave path: never throws on a missing subject. */
export async function saveAnswer(subjectId: string, x: Question, answer: BuiltAnswer, opts: SaveOptions = {}): Promise<void> {
  const st = useProfile.getState();
  const sub = st.subjects[subjectId];
  if (!sub) return;
  await sleep(0);
  const entries: { key: string; value?: AnswerValue; status: "known" | "unknown" | "skipped"; provenance?: Provenance; clear?: boolean }[] = [];
  if (answer.status === "known") {
    for (const [key, value] of Object.entries(answer.values)) {
      const prev = sub.answers[key];
      // editing an extracted (document-read) value means the citizen reviewed it
      const provenance: Provenance = opts.provenance ?? (prev?.provenance === "extracted" ? "reviewed" : "self-reported");
      st.setAnswer(subjectId, key, value, "known", provenance);
      entries.push({ key, value, status: "known", provenance });
    }
    for (const key of answer.clear) {
      st.clearAnswer(subjectId, key);
      entries.push({ key, status: "unknown", clear: true });
    }
  } else {
    st.markUnanswered(subjectId, x.field, answer.status);
    entries.push({ key: x.field, status: answer.status, provenance: "self-reported" });
    for (const key of x.altFields ?? []) {
      st.clearAnswer(subjectId, key);
      entries.push({ key, status: "unknown", clear: true });
    }
  }
  if (canCallApi() && entries.length) {
    void apiJson("/api/profile/answers", { method: "POST", body: JSON.stringify({ subjectId, entries }) });
  }
}

/** Skip keeps an existing known value; otherwise stores an explicit `skipped` (never "No"). */
export async function skipQuestion(subjectId: string, x: Question): Promise<"kept" | "skipped"> {
  const sub = useProfile.getState().subjects[subjectId];
  const keys = [x.field, ...(x.altFields ?? [])];
  if (sub && keys.some((k) => sub.answers[k]?.status === "known")) return "kept";
  await saveAnswer(subjectId, x, { status: "skipped" });
  return "skipped";
}

export async function saveRaw(subjectId: string, x: Question, raw: Raw, opts: SaveOptions = {}): Promise<{ ok: true } | { ok: false; error: AnswerErr }> {
  const r = rawToAnswer(x, raw);
  if (!r.ok) return r;
  await saveAnswer(subjectId, x, r.answer, opts);
  return { ok: true };
}

/* ------------------------------ onboarding pointer ------------------------------ */
export function setPointer(subjectId: string, currentQuestionId: string | null, mode?: "manual" | "voice"): void {
  useProfile.getState().setOnboarding(subjectId, mode ? { currentQuestionId, mode } : { currentQuestionId });
  if (canCallApi()) {
    void apiJson("/api/profile", { method: "PATCH", body: JSON.stringify({ subjectId, onboarding: mode ? { currentQuestionId, mode } : { currentQuestionId } }) });
  }
}
export function completeOnboarding(subjectId: string): void {
  const completedAt = new Date().toISOString();
  useProfile.getState().setOnboarding(subjectId, { currentQuestionId: "review", completedAt });
  if (canCallApi()) {
    void apiJson("/api/profile", { method: "PATCH", body: JSON.stringify({ subjectId, onboarding: { currentQuestionId: "review", completedAt } }) });
  }
}

/* ------------------------------ matching ------------------------------ */
export interface MatchSummary {
  results: Record<string, EligibilityResult>;
  /** recommendable schemes that appear to match (May qualify) */
  mayQualify: Scheme[];
  /** recommendable schemes where more information is needed */
  needsInfo: Scheme[];
  total: number;
  /** true when any shown result depends on an unknown answer (always shown as provisional) */
  provisional: boolean;
  completionPct: number;
}

/** Pure + synchronous: evaluate every recommendable scheme against the answers (engine decides; nothing here re-implements rules). */
export function computeMatches(answers: ProfileAnswers, now = new Date()): MatchSummary {
  const pool = SCHEMES.filter((s) => isRecommendable(s, now));
  const results = evaluateAll(pool, answers, now);
  const by = (o: EligibilityResult["overall"]) => pool.filter((s) => results[s.id].overall === o);
  const mayQualify = by("APPEARS_TO_MATCH");
  const needsInfo = by("NEEDS_INFO").sort((a, b) => results[a.id].unknownMandatory.length - results[b.id].unknownMandatory.length);
  const shown = [...mayQualify, ...needsInfo];
  return {
    results, mayQualify, needsInfo, total: shown.length,
    provisional: shown.some((s) => results[s.id].provisional) || profileCompletion(answers).pct < 100,
    completionPct: profileCompletion(answers).pct,
  };
}

export async function matchSummary(subjectId: string): Promise<MatchSummary> {
  await sleep(120);
  return computeMatches(useProfile.getState().subjects[subjectId]?.answers ?? {});
}

export interface MatchChanges { gained: string[]; lost: string[]; upgraded: string[]; downgraded: string[] }
const shownIds = (m: MatchSummary) => new Set([...m.mayQualify, ...m.needsInfo].map((s) => s.id));
/** What changed between two match summaries: schemes that now / no longer may match (+ moved between groups). */
export function summariseChanges(before: MatchSummary, after: MatchSummary): MatchChanges {
  const b = shownIds(before), a = shownIds(after);
  const bq = new Set(before.mayQualify.map((s) => s.id)), aq = new Set(after.mayQualify.map((s) => s.id));
  return {
    gained: [...a].filter((id) => !b.has(id)),
    lost: [...b].filter((id) => !a.has(id)),
    upgraded: [...aq].filter((id) => b.has(id) && !bq.has(id)),
    downgraded: [...bq].filter((id) => a.has(id) && !aq.has(id)),
  };
}
export const hasChanges = (c: MatchChanges) => c.gained.length + c.lost.length + c.upgraded.length + c.downgraded.length > 0;

/* ------------------------------ income range vs scheme limits ------------------------------ */
function incomeLimits(node: RuleNode, field: string, out: number[]): void {
  if (node.kind === "group") { node.items.forEach((i) => incomeLimits(i, field, out)); return; }
  if (node.field !== field || !node.mandatory) return;
  if (typeof node.value === "number") out.push(node.value);
  else if (Array.isArray(node.value)) out.push(...node.value.map(Number));
}
/** Recommendable schemes whose income limit falls inside the chosen approximate range (so an exact figure is needed). */
export function schemesStraddledByRange(rangeId: string, field: "householdIncome" | "individualIncome"): Scheme[] {
  if (!INCOME_RANGES[rangeId]) return [];
  return SCHEMES.filter((s) => isRecommendable(s)).filter((s) => {
    const limits: number[] = [];
    incomeLimits(s.rules, field, limits);
    return straddles(rangeId, limits).length > 0;
  });
}

/* ------------------------------ notifications ------------------------------ */
const tri = (key: string, vars?: Record<string, string | number>): LocalText => ({
  en: translate("en", key, vars), hi: translate("hi", key, vars), mr: translate("mr", key, vars),
});

/** Push a deduped "new_match" in-app notification. No names / ids / sensitive values in the text. */
export function notifyMatches(userId: string, subjectId: string, m: MatchSummary, forSelf: boolean): void {
  if (m.total === 0) return;
  const sig = hashString([...m.mayQualify, ...m.needsInfo].map((s) => s.id).sort().join("|"));
  useNotifications.getState().push({
    userId,
    eventKey: `new_match:${subjectId}:${sig}`,
    kind: "new_match",
    title: tri(forSelf ? "onboarding.notify.match.title" : "onboarding.notify.matchFamily.title", { n: m.total }),
    body: tri("onboarding.notify.match.body"),
    href: ROUTES.onboardingResults,
  });
}

/* ------------------------------ consent / export / deletion ------------------------------ */
export async function setProcessingConsent(actorId: string, subjectId: string, given: boolean): Promise<void> {
  await sleep(0);
  useProfile.getState().setConsent(subjectId, given);
  logAudit({ actorId, action: given ? "profile_consent_given" : "profile_consent_withdrawn", resourceId: subjectId });
  if (canCallApi()) {
    await apiJson("/api/profile", { method: "PATCH", body: JSON.stringify({ subjectId, consentToProcess: given }) });
  }
}

/** Export JSON of one subject's profile (audit-logged). The download itself is a client concern. */
export async function exportProfile(actorId: string, subjectId: string): Promise<{ filename: string; json: string }> {
  await sleep(0);
  const json = useProfile.getState().exportSubject(subjectId);
  logAudit({ actorId, action: "profile_exported", resourceId: subjectId });
  return { filename: `saarthi-profile-${hashString(subjectId).slice(0, 8)}.json`, json };
}

/** User-requested deletion of a subject's answers. Audit trail keeps only the fact of the request, not the data. */
export async function requestDeletion(actorId: string, subjectId: string): Promise<void> {
  await sleep(150);
  useProfile.getState().deleteAnswers(subjectId);
  logAudit({ actorId, action: "profile_answers_deleted", resourceId: subjectId });
  if (canCallApi()) {
    await apiJson("/api/profile", { method: "PATCH", body: JSON.stringify({ subjectId, deleteAnswers: true }) });
  }
}

/* ------------------------------ life events (PRD §4.10) ------------------------------ */
export type LifeEventId = "graduated" | "retired" | "lost_job" | "family_change" | "moved";
export interface LifeEventDef {
  id: LifeEventId;
  label: LocalText;
  hint: LocalText;
  /** applied automatically when the event is confirmed */
  preset: Record<string, AnswerValue>;
  /** extra questions shown in the form (all optional); `prompt` overrides the wizard wording for this context */
  inputs: { q: string; prompt?: LocalText }[];
  /** at least one input must be answered (events without a preset) */
  needsInput?: boolean;
}
export const LIFE_EVENTS: LifeEventDef[] = [
  { id: "graduated", label: { en: "I finished my studies", hi: "मैंने पढ़ाई पूरी कर ली", mr: "मी शिक्षण पूर्ण केले" },
    hint: { en: "We will mark you as no longer a student.", hi: "हम आपको अब विद्यार्थी नहीं मानेंगे।", mr: "तुम्ही आता विद्यार्थी नाही असे नोंदवू." },
    preset: { isStudent: false },
    inputs: [{ q: "educationLevel", prompt: { en: "What is your highest qualification now?", hi: "अब आपकी सबसे ऊँची शिक्षा क्या है?", mr: "आता तुमची सर्वोच्च पात्रता कोणती?" } }] },
  { id: "retired", label: { en: "I retired", hi: "मैं सेवानिवृत्त हो गया/गई", mr: "मी निवृत्त झालो/झाले" },
    hint: { en: "We will mark your work status as retired.", hi: "हम आपकी कार्य-स्थिति सेवानिवृत्त दर्ज करेंगे।", mr: "तुमची कामाची स्थिती निवृत्त म्हणून नोंदवू." },
    preset: { employment: "retired" }, inputs: [{ q: "isPensioner" }] },
  { id: "lost_job", label: { en: "I lost my job / am not working", hi: "मेरी नौकरी चली गई / मैं काम नहीं कर रहा/रही", mr: "माझी नोकरी गेली / मी काम करत नाही" },
    hint: { en: "We will mark you as not working. You can update household income too.", hi: "हम आपको बेरोज़गार दर्ज करेंगे। आप परिवार की आय भी बदल सकते हैं।", mr: "तुम्हाला बेरोजगार म्हणून नोंदवू. तुम्ही कुटुंबाचे उत्पन्नही बदलू शकता." },
    preset: { employment: "unemployed" }, inputs: [{ q: "householdIncome", prompt: { en: "What is your household's yearly income now?", hi: "अब आपके परिवार की सालाना आमदनी कितनी है?", mr: "आता तुमच्या कुटुंबाचे वार्षिक उत्पन्न किती आहे?" } }] },
  { id: "family_change", label: { en: "My family changed", hi: "मेरे परिवार में बदलाव हुआ", mr: "माझ्या कुटुंबात बदल झाला" },
    hint: { en: "For example marriage, a new child, or the loss of a spouse.", hi: "जैसे विवाह, नया बच्चा, या जीवनसाथी का निधन।", mr: "उदा. विवाह, नवीन बाळ किंवा जोडीदाराचे निधन." },
    preset: {}, needsInput: true, inputs: [{ q: "maritalStatus" }, { q: "householdSize" }] },
  { id: "moved", label: { en: "I moved to a new place", hi: "मैं नई जगह रहने चला/चली गया", mr: "मी नवीन ठिकाणी राहायला गेलो/गेले" },
    hint: { en: "Some schemes depend on your state and whether you live in a village or city.", hi: "कुछ योजनाएँ आपके राज्य और गाँव/शहर पर निर्भर करती हैं।", mr: "काही योजना तुमचे राज्य आणि गाव/शहर यावर अवलंबून असतात." },
    preset: {}, needsInput: true, inputs: [{ q: "state" }, { q: "district" }, { q: "residence" }] },
];

export type LifeEventResult =
  | { ok: true; changes: MatchChanges; before: MatchSummary; after: MatchSummary }
  | { ok: false; errors: Record<string, AnswerErr | "need_input"> };

/** Apply a life event: validate -> update the relevant fields -> re-run the engine -> summarise what changed -> notify. */
export async function applyLifeEvent(actorId: string, subjectId: string, eventId: LifeEventId, values: Record<string, Raw>): Promise<LifeEventResult> {
  const def = LIFE_EVENTS.find((e) => e.id === eventId);
  const sub = useProfile.getState().subjects[subjectId];
  if (!def || !sub) return { ok: false, errors: { _: "invalid" } };
  const errors: Record<string, AnswerErr | "need_input"> = {};
  const built: { x: Question; answer: Extract<BuiltAnswer, { status: "known" }> }[] = [];
  for (const inp of def.inputs) {
    const raw = values[inp.q];
    const empty = raw === undefined || (Array.isArray(raw) ? raw.length === 0 : raw.trim() === "");
    if (empty) continue;
    const x = QUESTION_BY_ID[inp.q];
    const r = rawToAnswer(x, raw);
    if (r.ok) built.push({ x, answer: r.answer }); else errors[inp.q] = r.error;
  }
  if (def.needsInput && built.length === 0 && Object.keys(errors).length === 0) errors[def.inputs[0].q] = "need_input";
  if (Object.keys(errors).length) return { ok: false, errors };

  await sleep(250);
  const before = computeMatches(sub.answers);
  for (const [key, value] of Object.entries(def.preset)) useProfile.getState().setAnswer(subjectId, key, value, "known", "self-reported");
  for (const { x, answer } of built) await saveAnswer(subjectId, x, answer);
  const after = computeMatches(useProfile.getState().subjects[subjectId].answers);
  const changes = summariseChanges(before, after);
  logAudit({ actorId, action: "life_event_applied", resourceId: subjectId, meta: { event: eventId } });
  if (changes.gained.length + changes.upgraded.length > 0) {
    notifyMatches(sub.ownerId, subjectId, after, subjectId === sub.ownerId);
  } else if (hasChanges(changes)) {
    useNotifications.getState().push({
      userId: sub.ownerId,
      eventKey: `matches_updated:${subjectId}:${eventId}:${hashString([...shownIds(after)].sort().join("|"))}`,
      kind: "system",
      title: tri("onboarding.notify.updated.title"),
      body: tri("onboarding.notify.updated.body"),
      href: ROUTES.profile,
    });
  }
  if (canCallApi()) {
    await apiJson("/api/profile/life-events", { method: "POST", body: JSON.stringify({ subjectId, eventId, values }) });
  }
  return { ok: true, changes, before, after };
}

/* ------------------------------ family ------------------------------ */
export interface NewMember { relationship: Exclude<Relationship, "self">; name: string; dob: string; gender: string; consent: boolean }
export type MemberErr = "name" | "date" | "consent" | "gender" | "relationship";
export const isMinorDob = (dob: string | undefined, now = new Date()): boolean => {
  if (!dob) return false;
  const age = ageOf({ dob: mkAnswer(dob) }, now);
  return age !== null && age < 18;
};

export async function addFamilyMember(ownerId: string, m: NewMember): Promise<{ ok: true; subject: SubjectProfile } | { ok: false; errors: Partial<Record<MemberErr, true>> }> {
  const errors: Partial<Record<MemberErr, true>> = {};
  const name = m.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || /\d/.test(name)) errors.name = true;
  if (m.dob && !isoDateOk(m.dob)) errors.date = true;
  if (!m.dob) errors.date = true;
  if (!["male", "female", "other"].includes(m.gender)) errors.gender = true;
  if (!["spouse", "child", "parent", "sibling", "other"].includes(m.relationship)) errors.relationship = true;
  if (!m.consent) errors.consent = true;
  if (Object.keys(errors).length) return { ok: false, errors };
  await sleep(200);
  const st = useProfile.getState();
  const subject = st.addDependent(ownerId, m.relationship, name);
  st.setAnswers(subject.id, { dob: m.dob, gender: m.gender });
  st.setConsent(subject.id, true);
  logAudit({ actorId: ownerId, action: "family_member_added", resourceId: subject.id, meta: { relationship: m.relationship } });
  if (canCallApi()) {
    const res = await apiJson<{ subject: SubjectProfile }>("/api/profile/family", {
      method: "POST",
      body: JSON.stringify(m),
    });
    if (res.ok) {
      useProfile.setState((s) => {
        const next = { ...s.subjects };
        delete next[subject.id];
        next[res.data.subject.id] = res.data.subject;
        return { subjects: next };
      });
      return { ok: true, subject: res.data.subject };
    }
  }
  return { ok: true, subject: useProfile.getState().subjects[subject.id] };
}

export async function updateFamilyMember(actorId: string, subjectId: string, patch: { name?: string; relationship?: Exclude<Relationship, "self">; dob?: string; gender?: string }): Promise<void> {
  await sleep(100);
  const st = useProfile.getState();
  const sub = st.subjects[subjectId];
  if (!sub || sub.relationship === "self") return;
  if (patch.name && patch.name.trim().length >= 2) {
    st.setAnswer(subjectId, "fullName", patch.name.trim(), "known", "self-reported");
    useProfile.setState((s) => ({ subjects: { ...s.subjects, [subjectId]: { ...s.subjects[subjectId], displayName: patch.name!.trim() } } }));
  }
  if (patch.relationship) useProfile.setState((s) => ({ subjects: { ...s.subjects, [subjectId]: { ...s.subjects[subjectId], relationship: patch.relationship! } } }));
  if (patch.dob && isoDateOk(patch.dob)) st.setAnswer(subjectId, "dob", patch.dob, "known", "self-reported");
  if (patch.gender) st.setAnswer(subjectId, "gender", patch.gender, "known", "self-reported");
  logAudit({ actorId, action: "family_member_updated", resourceId: subjectId });
  if (canCallApi()) {
    await apiJson("/api/profile/family", { method: "PATCH", body: JSON.stringify({ subjectId, ...patch }) });
  }
}

export async function removeFamilyMember(actorId: string, subjectId: string): Promise<void> {
  await sleep(150);
  const st = useProfile.getState();
  const sub = st.subjects[subjectId];
  if (!sub || sub.relationship === "self") return;
  st.removeSubject(subjectId);
  logAudit({ actorId, action: "family_member_removed", resourceId: subjectId });
  if (canCallApi()) {
    await apiJson("/api/profile/family", { method: "DELETE", body: JSON.stringify({ subjectId }) });
  }
}

/* ------------------------------ barriers (taxonomy codes only) ------------------------------ */
export function trackOnboardingBarrier(reason: "onboarding_abandoned" | "unknown_criterion" | "other", detail: string, language: Locale): void {
  trackBarrier({ stage: "onboarding", reason, detail, language });
}
export const currentLocale = (): Locale => useSession.getState().locale;
