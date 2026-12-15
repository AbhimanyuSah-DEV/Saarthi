"use client";
import { useMemo, useState } from "react";
import { BellOff, CheckCheck, Settings2 } from "lucide-react";
import { Button, EmptyState, PageSkeleton, Select } from "@/components/ui";
import { toast } from "@/store/ui";
import { NotificationItem } from "@/components/notifications/NotificationItem";
import { PrefsPanel } from "@/components/notifications/PrefsPanel";
import { useHydrated } from "@/store/persist";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { AppNotification, NotificationKind } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { useNotifications } from "@/store/notifications";
import { useSession } from "@/store/session";

type Filter = "all" | "unread" | "type";
const KINDS: NotificationKind[] = ["new_match", "deadline", "document", "draft_reminder", "receipt", "status", "correction", "delay", "decision", "disbursement", "renewal", "family", "system"];
const dayKey = (iso: string) => iso.slice(0, 10);
const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default function NotificationsPage() {
  const { t, locale } = useT();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const items = useNotifications((s) => s.items);
  const [filter, setFilter] = useState<Filter>("all");
  const [kind, setKind] = useState<NotificationKind | "all">("all");
  const [showPrefs, setShowPrefs] = useState(false);

  const mine = useMemo(() => (user ? items.filter((i) => i.userId === user.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : []), [items, user]);
  const unreadCount = mine.filter((i) => !i.readAt).length;
  const shown = mine.filter((i) => (filter === "unread" ? !i.readAt : filter === "type" && kind !== "all" ? i.kind === kind : true));

  const groups = useMemo(() => {
    const out: { key: string; items: AppNotification[] }[] = [];
    for (const n of shown) {
      const k = localDay(new Date(n.createdAt));
      const g = out.find((x) => x.key === k);
      if (g) g.items.push(n); else out.push({ key: k, items: [n] });
    }
    return out;
  }, [shown]);

  const heading = (key: string) => {
    const now = new Date();
    const y = new Date(now.getTime() - 86_400_000);
    if (key === localDay(now)) return t("appflow.ntf.today");
    if (key === localDay(y)) return t("appflow.ntf.yesterday");
    return formatDate(`${dayKey(key)}T12:00:00`, locale, { day: "numeric", month: "long", year: "numeric" });
  };

  if (!hydrated || !user) return <PageSkeleton />;

  const tabs: { id: Filter; label: string }[] = [
    { id: "all", label: t("dashboard.ntf.filter.all") },
    { id: "unread", label: `${t("dashboard.ntf.filter.unread")}${unreadCount ? ` (${unreadCount})` : ""}` },
    { id: "type", label: t("dashboard.ntf.byKind") },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold text-forest md:text-3xl">{t("dashboard.ntf.title")}</h1>
          <p className="text-muted">{t("dashboard.ntf.subtitle")}</p>
          <p className="text-sm font-semibold" aria-live="polite">{unreadCount ? t("dashboard.ntf.unread", { n: unreadCount }) : t("dashboard.ntf.allRead")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" disabled={!unreadCount} onClick={() => { useNotifications.getState().markAllRead(user.id); toast({ tone: "success", text: t("appflow.ntf.markedAll") }); }} icon={<CheckCheck className="size-4" aria-hidden />}>{t("dashboard.ntf.markAll")}</Button>
          <Button variant="soft" aria-expanded={showPrefs} aria-controls="ntf-prefs" onClick={() => setShowPrefs((v) => !v)} icon={<Settings2 className="size-4" aria-hidden />}>{showPrefs ? t("appflow.ntf.prefsHide") : t("appflow.ntf.prefsOpen")}</Button>
        </div>
      </header>

      {showPrefs && <PrefsPanel />}

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("dashboard.ntf.filter")}>
        {tabs.map((x) => (
          <Button key={x.id} size="sm" variant={filter === x.id ? "primary" : "secondary"} aria-pressed={filter === x.id} onClick={() => setFilter(x.id)}>{x.label}</Button>
        ))}
        {filter === "type" && (
          <Select aria-label={t("dashboard.ntf.byKind")} value={kind} onChange={(e) => setKind(e.target.value as NotificationKind | "all")} className="w-auto min-w-48">
            <option value="all">{t("dashboard.ntf.kind.all")}</option>
            {KINDS.map((k) => <option key={k} value={k}>{t(`dashboard.ntf.kind.${k}`)}</option>)}
          </Select>
        )}
      </div>

      {mine.length === 0 ? (
        <EmptyState icon={<BellOff className="size-7" aria-hidden />} title={t("dashboard.ntf.empty.title")} body={t("dashboard.ntf.empty.body")} action={<Button href={ROUTES.schemes}>{t("dashboard.ntf.empty.cta")}</Button>} />
      ) : shown.length === 0 ? (
        <EmptyState title={t("dashboard.ntf.noMatch")} action={<Button variant="secondary" onClick={() => { setFilter("all"); setKind("all"); }}>{t("dashboard.ntf.clearFilter")}</Button>} />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.key} aria-labelledby={`grp-${g.key}`} className="space-y-3">
              <h2 id={`grp-${g.key}`} className="text-base font-bold text-forest">{heading(g.key)}</h2>
              <ul className="space-y-3">{g.items.map((n) => <NotificationItem key={n.id} n={n} />)}</ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
