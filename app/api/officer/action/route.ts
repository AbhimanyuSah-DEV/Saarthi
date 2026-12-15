import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { allowedActions } from "@/services/officer";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { ApplicationStatus } from "@/lib/types";
import type { OfficerOverride } from "@/store/admin-config";

const OfficerActionSchema = z.object({
  itemId: z.string().min(1),
  origin: z.enum(["sandbox", "demo"]),
  currentStatus: z.string(),
  action: z.enum(["verify", "approve", "reject", "correction", "escalate"]),
  reason: z.string().max(400).optional(),
  reasons: z.array(z.string()).optional(),
  note: z.string().max(300).optional(),
});

const NEXT: Record<"verify" | "approve" | "reject" | "correction", ApplicationStatus> = {
  verify: "department_review",
  approve: "approved",
  reject: "rejected",
  correction: "correction_requested",
};

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== "officer" && user.role !== "admin")) {
    return fail(403, "forbidden", "Sandbox officer or administrator role required.");
  }

  const parsed = await parseBody(req, OfficerActionSchema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  if (!allowedActions(d.currentStatus as ApplicationStatus).includes(d.action)) {
    return fail(400, "not_allowed", `Action "${d.action}" is not allowed for status "${d.currentStatus}".`);
  }
  if (d.action === "reject" && (!d.reason || d.reason.trim().length < 5)) {
    return fail(400, "reason_required", "A rejection reason (min 5 characters) is required.");
  }
  if (d.action === "correction" && (!d.reasons || d.reasons.length === 0)) {
    return fail(400, "reasons_required", "Select at least one correction reason.");
  }

  const db = getLocalDb();
  const now = new Date().toISOString();
  const nextStatus: ApplicationStatus = d.action === "escalate" ? (d.currentStatus as ApplicationStatus) : NEXT[d.action];
  const note = d.action === "reject"
    ? d.reason!.trim()
    : d.action === "correction"
      ? `${d.reasons!.join(", ")}${d.note?.trim() ? `: ${d.note.trim()}` : ""}`.slice(0, 300)
      : undefined;

  const ovRow = db.prepare("SELECT value_json FROM admin_config WHERE key = 'officer_overrides'").get();
  const overrides = ovRow ? (JSON.parse(String(ovRow.value_json)) as Record<string, OfficerOverride>) : {};
  const curOv = overrides[d.itemId] ?? { events: [] };
  overrides[d.itemId] = {
    ...curOv,
    status: nextStatus,
    ...(d.action === "escalate" ? { escalated: true } : {}),
    events: [
      ...curOv.events,
      { id: `oe_${crypto.randomBytes(6).toString("hex")}`, at: now, actor: user.id, kind: d.action, status: nextStatus, note },
    ],
  };

  db.prepare(
    `INSERT INTO admin_config (key, value_json, updated_at) VALUES ('officer_overrides', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
  ).run(JSON.stringify(overrides), now);

  if (d.origin === "sandbox") {
    const appRow = db.prepare("SELECT * FROM applications WHERE id = ? AND is_demo = 1 AND deleted_at IS NULL").get(d.itemId);
    if (appRow) {
      const app = loadAppFromRow(appRow);
      if (d.action !== "escalate") {
        const updated = {
          ...app,
          status: nextStatus,
          statusEvents: [
            ...app.statusEvents,
            {
              id: `se_${crypto.randomBytes(6).toString("hex")}`,
              applicationId: app.id,
              rawStatus: `DEMO officer: ${d.action}${note ? ` (${note})` : ""}`,
              normalizedStatus: nextStatus,
              source: "demo" as const,
              observedAt: now,
              ...(note ? { reason: note } : {}),
            },
          ],
          updatedAt: now,
        };
        saveAppToDb(updated);
      }

      db.prepare("UPDATE sandbox_applications SET status = ?, escalated = ?, updated_at = ? WHERE application_id = ?")
        .run(nextStatus, d.action === "escalate" ? 1 : 0, now, app.id);

      db.prepare(
        `INSERT OR IGNORE INTO notifications (id, user_id, event_key, kind, title_json, body_json, href, delivery_json, is_demo, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      ).run(
        `ntf_${crypto.randomBytes(8).toString("hex")}`,
        app.ownerId,
        `officer:${app.id}:${d.action}:${app.statusEvents.length}`,
        d.action === "correction" ? "correction" : d.action === "verify" ? "status" : "decision",
        JSON.stringify({ en: `Demo officer update: ${d.action}`, hi: `डेमो अधिकारी अपडेट: ${d.action}`, mr: `डेमो अधिकारी अपडेट: ${d.action}` }),
        JSON.stringify({ en: note ?? "Open your application to review the latest sandbox status.", hi: "नवीनतम स्थिति देखने के लिए आवेदन खोलें।", mr: "नवीन स्थिती पाहण्यासाठी अर्ज उघडा." }),
        d.action === "correction" ? `/applications/${app.id}/correction` : `/applications/${app.id}`,
        JSON.stringify({ inapp: "delivered" }),
        now,
      );
    }
  }

  writeAuditEvent(user.id, `demo.officer.${d.action}`, d.itemId, { origin: d.origin, demo: true });
  return ok({ status: nextStatus, override: overrides[d.itemId] });
}
