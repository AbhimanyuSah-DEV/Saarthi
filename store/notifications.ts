"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AppNotification, Channel, ChannelDelivery, LocalText, NotificationKind, NotificationPrefs } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { apiJson, canCallApi } from "@/services/api-client";
import { persistOptions, register } from "./persist";

export interface PushInput {
  userId: string;
  /** stable id of the triggering event, e.g. `correction:APP123:v2`. Used for de-duplication. */
  eventKey: string;
  kind: NotificationKind;
  title: LocalText;
  body: LocalText; // plain language: what happened, why it matters, one next action. NO Aadhaar/bank numbers.
  href?: string; // deep link, requires login
  isDemo?: boolean;
}

const DEFAULT_PREFS: NotificationPrefs = {
  channels: { inapp: true, sms: false, whatsapp: false, email: false, push: false, voice: false },
  quietHours: { enabled: false, from: "21:00", to: "07:00" },
  frequency: "instant",
};

interface NotificationState {
  items: AppNotification[];
  prefs: NotificationPrefs;
  /** Creates a notification unless: duplicate (same event+user), or in-app opted out. Returns it or null. */
  push: (n: PushInput) => AppNotification | null;
  markRead: (id: string) => void;
  markUnread: (id: string) => void;
  markAllRead: (userId: string) => void;
  remove: (id: string) => void;
  setChannel: (c: Channel, enabled: boolean) => void;
  setQuietHours: (q: Partial<NotificationPrefs["quietHours"]>) => void;
  setFrequency: (f: NotificationPrefs["frequency"]) => void;
  clearUser: (userId: string) => void;
}

const inQuietHours = (q: NotificationPrefs["quietHours"], d = new Date()) => {
  if (!q.enabled) return false;
  const mins = d.getHours() * 60 + d.getMinutes();
  const [fh, fm] = q.from.split(":").map(Number);
  const [th, tm] = q.to.split(":").map(Number);
  const from = fh * 60 + fm, to = th * 60 + tm;
  return from <= to ? mins >= from && mins < to : mins >= from || mins < to;
};

export const useNotifications = register(
  create<NotificationState>()(
    persist(
      (set, get) => ({
        items: [],
        prefs: DEFAULT_PREFS,
        push: (n) => {
          const { items, prefs } = get();
          // de-duplicate by event + recipient (PDF §13)
          if (items.some((i) => i.userId === n.userId && i.eventKey === n.eventKey)) return null;
          // opt-out honoured
          if (!prefs.channels.inapp) return null;
          const quiet = inQuietHours(prefs.quietHours);
          const delivery: Partial<Record<Channel, ChannelDelivery>> = { inapp: "delivered" };
          (["sms", "whatsapp", "email", "push", "voice"] as Channel[]).forEach((c) => {
            if (!prefs.channels[c]) return;
            // Live providers are NOT connected: never claim "delivered". Show simulated sends in demo.
            delivery[c] = quiet ? "queued" : "simulated";
          });
          const item: AppNotification = {
            id: uid("ntf"), userId: n.userId, eventKey: n.eventKey, kind: n.kind, title: n.title, body: n.body,
            href: n.href, createdAt: nowIso(), readAt: null, delivery, isDemo: n.isDemo ?? true,
          };
          set({ items: [item, ...items] });
          return item;
        },
        markRead: (id) => {
          set((s) => ({ items: s.items.map((i) => (i.id === id && !i.readAt ? { ...i, readAt: nowIso() } : i)) }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "mark_read", id }) });
        },
        markUnread: (id) => {
          set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, readAt: null } : i)) }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "mark_unread", id }) });
        },
        markAllRead: (userId) => {
          set((s) => ({ items: s.items.map((i) => (i.userId === userId && !i.readAt ? { ...i, readAt: nowIso() } : i)) }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "mark_all_read" }) });
        },
        remove: (id) => {
          set((s) => ({ items: s.items.filter((i) => i.id !== id) }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "delete", id }) });
        },
        setChannel: (c, enabled) => {
          set((s) => ({ prefs: { ...s.prefs, channels: { ...s.prefs.channels, [c]: enabled } } }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "update_prefs", prefs: { channels: { [c]: enabled } } }) });
        },
        setQuietHours: (q) => {
          set((s) => {
            const nextQ = { ...s.prefs.quietHours, ...q };
            if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "update_prefs", prefs: { quietHours: nextQ } }) });
            return { prefs: { ...s.prefs, quietHours: nextQ } };
          });
        },
        setFrequency: (frequency) => {
          set((s) => ({ prefs: { ...s.prefs, frequency } }));
          if (canCallApi()) void apiJson("/api/notifications", { method: "POST", body: JSON.stringify({ action: "update_prefs", prefs: { frequency } }) });
        },
        clearUser: (userId) => set((s) => ({ items: s.items.filter((i) => i.userId !== userId) })),
      }),
      persistOptions<NotificationState>("notifications"),
    ),
  ),
);

export const useUnreadCount = (userId: string | undefined) =>
  useNotifications((s) => (userId ? s.items.filter((i) => i.userId === userId && !i.readAt).length : 0));
