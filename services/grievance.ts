"use client";
import { logAudit } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { useNotifications } from "@/store/notifications";
import { useSession } from "@/store/session";
import { ROUTES } from "@/lib/routes";
import { demoRef, sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "./api-client";

export type GrievanceChannel = "portal" | "email" | "whatsapp";
export const GRIEVANCE_CHANNELS: GrievanceChannel[] = ["portal", "email", "whatsapp"];
export const MAX_LETTER = 6000;

export type GrievanceSendResult =
  | { ok: true; ref: string; channel: GrievanceChannel }
  | { ok: false; reason: "empty" | "too_long" | "not_found" };

/** SIMULATED send: nothing leaves the device. Records an audit entry (no letter text) and a DEMO reference. */
export async function sendGrievanceDemo(appId: string, channel: GrievanceChannel, text: string): Promise<GrievanceSendResult> {
  const body = text.trim();
  if (body.length < 20) return { ok: false, reason: "empty" };
  if (body.length > MAX_LETTER) return { ok: false, reason: "too_long" };
  if (canCallApi()) {
    const res = await apiJson<{ grievance: { id: string } }>(`/api/applications/${encodeURIComponent(appId)}/grievance`, {
      method: "POST",
      body: JSON.stringify({ channel, letterText: body }),
    });
    if (res.ok) {
      return { ok: true, ref: res.data.grievance.id, channel };
    }
    if (res.error.code === "not_found") return { ok: false, reason: "not_found" };
  }
  const app = useApplications.getState().apps.find((a) => a.id === appId);
  if (!app) return { ok: false, reason: "not_found" };
  await sleep(900);
  const ref = demoRef("GRV");
  logAudit({ actorId: useSession.getState().user?.id ?? "unknown", action: "grievance.send_demo", resourceId: appId, meta: { channel } });
  useNotifications.getState().push({
    userId: app.ownerId, eventKey: `grievance:${appId}:${ref}`, kind: "system",
    title: { en: "Demo: grievance letter sent (simulated)", hi: "डेमो: शिकायत पत्र भेजा गया (अनुकरण)", mr: "डेमो: तक्रार पत्र पाठवले (अनुकरण)" },
    body: { en: "Nothing reached any office. Use the official portal to file a real grievance.", hi: "कुछ भी किसी कार्यालय तक नहीं पहुँचा। असली शिकायत के लिए आधिकारिक पोर्टल का उपयोग करें।", mr: "काहीही कोणत्याही कार्यालयापर्यंत पोहोचले नाही. खरी तक्रार करण्यासाठी अधिकृत पोर्टल वापरा." },
    href: ROUTES.applicationGrievance(appId), isDemo: true,
  });
  return { ok: true, ref, channel };
}
