"use client";
import type { Application, ApplicationStatus, BenefitRecord, Locale, LocalText, Notice, NotificationKind } from "@/lib/types";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { useApplications, currentAppVersion } from "@/store/applications";
import { useNotifications } from "@/store/notifications";
import { logAudit, trackBarrier } from "@/store/analytics";
import { useSession } from "@/store/session";
import { ROUTES } from "@/lib/routes";
import { sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "./api-client";
import { DEMO_NOTICE_TEXT, parseNoticeText, type ExtractedNotice } from "./notice";
import { benefitReminders } from "./tracking-core";

export * from "./tracking-core";

const L = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });
const getApp = (id: string) => useApplications.getState().apps.find((a) => a.id === id);
const actorId = () => useSession.getState().user?.id ?? "unknown";

function notify(app: Application, eventKey: string, kind: NotificationKind, title: LocalText, body: LocalText, href?: string) {
  useNotifications.getState().push({ userId: app.ownerId, eventKey, kind, title, body, href: href ?? ROUTES.application(app.id), isDemo: app.isDemo });
}

/* ------------------------------ Demo status simulator (clearly labelled, source = demo) ------------------------------ */
export interface SimStep { to: ApplicationStatus; labelKey: string }
const SIM: Partial<Record<ApplicationStatus, SimStep[]>> = {
  submitted: [{ to: "verification", labelKey: "applications.sim.verification" }],
  verification: [{ to: "department_review", labelKey: "applications.sim.review" }],
  department_review: [
    { to: "correction_requested", labelKey: "applications.sim.correction" },
    { to: "approved", labelKey: "applications.sim.approved" },
    { to: "rejected", labelKey: "applications.sim.rejected" },
  ],
  approved: [{ to: "disbursement_pending", labelKey: "applications.sim.disbursement" }],
  disbursement_pending: [{ to: "benefit_received", labelKey: "applications.sim.benefit" }],
  benefit_received: [{ to: "closed", labelKey: "applications.sim.closed" }],
};

/** Simulator is offered ONLY for sandbox submissions; handoff applications need real updates from the official site. */
export function simulatorSteps(app: Application): SimStep[] {
  const confirmedSandbox = app.submissions.some((s) => s.mode === "sandbox" && s.status === "confirmed");
  return confirmedSandbox ? SIM[app.status] ?? [] : [];
}

const RAW: Record<string, string> = {
  verification: "DEMO: Documents received and verification has started.",
  department_review: "DEMO: Verification complete. Application is with the department reviewer.",
  correction_requested: "DEMO: Application returned for correction. See the notice.",
  approved: "DEMO: Application approved (synthetic outcome).",
  rejected: "DEMO: Application rejected (synthetic outcome; synthetic reason: eligibility documents could not be matched).",
  disbursement_pending: "DEMO: Benefit sanctioned. Payment is being processed.",
  benefit_received: "DEMO: Payment marked as sent (synthetic).",
  closed: "DEMO: Application closed.",
};
const TITLES: Record<string, { kind: NotificationKind; title: LocalText; body: LocalText }> = {
  verification: { kind: "status", title: L("Demo update: verification started", "डेमो अपडेट: सत्यापन शुरू", "डेमो अपडेट: पडताळणी सुरू"), body: L("This is a simulated status. Open the application to see the timeline.", "यह नकली स्थिति है। समयरेखा देखने के लिए आवेदन खोलें।", "ही नक्कल स्थिती आहे. कालरेषा पाहण्यासाठी अर्ज उघडा.") },
  department_review: { kind: "status", title: L("Demo update: department review", "डेमो अपडेट: विभागीय समीक्षा", "डेमो अपडेट: विभागीय पुनरावलोकन"), body: L("This is a simulated status. Nothing is decided yet.", "यह नकली स्थिति है। अभी कुछ तय नहीं हुआ है।", "ही नक्कल स्थिती आहे. अजून काहीही ठरलेले नाही.") },
  correction_requested: { kind: "correction", title: L("Demo notice: correction requested", "डेमो सूचना: सुधार माँगा गया", "डेमो सूचना: दुरुस्ती मागितली"), body: L("A synthetic notice was added. Open it, fix the listed items and resubmit before the deadline.", "एक नकली सूचना जोड़ी गई है। उसे खोलें, बताई गई बातें सुधारें और समय-सीमा से पहले फिर जमा करें।", "एक नक्कल सूचना जोडली आहे. ती उघडा, सांगितलेल्या गोष्टी दुरुस्त करा आणि मुदतीपूर्वी पुन्हा सादर करा.") },
  approved: { kind: "decision", title: L("Demo outcome: approved", "डेमो परिणाम: स्वीकृत", "डेमो निकाल: मंजूर"), body: L("This is a simulated outcome for the demo, not a real decision.", "यह डेमो का नकली परिणाम है, असली निर्णय नहीं।", "हा डेमोचा नक्कल निकाल आहे, खरा निर्णय नाही.") },
  rejected: { kind: "decision", title: L("Demo outcome: rejected", "डेमो परिणाम: अस्वीकृत", "डेमो निकाल: नाकारले"), body: L("This is a simulated outcome. Read the reason and see what you can do next.", "यह नकली परिणाम है। कारण पढ़ें और आगे के विकल्प देखें।", "हा नक्कल निकाल आहे. कारण वाचा आणि पुढील पर्याय पहा.") },
  disbursement_pending: { kind: "disbursement", title: L("Demo update: payment pending", "डेमो अपडेट: भुगतान लंबित", "डेमो अपडेट: देयक प्रलंबित"), body: L("Simulated. When you really receive money, record it yourself in the application.", "नकली। असल में पैसा मिलने पर उसे आवेदन में स्वयं दर्ज करें।", "नक्कल. खरोखर पैसे मिळाल्यावर ते अर्जात स्वतः नोंदवा.") },
  benefit_received: { kind: "disbursement", title: L("Demo update: benefit marked received", "डेमो अपडेट: लाभ प्राप्त चिह्नित", "डेमो अपडेट: लाभ मिळाला म्हणून नोंद"), body: L("Simulated. Receiving a benefit is separate from approval: record your real receipt.", "नकली। लाभ मिलना स्वीकृति से अलग है: अपनी असली रसीद दर्ज करें।", "नक्कल. लाभ मिळणे हे मंजुरीपासून वेगळे आहे: तुमची खरी पावती नोंदवा.") },
};

export async function runSimulatorStep(appId: string, to: ApplicationStatus): Promise<boolean> {
  if (canCallApi()) {
    const res = await apiJson<{ app: Application }>(`/api/applications/${encodeURIComponent(appId)}/status`, {
      method: "POST",
      body: JSON.stringify({ kind: "simulate", to }),
    });
    if (res.ok) {
      useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
      const n = TITLES[to];
      const count = res.data.app.statusEvents.length;
      if (n) notify(res.data.app, `status:${appId}:${to}:${count}`, n.kind, n.title, n.body, to === "correction_requested" ? ROUTES.applicationCorrection(appId) : undefined);
      return true;
    }
  }
  await sleep(350);
  const app = getApp(appId);
  if (!app || !simulatorSteps(app).some((s) => s.to === to)) return false;
  const store = useApplications.getState();
  const reason = to === "rejected" ? "synthetic" : undefined;
  store.addStatusEvent(appId, { rawStatus: RAW[to] ?? `DEMO: ${to}`, normalizedStatus: to, source: "demo", reason });
  if (to === "correction_requested") {
    const schema = getFormSchema(getScheme(app.schemeId)?.templateId ?? "generic");
    const deadline = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10);
    const text = DEMO_NOTICE_TEXT(deadline);
    const parsed = parseNoticeText(text, schema);
    store.addNotice(appId, { rawText: text, source: "demo-official", reasonSummary: parsed.reasonSummary, deadline, missingFields: parsed.missingFields });
  }
  const n = TITLES[to];
  const count = (getApp(appId)?.statusEvents.length ?? 0);
  if (n) notify(app, `status:${appId}:${to}:${count}`, n.kind, n.title, n.body, to === "correction_requested" ? ROUTES.applicationCorrection(appId) : undefined);
  logAudit({ actorId: actorId(), action: "status.simulate", resourceId: appId, meta: { to } });
  return true;
}

/* ------------------------------ Citizen-reported update ("I got an update") ------------------------------ */
export const CITIZEN_STATUS_CHOICES: ApplicationStatus[] = ["submitted", "verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending", "benefit_received", "closed"];

export function reportCitizenUpdate(appId: string, input: { status: ApplicationStatus; rawText: string; reason?: string }): { ok: boolean } {
  const raw = input.rawText.trim();
  if (!getApp(appId) || raw.length < 3 || raw.length > 400 || !CITIZEN_STATUS_CHOICES.includes(input.status)) return { ok: false };
  useApplications.getState().addStatusEvent(appId, { rawStatus: raw, normalizedStatus: input.status, source: "citizen", reason: input.reason?.trim() || undefined });
  logAudit({ actorId: actorId(), action: "status.citizen_reported", resourceId: appId, meta: { status: input.status } });
  if (canCallApi()) {
    void apiJson<{ app: Application }>(`/api/applications/${encodeURIComponent(appId)}/status`, {
      method: "POST",
      body: JSON.stringify({ kind: "citizen_report", status: input.status, rawText: raw, reason: input.reason }),
    });
  }
  return { ok: true };
}

/* ------------------------------ Withdraw ------------------------------ */
const WITHDRAWABLE: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded", "handoff_pending", "submitted", "verification", "department_review", "correction_requested"];
/** Withdrawal is supported for sandbox/demo submissions and unsent drafts; official applications are withdrawn on the official site. */
export function canWithdraw(app: Application): "yes" | "official_site" | "no" {
  if (!WITHDRAWABLE.includes(app.status)) return "no";
  const confirmedOfficialish = app.submissions.some((s) => s.mode !== "sandbox" && s.status === "confirmed");
  return confirmedOfficialish ? "official_site" : "yes";
}
export function withdrawApplication(appId: string): { ok: boolean } {
  const app = getApp(appId);
  if (!app || canWithdraw(app) !== "yes") return { ok: false };
  useApplications.getState().withdraw(appId);
  logAudit({ actorId: actorId(), action: "status.withdraw", resourceId: appId });
  if (canCallApi()) {
    void apiJson(`/api/applications/${encodeURIComponent(appId)}?action=withdraw`, { method: "DELETE" });
  }
  return { ok: true };
}

/* ------------------------------ Notice import & correction ------------------------------ */
export function importNotice(appId: string, n: ExtractedNotice): Notice | null {
  if (!getApp(appId)) return null;
  const notice = useApplications.getState().addNotice(appId, { rawText: n.rawText, source: "citizen-imported", reasonSummary: n.reasonSummary, deadline: n.deadline, missingFields: n.missingFields });
  const language: Locale = useSession.getState().locale;
  const app = getApp(appId) as Application;
  for (const code of n.codes.length ? n.codes : ["other"]) trackBarrier({ stage: "correction", reason: "correction_reason", schemeId: app.schemeId, detail: code, language });
  logAudit({ actorId: actorId(), action: "notice.import", resourceId: appId });
  if (canCallApi()) {
    void apiJson(`/api/applications/${encodeURIComponent(appId)}/correction`, {
      method: "POST",
      body: JSON.stringify({ action: "import_notice", rawText: n.rawText }),
    });
  }
  return notice;
}

/** Creates the linked correction version (the original submitted version stays immutable). Idempotent while one is open. */
export function startCorrection(appId: string, notice: Notice | null): { ok: boolean; created: boolean; version?: number } {
  const app = getApp(appId);
  if (!app) return { ok: false, created: false };
  const cur = currentAppVersion(app);
  if (cur.reason === "correction" && !cur.locked) return { ok: true, created: false, version: cur.version };
  if (app.status !== "correction_requested") return { ok: false, created: false };
  const v = useApplications.getState().createCorrectionVersion(appId, {});
  if (!v) return { ok: false, created: false };
  useApplications.getState().addStatusEvent(appId, { rawStatus: `Correction version ${v.version} started by citizen (original version ${cur.version} kept unchanged)`, normalizedStatus: "correction_requested", source: "citizen" });
  const language: Locale = useSession.getState().locale;
  const codes = notice ? parseNoticeText(notice.rawText, getFormSchema(getScheme(app.schemeId)?.templateId ?? "generic")).codes : [];
  for (const code of codes.length ? codes : ["other"]) trackBarrier({ stage: "correction", reason: "correction_reason", schemeId: app.schemeId, detail: `fix_${code}`, language });
  logAudit({ actorId: actorId(), action: "correction.start", resourceId: appId, meta: { version: v.version } });
  if (canCallApi()) {
    void apiJson<{ app: Application }>(`/api/applications/${encodeURIComponent(appId)}/correction`, {
      method: "POST",
      body: JSON.stringify({ action: "start_revision" }),
    }).then((res) => {
      if (res.ok) useApplications.setState((s) => ({ apps: s.apps.map((a) => (a.id === appId ? res.data.app : a)) }));
    });
  }
  return { ok: true, created: true, version: v.version };
}

/* ------------------------------ After approval: benefit records & reminders ------------------------------ */
export function recordBenefit(appId: string, r: Omit<BenefitRecord, "id">): { ok: boolean } {
  if (!getApp(appId) || Number.isNaN(new Date(r.date).getTime())) return { ok: false };
  if (r.amount !== null && (!Number.isFinite(r.amount) || r.amount < 0)) return { ok: false };
  useApplications.getState().addBenefitRecord(appId, r);
  logAudit({ actorId: actorId(), action: "benefit.record", resourceId: appId, meta: { kind: r.kind, source: r.source } });
  if (canCallApi()) {
    void apiJson(`/api/applications/${encodeURIComponent(appId)}/status`, {
      method: "POST",
      body: JSON.stringify({
        kind: "benefit_record",
        recordKind: r.kind,
        amount: r.amount,
        date: r.date.slice(0, 10),
        source: r.source,
        note: r.note,
      }),
    });
  }
  return { ok: true };
}

/** Push (deduped) reminders for instalments / renewals / re-verification dates the citizen recorded. */
export function pushBenefitReminders(app: Application): void {
  for (const r of benefitReminders(app)) {
    notify(app, `renewal:${app.id}:${r.id}`, "renewal",
      L("A date you saved is coming up", "आपकी सहेजी तारीख नज़दीक है", "तुम्ही जतन केलेली तारीख जवळ येत आहे"),
      L("Open the application to check your saved renewal, instalment or re-verification date.", "सहेजी हुई नवीनीकरण / किस्त / पुनः सत्यापन तारीख देखने के लिए आवेदन खोलें।", "जतन केलेली नूतनीकरण / हप्ता / पुनर्पडताळणी तारीख पाहण्यासाठी अर्ज उघडा."));
  }
}

/** Push a (deduped) delay notice when the published timeline has passed. */
export function pushDelayNotice(app: Application): void {
  notify(app, `delay:${app.id}`, "delay",
    L("This is taking longer than published", "यह प्रकाशित समय से ज़्यादा लग रहा है", "हे प्रकाशित वेळेपेक्षा जास्त लागत आहे"),
    L("Open the application to see confirmed reasons, possible explanations and what you can do next.", "पुष्ट कारण, संभावित स्पष्टीकरण और आगे क्या कर सकते हैं यह देखने के लिए आवेदन खोलें।", "निश्चित कारणे, संभाव्य स्पष्टीकरणे आणि पुढे काय करता येईल ते पाहण्यासाठी अर्ज उघडा."));
}
