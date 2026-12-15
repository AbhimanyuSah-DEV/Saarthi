import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { runReminderScan } from "@/services/notifications";
import type { AppNotification, Channel, NotificationPrefs } from "@/lib/types";

const DEFAULT_PREFS: NotificationPrefs = {
  channels: { inapp: true, sms: false, whatsapp: false, email: false, push: false, voice: false },
  quietHours: { enabled: false, from: "21:00", to: "07:00" },
  frequency: "instant",
};

function rowToNotif(r: Record<string, unknown>): AppNotification {
  return {
    id: String(r.id),
    userId: String(r.user_id),
    eventKey: String(r.event_key),
    kind: String(r.kind) as AppNotification["kind"],
    title: JSON.parse(String(r.title_json)),
    body: JSON.parse(String(r.body_json)),
    ...(r.href ? { href: String(r.href) } : {}),
    createdAt: String(r.created_at),
    readAt: r.read_at ? String(r.read_at) : null,
    delivery: JSON.parse(String(r.delivery_json || "{}")),
    isDemo: Boolean(r.is_demo),
  };
}

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const db = getLocalDb();
  const rows = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").all(user.id);
  const prefRow = db.prepare("SELECT prefs_json FROM notification_prefs WHERE user_id = ?").get(user.id);
  const prefs = prefRow ? (JSON.parse(String(prefRow.prefs_json)) as NotificationPrefs) : DEFAULT_PREFS;

  return ok({
    items: rows.map(rowToNotif),
    prefs,
    unreadCount: rows.filter((r) => !r.read_at).length,
  });
}

const NotifActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("mark_read"), id: z.string().min(1) }),
  z.object({ action: z.literal("mark_unread"), id: z.string().min(1) }),
  z.object({ action: z.literal("mark_all_read") }),
  z.object({ action: z.literal("delete"), id: z.string().min(1) }),
  z.object({
    action: z.literal("update_prefs"),
    prefs: z.object({
      channels: z.record(z.enum(["inapp", "sms", "whatsapp", "email", "push", "voice"]), z.boolean()).optional(),
      quietHours: z.object({ enabled: z.boolean(), from: z.string(), to: z.string() }).optional(),
      frequency: z.enum(["instant", "daily"]).optional(),
    }),
  }),
  z.object({ action: z.literal("send_test") }),
  z.object({ action: z.literal("scan_reminders") }),
]);

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, NotifActionSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "mark_read") {
    db.prepare("UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?").run(now, d.id, user.id);
  } else if (d.action === "mark_unread") {
    db.prepare("UPDATE notifications SET read_at = NULL WHERE id = ? AND user_id = ?").run(d.id, user.id);
  } else if (d.action === "mark_all_read") {
    db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(now, user.id);
  } else if (d.action === "delete") {
    db.prepare("DELETE FROM notifications WHERE id = ? AND user_id = ?").run(d.id, user.id);
  } else if (d.action === "update_prefs") {
    const curRow = db.prepare("SELECT prefs_json FROM notification_prefs WHERE user_id = ?").get(user.id);
    const cur = curRow ? (JSON.parse(String(curRow.prefs_json)) as NotificationPrefs) : DEFAULT_PREFS;
    const next: NotificationPrefs = {
      channels: { ...cur.channels, ...(d.prefs.channels as Partial<Record<Channel, boolean>>) },
      quietHours: d.prefs.quietHours ?? cur.quietHours,
      frequency: d.prefs.frequency ?? cur.frequency,
    };
    db.prepare(
      `INSERT INTO notification_prefs (user_id, prefs_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET prefs_json=excluded.prefs_json, updated_at=excluded.updated_at`,
    ).run(user.id, JSON.stringify(next), now);
    return ok({ prefs: next });
  } else if (d.action === "send_test") {
    const id = `ntf_${crypto.randomBytes(8).toString("hex")}`;
    const eventKey = `test:${crypto.randomBytes(6).toString("hex")}`;
    db.prepare(
      `INSERT INTO notifications (id, user_id, event_key, kind, title_json, body_json, href, delivery_json, is_demo, created_at)
       VALUES (?, ?, ?, 'system', ?, ?, '/notifications', ?, 1, ?)`,
    ).run(
      id,
      user.id,
      eventKey,
      JSON.stringify({ en: "Test notification (demo)", hi: "टेस्ट सूचना (डेमो)", mr: "चाचणी सूचना (डेमो)" }),
      JSON.stringify({
        en: "This is a server-persisted demo notification. External SMS/WhatsApp/Email channels stay disabled unless configured.",
        hi: "यह सर्वर-सहेजी गई डेमो सूचना है।",
        mr: "ही सर्व्हरवर जतन केलेली डेमो सूचना आहे.",
      }),
      JSON.stringify({ inapp: "delivered" }),
      now,
    );
  } else if (d.action === "scan_reminders") {
    // Run client-compatible reminder scan count
    const created = await runReminderScan(user.id);
    return ok({ scanned: true, created });
  }

  const rows = db.prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 100").all(user.id);
  return ok({ items: rows.map(rowToNotif) });
}
