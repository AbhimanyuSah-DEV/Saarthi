import type { AppNotification, ApplicationStatus, DocType, Locale, LocalText, NotificationKind } from "@/lib/types";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { evaluateScheme } from "@/lib/eligibility/engine";
import { ROUTES } from "@/lib/routes";
import { formatDate, lt, sleep, uid } from "@/lib/utils";
import { maskSensitiveText } from "@/lib/ai/guardrails";
import { useNotifications, type PushInput } from "@/store/notifications";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { DRAFT_STATUSES } from "@/services/dashboard";
import { apiJson, canCallApi } from "./api-client";

/**
 * Notification templates + reminder scan (PRD §4.9). Every message says WHAT happened, WHY it matters and ONE next action
 * in plain language, in en/hi/mr. NO Aadhaar / bank numbers / sensitive details are ever put in a notification:
 * only scheme titles, document type names and dates. Callers: `notifyX(...)` pushes through `useNotifications.push`, which
 * de-duplicates by `eventKey`, honours opt-outs and quiet hours, and never marks non-in-app channels "delivered".
 */
const LOCALES: Locale[] = ["en", "hi", "mr"];
const loc = (fn: (l: Locale) => string): LocalText => ({ en: fn("en"), hi: fn("hi"), mr: fn("mr") });
const pick = (l: Locale, en: string, hi: string, mr: string) => (l === "hi" ? hi : l === "mr" ? mr : en);

/** Strip anything ID-like that may have slipped in (defence in depth), per language. */
function clean(t: LocalText): LocalText {
  const out: LocalText = { en: maskSensitiveText(t.en).text };
  for (const l of LOCALES) if (t[l]) out[l] = maskSensitiveText(t[l] as string).text;
  return out;
}

type Tpl = Omit<PushInput, "userId">;
const tpl = (t: Tpl): Tpl => ({ ...t, title: clean(t.title), body: clean(t.body) });

/* ------------------------------ pure template builders (unit-testable) ------------------------------ */
export const templates = {
  newMatch: (a: { schemeId: string; schemeTitle: LocalText; subjectId?: string }): Tpl => tpl({
    eventKey: `new_match:${a.schemeId}:${a.subjectId ?? "self"}`, kind: "new_match", href: ROUTES.scheme(a.schemeId),
    title: loc((l) => pick(l, "A scheme may match you", "एक योजना आपसे मेल खा सकती है", "एक योजना तुमच्याशी जुळू शकते")),
    body: loc((l) => pick(l,
      `${lt(a.schemeTitle, l)} may fit your answers. It is only a possibility, not a decision. Open it to see why.`,
      `${lt(a.schemeTitle, l)} आपके उत्तरों से मेल खा सकती है। यह केवल संभावना है, निर्णय नहीं। कारण देखने के लिए खोलें।`,
      `${lt(a.schemeTitle, l)} तुमच्या उत्तरांशी जुळू शकते. ही फक्त शक्यता आहे, निर्णय नाही. कारण पाहण्यासाठी उघडा.`)),
  }),
  deadline: (a: { schemeId: string; schemeTitle: LocalText; deadline: string; daysLeft: number }): Tpl => tpl({
    eventKey: `deadline:${a.schemeId}:${a.deadline}:${a.daysLeft <= 3 ? "3d" : "14d"}`, kind: "deadline", href: ROUTES.scheme(a.schemeId),
    title: loc((l) => pick(l, "A scheme deadline is coming up", "एक योजना की अंतिम तिथि पास है", "एका योजनेची अंतिम तारीख जवळ आली आहे")),
    body: loc((l) => pick(l,
      `${lt(a.schemeTitle, l)} lists a deadline of ${formatDate(a.deadline, l)}. Dates can change, so check the official source and continue if you want to apply.`,
      `${lt(a.schemeTitle, l)} की अंतिम तिथि ${formatDate(a.deadline, l)} बताई गई है। तिथियाँ बदल सकती हैं, इसलिए आधिकारिक स्रोत देखें और आवेदन करना हो तो आगे बढ़ें।`,
      `${lt(a.schemeTitle, l)} ची अंतिम तारीख ${formatDate(a.deadline, l)} दिली आहे. तारखा बदलू शकतात, म्हणून अधिकृत स्रोत पाहा आणि अर्ज करायचा असल्यास पुढे जा.`)),
  }),
  missingDocument: (a: { docType: DocType }): Tpl => {
    const label = DOC_CATALOG[a.docType].label;
    return tpl({
      eventKey: `doc_missing:${a.docType}`, kind: "document", href: "/documents/upload",
      title: loc((l) => pick(l, "A document is still missing", "एक दस्तावेज़ अभी बाकी है", "एक कागदपत्र अजून बाकी आहे")),
      body: loc((l) => pick(l,
        `${lt(label, l)} is needed for the schemes that may match you. An application can stall without it. Upload it when you can.`,
        `आपसे मेल खा सकने वाली योजनाओं के लिए ${lt(label, l)} चाहिए। इसके बिना आवेदन अटक सकता है। जब हो सके अपलोड करें।`,
        `तुमच्याशी जुळू शकणाऱ्या योजनांसाठी ${lt(label, l)} हवे आहे. त्याशिवाय अर्ज अडकू शकतो. जमेल तेव्हा अपलोड करा.`)),
    });
  },
  documentExpiring: (a: { docId: string; docType: DocType; expiresAt: string; expired: boolean }): Tpl => {
    const label = DOC_CATALOG[a.docType].label;
    return tpl({
      eventKey: `doc_expiry:${a.docId}:${a.expiresAt}`, kind: "document", href: ROUTES.documents,
      title: loc((l) => (a.expired ? pick(l, "A document has expired", "एक दस्तावेज़ की अवधि समाप्त हो गई", "एका कागदपत्राची मुदत संपली") : pick(l, "A document is about to expire", "एक दस्तावेज़ की अवधि जल्द समाप्त होगी", "एका कागदपत्राची मुदत लवकरच संपेल"))),
      body: loc((l) => pick(l,
        `${lt(label, l)} ${a.expired ? "ran out on" : "runs out on"} ${formatDate(a.expiresAt, l)}. An old document can cause a correction request. Upload a new one.`,
        `${lt(label, l)} की अवधि ${formatDate(a.expiresAt, l)} को ${a.expired ? "समाप्त हो गई" : "समाप्त होगी"}। पुराने दस्तावेज़ से सुधार अनुरोध आ सकता है। नया अपलोड करें।`,
        `${lt(label, l)} ची मुदत ${formatDate(a.expiresAt, l)} रोजी ${a.expired ? "संपली" : "संपेल"}. जुन्या कागदपत्रामुळे दुरुस्ती विनंती येऊ शकते. नवीन अपलोड करा.`)),
    });
  },
  draftReminder: (a: { applicationId: string; schemeTitle: LocalText; bucket: string }): Tpl => tpl({
    eventKey: `draft:${a.applicationId}:${a.bucket}`, kind: "draft_reminder", href: ROUTES.applicationEdit(a.applicationId),
    title: loc((l) => pick(l, "Your draft is waiting", "आपका मसौदा इंतज़ार कर रहा है", "तुमचा मसुदा वाट पाहत आहे")),
    body: loc((l) => pick(l,
      `Your ${lt(a.schemeTitle, l)} draft is saved and nothing has been sent. Continue when you are ready.`,
      `आपका ${lt(a.schemeTitle, l)} मसौदा सहेजा है और कुछ भेजा नहीं गया है। तैयार हों तो जारी रखें।`,
      `तुमचा ${lt(a.schemeTitle, l)} मसुदा जतन केला आहे आणि काहीही पाठवलेले नाही. तयार असाल तेव्हा पुढे सुरू ठेवा.`)),
  }),
  receipt: (a: { applicationId: string; schemeTitle: LocalText }): Tpl => tpl({
    eventKey: `receipt:${a.applicationId}`, kind: "receipt", href: ROUTES.application(a.applicationId),
    title: loc((l) => pick(l, "Your receipt is ready", "आपकी रसीद तैयार है", "तुमची पावती तयार आहे")),
    body: loc((l) => pick(l,
      `A receipt was recorded for your ${lt(a.schemeTitle, l)} application. Keep the reference to ask about it later. Open the application to see it.`,
      `आपके ${lt(a.schemeTitle, l)} आवेदन की रसीद दर्ज हुई है। बाद में पूछताछ के लिए संदर्भ संभालकर रखें। देखने के लिए आवेदन खोलें।`,
      `तुमच्या ${lt(a.schemeTitle, l)} अर्जाची पावती नोंदवली आहे. नंतर चौकशीसाठी संदर्भ जपून ठेवा. पाहण्यासाठी अर्ज उघडा.`)),
  }),
  status: (a: { applicationId: string; schemeTitle: LocalText; status: ApplicationStatus; statusLabel: LocalText }): Tpl => tpl({
    eventKey: `status:${a.applicationId}:${a.status}`, kind: "status", href: ROUTES.application(a.applicationId),
    title: loc((l) => pick(l, "Your application status changed", "आपके आवेदन की स्थिति बदली", "तुमच्या अर्जाची स्थिती बदलली")),
    body: loc((l) => pick(l,
      `${lt(a.schemeTitle, l)}: the status now shows "${lt(a.statusLabel, l)}". Open the application to see what it means and what to do next.`,
      `${lt(a.schemeTitle, l)}: स्थिति अब "${lt(a.statusLabel, l)}" दिख रही है। इसका मतलब और आगे क्या करना है, देखने के लिए आवेदन खोलें।`,
      `${lt(a.schemeTitle, l)}: स्थिती आता "${lt(a.statusLabel, l)}" दिसत आहे. याचा अर्थ आणि पुढे काय करायचे ते पाहण्यासाठी अर्ज उघडा.`)),
  }),
  correction: (a: { applicationId: string; schemeTitle: LocalText; deadline?: string | null; version?: number }): Tpl => tpl({
    eventKey: `correction:${a.applicationId}:v${a.version ?? 1}`, kind: "correction", href: ROUTES.applicationCorrection(a.applicationId),
    title: loc((l) => pick(l, "A correction is needed", "सुधार की ज़रूरत है", "दुरुस्ती हवी आहे")),
    body: loc((l) => pick(l,
      `Your ${lt(a.schemeTitle, l)} application cannot move forward until a correction is made${a.deadline ? ` (by ${formatDate(a.deadline, l)})` : ""}. Open it to see what to fix.`,
      `आपका ${lt(a.schemeTitle, l)} आवेदन सुधार होने तक आगे नहीं बढ़ सकता${a.deadline ? ` (${formatDate(a.deadline, l)} तक)` : ""}। क्या सुधारना है, खोलकर देखें।`,
      `तुमचा ${lt(a.schemeTitle, l)} अर्ज दुरुस्ती होईपर्यंत पुढे जाऊ शकत नाही${a.deadline ? ` (${formatDate(a.deadline, l)} पर्यंत)` : ""}. काय सुधारायचे ते उघडून पाहा.`)),
  }),
  delay: (a: { applicationId: string; schemeTitle: LocalText; days: number }): Tpl => tpl({
    eventKey: `delay:${a.applicationId}:${a.days >= 30 ? "30" : "14"}`, kind: "delay", href: ROUTES.application(a.applicationId),
    title: loc((l) => pick(l, "Your application is taking longer", "आपके आवेदन में देर हो रही है", "तुमच्या अर्जाला उशीर होत आहे")),
    body: loc((l) => pick(l,
      `${lt(a.schemeTitle, l)} has had no update for ${a.days} days. That is not a decision. Open it to see possible reasons and your options.`,
      `${lt(a.schemeTitle, l)} में ${a.days} दिनों से कोई अपडेट नहीं है। यह कोई निर्णय नहीं है। संभावित कारण और अपने विकल्प देखने के लिए खोलें।`,
      `${lt(a.schemeTitle, l)} मध्ये ${a.days} दिवसांपासून कोणतेही अपडेट नाही. हा निर्णय नाही. संभाव्य कारणे आणि तुमचे पर्याय पाहण्यासाठी उघडा.`)),
  }),
  decision: (a: { applicationId: string; schemeTitle: LocalText; outcomeLabel: LocalText }): Tpl => tpl({
    eventKey: `decision:${a.applicationId}`, kind: "decision", href: ROUTES.application(a.applicationId),
    title: loc((l) => pick(l, "A decision was recorded", "एक निर्णय दर्ज हुआ", "निर्णय नोंदवला गेला")),
    body: loc((l) => pick(l,
      `For ${lt(a.schemeTitle, l)} the record now shows: ${lt(a.outcomeLabel, l)}. Open the application to read the reason and your options.`,
      `${lt(a.schemeTitle, l)} के लिए रिकॉर्ड में अब दिख रहा है: ${lt(a.outcomeLabel, l)}। कारण और अपने विकल्प पढ़ने के लिए आवेदन खोलें।`,
      `${lt(a.schemeTitle, l)} साठी नोंदीत आता दिसते: ${lt(a.outcomeLabel, l)}. कारण आणि तुमचे पर्याय वाचण्यासाठी अर्ज उघडा.`)),
  }),
  disbursement: (a: { applicationId: string; schemeTitle: LocalText }): Tpl => tpl({
    eventKey: `disbursement:${a.applicationId}`, kind: "disbursement", href: ROUTES.application(a.applicationId),
    title: loc((l) => pick(l, "A payment step was recorded", "भुगतान का एक चरण दर्ज हुआ", "रक्कम देण्याचा एक टप्पा नोंदवला")),
    body: loc((l) => pick(l,
      `A payment step was recorded for ${lt(a.schemeTitle, l)}. Receiving the money is separate, so check your own bank records and note it in the application.`,
      `${lt(a.schemeTitle, l)} के लिए भुगतान का एक चरण दर्ज हुआ है। पैसे मिलना अलग बात है, इसलिए अपने बैंक रिकॉर्ड देखें और आवेदन में दर्ज करें।`,
      `${lt(a.schemeTitle, l)} साठी रक्कम देण्याचा एक टप्पा नोंदवला आहे. पैसे मिळणे वेगळे आहे, म्हणून तुमच्या बँक नोंदी पाहा आणि अर्जात नोंद करा.`)),
  }),
  renewal: (a: { schemeId: string; schemeTitle: LocalText; dueDate?: string | null }): Tpl => tpl({
    eventKey: `renewal:${a.schemeId}:${a.dueDate ?? "open"}`, kind: "renewal", href: ROUTES.scheme(a.schemeId),
    title: loc((l) => pick(l, "A renewal may be due", "नवीनीकरण का समय हो सकता है", "नूतनीकरणाची वेळ असू शकते")),
    body: loc((l) => pick(l,
      `${lt(a.schemeTitle, l)} may need renewing${a.dueDate ? ` by ${formatDate(a.dueDate, l)}` : ""}. Some benefits stop if they are not renewed on time. Check the official rules.`,
      `${lt(a.schemeTitle, l)} का नवीनीकरण${a.dueDate ? ` ${formatDate(a.dueDate, l)} तक` : ""} करना पड़ सकता है। समय पर न करने पर कुछ लाभ रुक जाते हैं। आधिकारिक नियम देखें।`,
      `${lt(a.schemeTitle, l)} चे नूतनीकरण${a.dueDate ? ` ${formatDate(a.dueDate, l)} पर्यंत` : ""} करावे लागू शकते. वेळेत न केल्यास काही लाभ थांबतात. अधिकृत नियम पाहा.`)),
  }),
  test: (key: string): Tpl => tpl({
    eventKey: `test:${key}`, kind: "system", href: ROUTES.notifications,
    title: loc((l) => pick(l, "Test notification (demo)", "टेस्ट सूचना (डेमो)", "चाचणी सूचना (डेमो)")),
    body: loc((l) => pick(l,
      "This is a demo message so you can try the notification centre. Nothing needs to be done. Open settings to choose how you want to be told.",
      "यह एक डेमो संदेश है ताकि आप सूचना केंद्र आज़मा सकें। कुछ करने की ज़रूरत नहीं है। आप कैसे जानना चाहते हैं, यह चुनने के लिए सेटिंग खोलें।",
      "हा एक डेमो संदेश आहे जेणेकरून तुम्ही सूचना केंद्र वापरून पाहू शकता. काही करायची गरज नाही. तुम्हाला कसे कळवावे ते निवडण्यासाठी सेटिंग उघडा.")),
  }),
};

/* ------------------------------ notifyX helpers (push through the store) ------------------------------ */
const push = (userId: string, t: Tpl): AppNotification | null => useNotifications.getState().push({ ...t, userId });

export const notifyNewMatch = (userId: string, a: Parameters<typeof templates.newMatch>[0]) => push(userId, templates.newMatch(a));
export const notifyDeadline = (userId: string, a: Parameters<typeof templates.deadline>[0]) => push(userId, templates.deadline(a));
export const notifyMissingDocument = (userId: string, a: Parameters<typeof templates.missingDocument>[0]) => push(userId, templates.missingDocument(a));
export const notifyDocumentExpiring = (userId: string, a: Parameters<typeof templates.documentExpiring>[0]) => push(userId, templates.documentExpiring(a));
export const notifyDraftReminder = (userId: string, a: Parameters<typeof templates.draftReminder>[0]) => push(userId, templates.draftReminder(a));
export const notifyReceipt = (userId: string, a: Parameters<typeof templates.receipt>[0]) => push(userId, templates.receipt(a));
export const notifyStatus = (userId: string, a: Parameters<typeof templates.status>[0]) => push(userId, templates.status(a));
export const notifyCorrection = (userId: string, a: Parameters<typeof templates.correction>[0]) => push(userId, templates.correction(a));
export const notifyDelay = (userId: string, a: Parameters<typeof templates.delay>[0]) => push(userId, templates.delay(a));
export const notifyDecision = (userId: string, a: Parameters<typeof templates.decision>[0]) => push(userId, templates.decision(a));
export const notifyDisbursement = (userId: string, a: Parameters<typeof templates.disbursement>[0]) => push(userId, templates.disbursement(a));
export const notifyRenewal = (userId: string, a: Parameters<typeof templates.renewal>[0]) => push(userId, templates.renewal(a));

/** Demo action: creates one clearly labelled test notification (goes through prefs, so an opt-out is honoured). */
export async function sendTestNotification(userId: string): Promise<AppNotification | null> {
  if (canCallApi()) {
    const res = await apiJson<{ items: AppNotification[] }>("/api/notifications", {
      method: "POST",
      body: JSON.stringify({ action: "send_test" }),
    });
    if (res.ok && res.data.items.length) {
      useNotifications.setState({ items: res.data.items });
      return res.data.items[0];
    }
  }
  await sleep(150);
  return push(userId, templates.test(uid("t")));
}

/* ------------------------------ reminder scan ------------------------------ */
const DAY = 86_400_000;
const isoWeek = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return `${t.getUTCFullYear()}-w${Math.ceil(((t.getTime() - y0.getTime()) / DAY + 1) / 7)}`;
};

export const DRAFT_REMINDER_AFTER_DAYS = 1;
export const DEADLINE_WINDOW_DAYS = 14;
export const DOC_EXPIRY_WINDOW_DAYS = 30;

/**
 * Creates reminders for the signed-in user: stale drafts, approaching scheme deadlines and expiring documents.
 * De-duplicated by `eventKey` (safe to call on every dashboard mount). Returns how many NEW notifications were created.
 * Opt-outs and quiet hours are honoured by the store's `push`.
 */
export async function runReminderScan(userId: string, now = new Date()): Promise<number> {
  const apps = useApplications.getState().apps.filter((a) => a.ownerId === userId);
  const profile = useProfile.getState();
  const subjectIds = new Set(Object.values(profile.subjects).filter((s) => s.ownerId === userId).map((s) => s.id));
  subjectIds.add(userId);
  const docs = useDocuments.getState().docs.filter((d) => subjectIds.has(d.ownerId));
  let created = 0;
  const count = (n: AppNotification | null) => { if (n) created++; };

  // 1. draft reminders: untouched drafts older than a day (one per draft per week)
  for (const a of apps) {
    if (!DRAFT_STATUSES.includes(a.status)) continue;
    if (now.getTime() - new Date(a.updatedAt).getTime() < DRAFT_REMINDER_AFTER_DAYS * DAY) continue;
    const s = getScheme(a.schemeId);
    if (s) count(notifyDraftReminder(userId, { applicationId: a.id, schemeTitle: s.title, bucket: isoWeek(now) }));
  }

  // 2. approaching deadlines: schemes the user has a draft for, or that appear to match the active profile
  const active = profile.activeSubjectId ? profile.subjects[profile.activeSubjectId] : null;
  const watched = new Set(apps.filter((a) => DRAFT_STATUSES.includes(a.status)).map((a) => a.schemeId));
  if (active) for (const s of SCHEMES) if (evaluateScheme(s, active.answers, now).overall === "APPEARS_TO_MATCH") watched.add(s.id);
  for (const id of watched) {
    const s = getScheme(id);
    if (!s || s.deadline === "rolling") continue;
    const days = Math.ceil((new Date(s.deadline).getTime() - now.getTime()) / DAY);
    if (Number.isNaN(days) || days < 0 || days > DEADLINE_WINDOW_DAYS) continue;
    count(notifyDeadline(userId, { schemeId: s.id, schemeTitle: s.title, deadline: s.deadline, daysLeft: days }));
  }

  // 3. expiring / expired documents (only a real `expiresAt` is used: dates are never invented)
  for (const d of docs) {
    if (!d.expiresAt) continue;
    const days = Math.ceil((new Date(d.expiresAt).getTime() - now.getTime()) / DAY);
    if (Number.isNaN(days) || days > DOC_EXPIRY_WINDOW_DAYS) continue;
    count(notifyDocumentExpiring(userId, { docId: d.id, docType: d.type, expiresAt: d.expiresAt, expired: days < 0 }));
  }
  await sleep(0);
  return created;
}

export type { NotificationKind };
