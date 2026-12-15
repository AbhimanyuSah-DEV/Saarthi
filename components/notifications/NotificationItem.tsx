"use client";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Mail, MessageCircle, MessageSquare, Smartphone, Trash2, Undo2, Bell } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Button, DemoTag } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import type { AppNotification, Channel } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";
import { useNotifications } from "@/store/notifications";

const CH_ICON: Partial<Record<Channel, ReactNode>> = {
  inapp: <Bell className="size-3.5" aria-hidden />,
  sms: <MessageSquare className="size-3.5" aria-hidden />,
  whatsapp: <MessageCircle className="size-3.5" aria-hidden />,
  email: <Mail className="size-3.5" aria-hidden />,
  push: <Smartphone className="size-3.5" aria-hidden />,
};

export function NotificationItem({ n }: { n: AppNotification }) {
  const { t, tx, locale } = useT();
  const router = useRouter();
  const { markRead, markUnread, remove } = useNotifications.getState();
  const unread = !n.readAt;
  const channels = (Object.entries(n.delivery) as [Channel, string][]).filter(([c]) => c !== "inapp");

  const open = () => {
    markRead(n.id);
    if (n.href) router.push(n.href);
  };

  return (
    <li className={cn("rounded-panel border p-4 md:p-5", unread ? "border-brand/40 bg-peach" : "border-line bg-white")}>
      <article aria-labelledby={`${n.id}-t`} className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">{t(`dashboard.ntf.kind.${n.kind}`)}</Badge>
          {unread
            ? <Badge tone="info" icon={<span className="size-2 rounded-full bg-info" aria-hidden />}>{t("appflow.ntf.unreadBadge")}</Badge>
            : <span className="sr-only">{t("dashboard.ntf.statusRead")}</span>}
          {n.isDemo && <DemoTag />}
          <time dateTime={n.createdAt} className="ml-auto text-sm text-muted">{formatDateTime(n.createdAt, locale)}</time>
        </div>
        <div className="space-y-1">
          <h3 id={`${n.id}-t`} className={cn("text-lg text-forest", unread ? "font-bold" : "font-semibold")}>{tx(n.title)}</h3>
          <p className="text-base text-ink">{tx(n.body)}</p>
        </div>
        {channels.length > 0 && (
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="font-semibold">{t("dashboard.ntf.delivery")}:</span>
            {channels.map(([c, st]) => (
              <span key={c} className="inline-flex items-center gap-1 rounded-full bg-[#F1EFEA] px-2 py-0.5 text-ink">
                {CH_ICON[c]}{t(`dashboard.ntf.ch.${c}`)}: {t(`dashboard.ntf.st.${st}`)}
              </span>
            ))}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {n.href && <Button size="sm" onClick={open} iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("dashboard.ntf.open")}</Button>}
          {unread
            ? <Button size="sm" variant="secondary" onClick={() => markRead(n.id)} icon={<Check className="size-4" aria-hidden />}>{t("dashboard.ntf.markRead")}</Button>
            : <Button size="sm" variant="ghost" onClick={() => markUnread(n.id)} icon={<Undo2 className="size-4" aria-hidden />}>{t("dashboard.ntf.markUnread")}</Button>}
          <Button size="sm" variant="ghost" aria-label={`${t("dashboard.ntf.delete")}: ${tx(n.title)}`} onClick={() => { remove(n.id); toast({ tone: "info", text: t("dashboard.ntf.deleted") }); }} icon={<Trash2 className="size-4" aria-hidden />}>{t("dashboard.ntf.delete")}</Button>
        </div>
      </article>
    </li>
  );
}
