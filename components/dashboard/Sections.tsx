"use client";
import Link from "next/link";
import { ArrowRight, Bell, CircleAlert, CircleCheck, CircleDashed, Clock, FileSearch, TriangleAlert } from "lucide-react";
import type { Application, ApplicationStatus, Scheme } from "@/lib/types";
import type { DashboardSummary } from "@/services/dashboard";
import { getScheme } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import { formatDateTime, formatDate } from "@/lib/utils";
import { useNotifications } from "@/store/notifications";
import { ROUTES } from "@/lib/routes";
import { Badge, Button, Card, DemoTag, EmptyState } from "@/components/ui";

export function RecommendedSchemes({ s }: { s: DashboardSummary }) {
  const { t } = useT();
  return (
    <Card className="h-full">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t("dashboard.reco.title")}</h2>
        <Link href={ROUTES.mySchemes} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-strong hover:bg-peach">{t("act.viewAll")}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      {s.recommended.length === 0 ? (
        <EmptyState icon={<FileSearch className="size-7" aria-hidden />} title={t("dashboard.reco.empty")} action={<Button href={ROUTES.onboarding}>{t("dashboard.reco.emptyCta")}</Button>} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-3">
          {s.recommended.map((sc) => <SchemeCard key={sc.id} scheme={sc} needsInfo={s.results[sc.id]?.overall === "NEEDS_INFO"} />)}
        </ul>
      )}
      <p className="mt-4 text-xs text-muted">{t("disclaimer.eligibility")}</p>
    </Card>
  );
}

function SchemeCard({ scheme, needsInfo }: { scheme: Scheme; needsInfo: boolean }) {
  const { t, tx } = useT();
  return (
    <li className="flex flex-col gap-3 rounded-card border border-line bg-white p-4 shadow-card">
      <div className="flex items-start gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={scheme.image} alt="" loading="lazy" decoding="async" width={64} height={64} className="size-16 shrink-0 rounded-xl object-cover" />
        <Badge tone="brand">{t(`cat.${scheme.category}`)}</Badge>
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <h3 className="break-words font-bold leading-snug"><Link href={ROUTES.scheme(scheme.id)} className="hover:underline">{tx(scheme.title)}</Link></h3>
        <p className="line-clamp-2 text-sm text-muted">{tx(scheme.summary)}</p>
        <Badge tone={needsInfo ? "info" : "success"}>{needsInfo ? t("match.needsInfo") : t("match.appears")}</Badge>
      </div>
      <Button href={`${ROUTES.apply}?scheme=${scheme.id}`} variant="soft" full iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("dashboard.reco.start")}</Button>
    </li>
  );
}

const DONE: ApplicationStatus[] = ["submitted", "approved", "benefit_received", "closed"];
function StatusIcon({ status }: { status: ApplicationStatus }) {
  if (status === "correction_requested") return <TriangleAlert className="size-5 text-warn" aria-hidden />;
  if (status === "rejected") return <CircleAlert className="size-5 text-danger" aria-hidden />;
  if (DONE.includes(status)) return <CircleCheck className="size-5 text-forest" aria-hidden />;
  if (status === "draft" || status === "ready_for_review" || status === "consent_recorded" || status === "withdrawn") return <CircleDashed className="size-5 text-muted" aria-hidden />;
  return <Clock className="size-5 text-brand-strong" aria-hidden />;
}

export function ApplicationTracking({ apps }: { apps: Application[] }) {
  const { t, tx, locale } = useT();
  return (
    <Card className="h-full">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-xl font-bold">{t("dashboard.track.title")}</h2>
        <Link href={ROUTES.applications} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-strong hover:bg-peach">{t("act.viewAll")}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      {apps.length === 0 ? (
        <EmptyState title={t("dashboard.track.empty")} action={<Button href={ROUTES.mySchemes}>{t("dashboard.track.emptyCta")}</Button>} />
      ) : (
        <ul className="space-y-3">
          {apps.slice(0, 3).map((a) => {
            const sc = getScheme(a.schemeId);
            return (
              <li key={a.id}>
                <Link href={ROUTES.application(a.id)} className="flex items-center gap-3 rounded-card border border-line bg-white p-3 shadow-card hover:border-brand">
                  <StatusIcon status={a.status} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{sc ? tx(sc.title) : a.schemeId}</span>
                    <span className="block text-sm font-medium text-brand-strong">{t(`status.${a.status}`)}</span>
                  </span>
                  <span className="flex shrink-0 flex-col items-end gap-1 text-xs text-muted">{a.isDemo && <DemoTag />}{t("dashboard.track.updated", { date: formatDate(a.updatedAt, locale) })}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/** Latest in-app notifications (preview). Unread state is text + dot, not colour alone. */
export function NotificationsPreview({ userId }: { userId: string }) {
  const { t, tx, locale } = useT();
  const items = useNotifications((s) => s.items);
  const mine = items.filter((i) => i.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = mine.filter((i) => !i.readAt).length;
  return (
    <Card className="h-full">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-xl font-bold"><Bell className="size-5 text-brand-strong" aria-hidden />{t("dashboard.ntf.title")}{unread > 0 && <Badge tone="brand">{t("dashboard.ntf.unread", { n: unread })}</Badge>}</h2>
        <Link href={ROUTES.notifications} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-brand-strong hover:bg-peach">{t("act.viewAll")}<ArrowRight className="size-4" aria-hidden /></Link>
      </div>
      {mine.length === 0 ? (
        <EmptyState title={t("dashboard.ntf.empty.title")} body={t("dashboard.ntf.empty.body")} action={<Button href={ROUTES.mySchemes}>{t("dashboard.ntf.empty.cta")}</Button>} />
      ) : (
        <ul className="space-y-3">
          {mine.slice(0, 3).map((n) => (
            <li key={n.id}>
              <Link href={n.href ?? ROUTES.notifications} className="block rounded-card border border-line bg-white p-3 shadow-card hover:border-brand">
                <span className="flex items-center justify-between gap-2 text-xs text-muted">
                  <span className="font-semibold">{n.readAt ? t("dashboard.ntf.statusRead") : `● ${t("dashboard.ntf.statusUnread")}`}</span>
                  <span>{formatDateTime(n.createdAt, locale)}</span>
                </span>
                <span className="mt-1 block font-semibold">{tx(n.title)}</span>
                <span className="line-clamp-2 block text-sm text-muted">{tx(n.body)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
