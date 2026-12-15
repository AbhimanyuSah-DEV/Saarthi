import type { Application, ApplicationStatus, SessionUser, SubjectProfile } from "@/lib/types";
import type { QueueDoc, QueueItem } from "@/data/demo-queue";
import { ROUTES } from "@/lib/routes";
import { sleep } from "@/lib/utils";
import { useAdminConfig, type OfficerOverride } from "@/store/admin-config";
import { useAnalytics } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { useNotifications } from "@/store/notifications";
import { useSession } from "@/store/session";
import { apiJson, canCallApi } from "./api-client";

/**
 * Demo Officer Workspace service (PRD 4.12). EVERYTHING here is a SANDBOX SIMULATION: there are no real decisions,
 * no real approval or disbursement. Rows are synthetic DEMO records plus any sandbox applications created in this browser.
 */
export type QueueTab = "all" | "verification" | "incomplete" | "escalated";
export const VERIFICATION_STATUSES: ApplicationStatus[] = ["submitted", "verification", "department_review"];
export const INCOMPLETE_STATUSES: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded", "correction_requested", "handoff_pending", "submission_pending"];
const TERMINAL: ApplicationStatus[] = ["approved", "rejected", "closed", "withdrawn", "benefit_received", "disbursement_pending"];

export type OfficerAction = "verify" | "approve" | "reject" | "correction" | "escalate";
/** Which simulated actions are available for a status. Drafts and finished cases have none. */
export function allowedActions(status: ApplicationStatus): OfficerAction[] {
  if (status === "submitted") return ["verify", "correction", "escalate"];
  if (status === "verification") return ["verify", "approve", "reject", "correction", "escalate"];
  if (status === "department_review") return ["approve", "reject", "correction", "escalate"];
  return [];
}
export const isTerminal = (s: ApplicationStatus) => TERMINAL.includes(s);

export function tabOf(item: QueueItem, tab: QueueTab): boolean {
  if (tab === "all") return true;
  if (tab === "escalated") return item.escalated;
  if (tab === "verification") return VERIFICATION_STATUSES.includes(item.status);
  return INCOMPLETE_STATUSES.includes(item.status);
}

const DOC_FROM_REAL = (a: Application): QueueDoc[] => {
  const v = a.versions.find((x) => x.id === a.currentVersionId) ?? a.versions[a.versions.length - 1];
  return Object.keys(v?.docRefs ?? {}).map(() => ({ docType: "other" as const, state: "pending" as const }));
};

/** Merge synthetic rows, real sandbox applications from this browser, and officer overrides (pure; unit-tested). */
export function buildQueue(
  demo: QueueItem[], apps: Application[], subjects: Record<string, SubjectProfile>, overrides: Record<string, OfficerOverride>, language: QueueItem["language"],
): QueueItem[] {
  const real: QueueItem[] = apps.map((a) => ({
    id: a.id, origin: "sandbox" as const, citizen: subjects[a.subjectId]?.displayName ?? "Citizen", schemeId: a.schemeId,
    submittedOn: a.submissions[0]?.createdAt ?? a.updatedAt, status: a.status, escalated: false, docs: DOC_FROM_REAL(a), ownerId: a.ownerId, language,
  }));
  return [...real, ...demo].map((it) => {
    const o = overrides[it.id];
    return o ? { ...it, status: o.status ?? it.status, escalated: o.escalated ?? it.escalated } : it;
  });
}

export const CORRECTION_REASONS = ["name_mismatch", "missing_document", "unclear_photo", "income_mismatch", "other"] as const;
export type CorrectionReason = (typeof CORRECTION_REASONS)[number];

export type ActionInput =
  | { action: "verify" } | { action: "approve" } | { action: "escalate" }
  | { action: "reject"; reason: string }
  | { action: "correction"; reasons: CorrectionReason[]; note: string };
export type ActionResult = { ok: true; status: ApplicationStatus } | { ok: false; error: "not_allowed" | "reason_required" | "reasons_required" };

const NEXT: Record<Exclude<OfficerAction, "escalate">, ApplicationStatus> = { verify: "department_review", approve: "approved", reject: "rejected", correction: "correction_requested" };
const RAW: Record<OfficerAction, string> = {
  verify: "Documents checked (Demo officer simulation)", approve: "Approved (Demo officer simulation, not an official decision)",
  reject: "Rejected (Demo officer simulation, not an official decision)", correction: "Correction requested (Demo officer simulation)", escalate: "Escalated for senior review (Demo)",
};

/** Performs ONE simulated action. For real sandbox applications it also adds a `demo`-sourced status event and notifies the citizen. */
export async function performAction(item: QueueItem, input: ActionInput, officer: SessionUser): Promise<ActionResult> {
  if (!allowedActions(item.status).includes(input.action)) return { ok: false, error: "not_allowed" };
  if (input.action === "reject" && input.reason.trim().length < 5) return { ok: false, error: "reason_required" };
  if (input.action === "correction" && input.reasons.length === 0) return { ok: false, error: "reasons_required" };
  await sleep(300);

  const status: ApplicationStatus = input.action === "escalate" ? item.status : NEXT[input.action];
  const note = input.action === "reject" ? input.reason.trim() : input.action === "correction" ? `${input.reasons.join(", ")}${input.note.trim() ? `: ${input.note.trim()}` : ""}`.slice(0, 300) : undefined;
  const config = useAdminConfig.getState();
  config.recordOfficer(item.id, { status, ...(input.action === "escalate" ? { escalated: true } : {}) }, { actor: officer.id, kind: input.action, status, note });
  useAnalytics.getState().logAudit({ actorId: officer.id, action: `demo.officer.${input.action}`, resourceId: item.id, meta: { origin: item.origin, demo: true } });

  if (canCallApi()) {
    void apiJson("/api/officer/action", {
      method: "POST",
      body: JSON.stringify({
        itemId: item.id,
        origin: item.origin,
        currentStatus: item.status,
        ...input,
      }),
    });
  }

  if (item.origin === "sandbox") {
    const app = useApplications.getState().apps.find((a) => a.id === item.id);
    if (app) {
      if (input.action !== "escalate") {
        useApplications.getState().addStatusEvent(app.id, { rawStatus: RAW[input.action], normalizedStatus: status, source: "demo", reason: note });
      }
      notifyCitizen(app, input);
      if (input.action === "correction") {
        for (const r of input.reasons) useAnalytics.getState().trackBarrier({ stage: "correction", reason: "correction_reason", schemeId: app.schemeId, detail: r, language: useSession.getState().locale });
      }
    }
  }
  return { ok: true, status };
}

function notifyCitizen(app: Application, input: ActionInput) {
  if (input.action === "escalate") return;
  const push = useNotifications.getState().push;
  const n = app.statusEvents.length;
  const base = { userId: app.ownerId, isDemo: true };
  if (input.action === "correction") {
    push({ ...base, eventKey: `correction:${app.id}:${n}`, kind: "correction", href: ROUTES.applicationCorrection(app.id),
      title: { en: "A correction is needed (Demo)", hi: "सुधार की ज़रूरत है (डेमो)", mr: "दुरुस्ती आवश्यक आहे (डेमो)" },
      body: { en: "The demo reviewer asked for a change. Open the application and make the correction.", hi: "डेमो समीक्षक ने बदलाव माँगा है। आवेदन खोलकर सुधार करें।", mr: "डेमो तपासनीसाने बदल मागितला आहे. अर्ज उघडून दुरुस्ती करा." } });
  } else if (input.action === "verify") {
    push({ ...base, eventKey: `status:${app.id}:${n}`, kind: "status", href: ROUTES.application(app.id),
      title: { en: "Status update (Demo)", hi: "स्थिति अपडेट (डेमो)", mr: "स्थिती अपडेट (डेमो)" },
      body: { en: "Your documents were checked in the demo workflow. Open the application to follow the next step.", hi: "डेमो प्रक्रिया में आपके दस्तावेज़ जाँचे गए। अगला चरण देखने के लिए आवेदन खोलें।", mr: "डेमो प्रक्रियेत तुमची कागदपत्रे तपासली. पुढचा टप्पा पाहण्यासाठी अर्ज उघडा." } });
  } else {
    push({ ...base, eventKey: `decision:${app.id}:${n}`, kind: "decision", href: ROUTES.application(app.id),
      title: { en: "A demo decision was recorded", hi: "डेमो निर्णय दर्ज हुआ", mr: "डेमो निर्णय नोंदवला गेला" },
      body: { en: "This is a simulation, not an official decision. Open the application to read the reason and your options.", hi: "यह अनुकरण है, आधिकारिक निर्णय नहीं। कारण और विकल्प पढ़ने के लिए आवेदन खोलें।", mr: "हे अनुकरण आहे, अधिकृत निर्णय नाही. कारण आणि पर्याय वाचण्यासाठी अर्ज उघडा." } });
  }
}
