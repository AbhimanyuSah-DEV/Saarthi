"use client";
import { useMemo } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, KeyRound, ListChecks, ShieldOff, UsersRound } from "lucide-react";
import { Badge, DemoTag, EmptyState } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { GrantStateBadge, ScopeList, useNow } from "@/components/access/shared";
import { useT } from "@/lib/i18n/useT";
import { formatRemaining, grantState, msRemaining } from "@/lib/access-core";
import { ROUTES } from "@/lib/routes";
import { formatDateTime } from "@/lib/utils";
import { HANDOFF_ITEMS, describeGrant } from "@/services/access";
import { useAccess, useCrossTabAccessSync } from "@/store/access";
import { useAnalytics } from "@/store/analytics";
import { useSession } from "@/store/session";
import type { AccessGrant } from "@/lib/types";

const SOON_MS = 30 * 60_000;
const session = (id: string) => `${ROUTES.operator}/session/${id}`;
/** Operators never see a name or purpose once consent has ended: only a short reference. */
const ref = (g: AccessGrant) => g.id.slice(-4).toUpperCase();

function Kpi({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="flex items-center gap-3 rounded-panel border border-peach-deep bg-peach p-4">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand-strong" aria-hidden>{icon}</span>
      <div><p className="text-2xl font-extrabold leading-tight">{value}</p><p className="text-sm font-medium">{label}</p></div>
    </div>
  );
}

export function OperatorDashboard() {
  const { t, locale } = useT();
  const user = useSession((s) => s.user);
  const grants = useAccess((s) => s.grants);
  const checklist = useAccess((s) => s.checklist);
  const audit = useAnalytics((s) => s.audit);
  const now = useNow(5000);
  useCrossTabAccessSync();

  const mine = useMemo(() => grants.filter((g) => g.granteeKind === "operator" && g.granteeId === user?.id), [grants, user?.id]);
  const active = mine.filter((g) => grantState(g, now) === "active");
  const ended = mine.filter((g) => grantState(g, now) !== "active");
  const recent = useMemo(() => audit.filter((e) => e.actorId === user?.id && e.action.startsWith("access.") && e.action !== "access.denied").slice(-6).reverse(), [audit, user?.id]);

  const tasks = active.flatMap((g) => {
    const name = (user && describeGrant(g.id, user)?.subjectName) || ref(g);
    const out: { key: string; text: string; id: string; urgent?: boolean }[] = [];
    const left = msRemaining(g, now);
    if (left < SOON_MS) out.push({ key: `${g.id}:soon`, id: g.id, urgent: true, text: t("operator.task.soon", { name, left: formatRemaining(left) }) });
    if (g.scopes.includes("upload_docs")) out.push({ key: `${g.id}:docs`, id: g.id, text: t("operator.task.docs", { name }) });
    if (g.scopes.includes("draft_application")) out.push({ key: `${g.id}:draft`, id: g.id, text: t("operator.task.draft", { name }) });
    const done = checklist[g.id]?.length ?? 0;
    if (done < HANDOFF_ITEMS.length) out.push({ key: `${g.id}:handoff`, id: g.id, text: t("operator.task.handoff", { name, done, total: HANDOFF_ITEMS.length }) });
    return out;
  });

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold md:text-3xl">{t("operator.dash.title")}<DemoTag>DEMO</DemoTag></h1>
          <p className="mt-1 max-w-3xl text-muted">{t("operator.dash.subtitle")}</p>
        </div>
        <Button href={`${ROUTES.operator}/start`} icon={<KeyRound className="size-5" aria-hidden />}>{t("operator.nav.start")}</Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <Kpi icon={<UsersRound className="size-6" />} label={t("operator.kpi.active")} value={active.length} />
        <Kpi icon={<ListChecks className="size-6" />} label={t("operator.kpi.tasks")} value={tasks.length} />
        <Kpi icon={<ShieldOff className="size-6" />} label={t("operator.kpi.ended")} value={ended.length} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="op-queue" className="space-y-3">
          <h2 id="op-queue" className="text-xl font-bold">{t("operator.queue.title")}</h2>
          {mine.length === 0 ? (
            <EmptyState icon={<KeyRound className="size-6" aria-hidden />} title={t("operator.queue.emptyTitle")} body={t("operator.queue.emptyBody")} action={<Button href={`${ROUTES.operator}/start`}>{t("operator.nav.start")}</Button>} />
          ) : mine.map((g) => {
            const live = grantState(g, now) === "active";
            const info = user ? describeGrant(g.id, user) : null;
            return (
              <Card key={g.id} className="space-y-2 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="text-lg font-bold">{live ? info?.subjectName || t("operator.queue.citizen", { ref: ref(g) }) : t("operator.queue.citizen", { ref: ref(g) })}</h3>
                  <GrantStateBadge grant={g} now={now} />
                </div>
                {live ? (
                  <>
                    <p className="break-words text-sm text-muted">{g.purpose}</p>
                    <ScopeList scopes={g.scopes} />
                    <p className="flex items-center gap-1.5 text-sm font-semibold"><Clock className="size-4" aria-hidden />{t("operator.queue.left", { left: formatRemaining(msRemaining(g, now)) })}</p>
                    <Button href={session(g.id)} size="sm">{t("operator.queue.open")}</Button>
                  </>
                ) : (
                  <p className="text-sm text-muted">{t("operator.queue.endedNote", { date: formatDateTime(g.revokedAt ?? g.expiresAt, locale) })}</p>
                )}
              </Card>
            );
          })}
        </section>

        <div className="space-y-6">
          <section aria-labelledby="op-tasks" className="space-y-3">
            <h2 id="op-tasks" className="text-xl font-bold">{t("operator.tasks.title")}</h2>
            {tasks.length === 0 ? <p className="rounded-panel border border-dashed border-line bg-white p-4 text-muted">{t("operator.tasks.empty")}</p> : (
              <ul className="space-y-2">
                {tasks.map((k) => (
                  <li key={k.key} className="flex items-start gap-3 rounded-xl border border-line bg-white p-3">
                    {k.urgent ? <Badge tone="warn">{t("operator.tasks.urgent")}</Badge> : <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden />}
                    <Link href={session(k.id)} className="min-h-6 text-sm font-medium underline-offset-2 hover:underline">{k.text}</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section aria-labelledby="op-recent" className="space-y-3">
            <h2 id="op-recent" className="text-xl font-bold">{t("operator.recent.title")}</h2>
            {recent.length === 0 ? <p className="text-muted">{t("operator.recent.empty")}</p> : (
              <ul className="space-y-1.5 text-sm">
                {recent.map((e) => <li key={e.id} className="flex justify-between gap-3 rounded-lg bg-white px-3 py-2"><span>{t(`access.act.${e.action.slice(7)}`)}</span><span className="shrink-0 text-muted">{formatDateTime(e.timestamp, locale)}</span></li>)}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
