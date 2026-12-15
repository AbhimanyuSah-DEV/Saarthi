"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, BarChart3, CheckCircle2, ClipboardList, Clock, FileEdit, FileWarning, Layers, ShieldCheck, Users } from "lucide-react";
import { Badge, PageSkeleton, Skeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Avatar } from "@/components/layout/Avatar";
import { DatasetToggle, KpiCard, Panel, SourceCaption, StatusBadge, type DatasetMode } from "./parts";
import { StatusDonut } from "./charts";
import { useQueue } from "./useQueue";
import { useReport } from "./useReport";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { useSchemeAdmin, recordOrSeed } from "@/store/scheme-admin";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { SCHEMES } from "@/data/schemes.seed";
import { demoKpis, donutBuckets, DONUT_KEYS, observedKpis } from "@/services/admin-stats";
import { ageInDays, STALE_AFTER_DAYS } from "@/lib/scheme-workflow";
import { formatDate, formatNumber } from "@/lib/utils";

const DONUT_COLORS: Record<string, string> = { approved: "#165B38", verification: "#1F4E8C", correction: "#C94A08", incomplete: "#8A948E", rejected: "#A82D24" };

export function DashboardView() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const [dataset, setDataset] = useState<DatasetMode>("demo");
  const queue = useQueue();
  const apps = useApplications((s) => s.apps);
  const subjects = useProfile((s) => s.subjects);
  const records = useSchemeAdmin((s) => s.records);
  const { report, loading } = useReport({ dataset: "demo" });

  const rows = useMemo(() => queue.filter((q) => (dataset === "demo" ? q.origin === "demo" : q.origin === "sandbox")), [queue, dataset]);
  const kpis = useMemo(() => {
    if (dataset === "observed") return observedKpis(subjects, apps);
    if (!report) return null;
    return demoKpis(report, rows.filter((r) => r.status === "correction_requested").length);
  }, [dataset, subjects, apps, report, rows]);
  const buckets = useMemo(() => donutBuckets(rows), [rows]);

  const freshness = useMemo(() => SCHEMES.map((s) => {
    const rec = recordOrSeed(s, records[s.id]);
    return { id: s.id, title: tx(rec.title), checkedAt: rec.checkedAt, age: ageInDays(rec.checkedAt), publication: rec.publication, version: rec.version };
  }), [records, tx]);
  const unverified = freshness.filter((f) => f.publication === "unverified").length;
  const stale = freshness.filter((f) => f.age > STALE_AFTER_DAYS).length;
  const escalated = rows.filter((r) => r.escalated).length;
  const corrections = rows.filter((r) => r.status === "correction_requested").length;
  const incompleteDocs = rows.filter((r) => r.docs.some((d) => d.state === "missing" || d.state === "mismatch")).length;

  if (!hydrated) return <PageSkeleton />;
  const n = (v: number | undefined | null) => (v === null || v === undefined ? "-" : formatNumber(v, locale));
  const actions = [
    { href: "/admin/verification", icon: <ShieldCheck className="size-5" />, label: t("admin.action.verifySources"), count: unverified, tone: "warn" as const, body: t("admin.action.verifySourcesBody", { n: unverified }) },
    { href: "/admin/applications?tab=escalated", icon: <AlertTriangle className="size-5" />, label: t("admin.action.escalated"), count: escalated, tone: "danger" as const, body: t("admin.action.escalatedBody", { n: escalated }) },
    { href: "/admin/applications?tab=incomplete", icon: <FileWarning className="size-5" />, label: t("admin.action.corrections"), count: corrections, tone: "warn" as const, body: t("admin.action.correctionsBody", { n: corrections }) },
    { href: "/admin/applications", icon: <FileEdit className="size-5" />, label: t("admin.action.docIssues"), count: incompleteDocs, tone: "info" as const, body: t("admin.action.docIssuesBody", { n: incompleteDocs }) },
    { href: "/admin/schemes", icon: <Clock className="size-5" />, label: t("admin.action.stale"), count: stale, tone: "neutral" as const, body: t("admin.action.staleBody", { n: stale, days: STALE_AFTER_DAYS }) },
  ];

  return (
    <div className="space-y-6">
      {/* welcome banner */}
      <section className="relative overflow-hidden rounded-panel bg-peach" aria-labelledby="welcome-h">
        <div className="relative z-10 max-w-xl p-6 md:p-8">
          <h1 id="welcome-h" className="text-2xl font-bold md:text-4xl">{t("admin.welcome", { name: user?.name.split(" ")[0] ?? "" })}</h1>
          <p className="mt-2 text-ink">{t("admin.welcomeBody")}</p>
          <p className="mt-3 inline-flex items-center rounded-full bg-white/80 px-3 py-1 text-sm font-semibold text-forest">{t("admin.workspace")} · {formatDate(new Date(), locale)}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/banner-officer.jpg" alt="" className="absolute inset-y-0 right-0 hidden h-full w-3/5 object-cover object-top [mask-image:linear-gradient(to_right,transparent,black_35%)] md:block" />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <DatasetToggle value={dataset} onChange={setDataset} />
      </div>

      {/* KPIs */}
      <section aria-label={t("admin.kpi.title")} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {kpis ? (
          <>
            <KpiCard icon={<Users className="size-6" />} label={t("admin.kpi.registered")} value={n(kpis.registered)} />
            <KpiCard icon={<FileEdit className="size-6" />} label={t("admin.kpi.drafts")} value={n(kpis.drafts)} />
            <KpiCard icon={<CheckCircle2 className="size-6" />} label={t("admin.kpi.confirmed")} value={n(kpis.confirmed)} tone="pale" />
            <KpiCard icon={<BarChart3 className="size-6" />} label={t("admin.kpi.completion")} value={kpis.completionPct === null ? "-" : `${kpis.completionPct}%`} hint={t("admin.kpi.completionHint", { done: kpis.completed, started: kpis.started })} tone="pale" />
            <KpiCard icon={<FileWarning className="size-6" />} label={t("admin.kpi.corrections")} value={n(kpis.openCorrections)} />
          </>
        ) : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />)}
      </section>
      <p className="-mt-3 text-xs text-muted">{t(dataset === "demo" ? "admin.kpi.noteDemo" : "admin.kpi.noteObserved")}</p>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* queue preview */}
        <Panel title={t("admin.queue.title")} className="xl:col-span-2" action={<Button href="/admin/applications" variant="secondary" size="sm">{t("act.viewAll")}</Button>}>
          {rows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-6 text-center">
              <p className="font-semibold">{t("admin.queue.emptyObserved")}</p>
              <p className="mt-1 text-sm text-muted">{t("admin.queue.emptyObservedBody")}</p>
              <Button className="mt-3" variant="soft" onClick={() => setDataset("demo")}>{t("admin.dataset.demo")}</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] text-left text-sm">
                <caption className="sr-only">{t("admin.queue.title")}</caption>
                <thead><tr className="border-b border-line text-xs text-muted"><th className="py-2 pr-3 font-semibold">{t("admin.col.id")}</th><th className="py-2 pr-3 font-semibold">{t("admin.col.citizen")}</th><th className="py-2 pr-3 font-semibold">{t("admin.col.scheme")}</th><th className="py-2 font-semibold">{t("admin.col.status")}</th></tr></thead>
                <tbody>
                  {rows.slice(0, 5).map((r) => {
                    const scheme = SCHEMES.find((s) => s.id === r.schemeId);
                    return (
                      <tr key={r.id} className="border-b border-line/60">
                        <td className="py-2.5 pr-3 font-mono text-xs"><Link href={`/admin/applications?open=${encodeURIComponent(r.id)}`} className="font-semibold text-brand-strong underline-offset-2 hover:underline">{r.id}</Link></td>
                        <td className="py-2.5 pr-3"><span className="flex items-center gap-2"><Avatar name={r.citizen} size={28} /><span>{r.citizen}</span></span></td>
                        <td className="py-2.5 pr-3">{scheme ? tx(scheme.title) : r.schemeId}</td>
                        <td className="py-2.5"><StatusBadge status={r.status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted">{t(dataset === "demo" ? "admin.queue.demoNote" : "admin.queue.observedNote")}</p>
        </Panel>

        {/* donut */}
        <Panel title={t("admin.donut.title")}>
          <StatusDonut
            ariaLabel={t("admin.donut.aria")}
            centreLabel={t("admin.donut.centre")}
            data={DONUT_KEYS.map((k) => ({ key: k, label: t(`admin.donut.${k}`), value: buckets[k], color: DONUT_COLORS[k] }))}
          />
          <SourceCaption source={dataset} count={String(rows.length)} from={null} to={null} className="mt-3" />
        </Panel>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        {/* source freshness */}
        <Panel title={t("admin.fresh.title")} className="xl:col-span-2" action={<Badge tone="warn">{t("admin.fresh.unverifiedCount", { n: unverified })}</Badge>}>
          <p className="mb-3 text-sm text-muted">{t("admin.fresh.body")}</p>
          <div className="max-h-80 overflow-auto rounded-xl border border-line">
            <table className="w-full min-w-[32rem] text-left text-sm">
              <caption className="sr-only">{t("admin.fresh.title")}</caption>
              <thead className="sticky top-0 bg-white"><tr className="border-b border-line text-xs text-muted"><th className="px-3 py-2 font-semibold">{t("admin.col.scheme")}</th><th className="px-3 py-2 font-semibold">{t("admin.fresh.checked")}</th><th className="px-3 py-2 font-semibold">{t("admin.col.status")}</th></tr></thead>
              <tbody>
                {freshness.map((f) => (
                  <tr key={f.id} className="border-b border-line/60">
                    <td className="px-3 py-2"><Link href={`/admin/schemes/${f.id}`} className="font-medium hover:underline">{f.title}</Link></td>
                    <td className="px-3 py-2 tabular-nums">{formatDate(f.checkedAt, locale)} <span className="text-xs text-muted">({t("admin.fresh.age", { n: f.age })})</span></td>
                    <td className="px-3 py-2"><PublicationBadge state={f.publication} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-muted">{t("admin.fresh.note")}</p>
        </Panel>

        {/* action queue + quick actions */}
        <div className="space-y-6">
          <Panel title={t("admin.action.title")}>
            <ul className="space-y-2">
              {actions.map((a) => (
                <li key={a.href + a.label}>
                  <Link href={a.href} className="flex min-h-12 items-center gap-3 rounded-xl border border-line p-2.5 hover:bg-peach/50">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-peach text-brand-strong" aria-hidden>{a.icon}</span>
                    <span className="min-w-0 flex-1 text-sm"><span className="block font-semibold">{a.label}</span><span className="block text-xs text-muted">{a.body}</span></span>
                    <Badge tone={a.count > 0 ? a.tone : "success"}>{a.count > 0 ? a.count : t("admin.action.clear")}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          </Panel>
          <Panel title={t("admin.quick.title")}>
            <div className="grid grid-cols-2 gap-2">
              {[
                { href: "/admin/applications", icon: <ClipboardList className="size-6" />, label: t("admin.quick.queue") },
                { href: "/admin/verification", icon: <ShieldCheck className="size-6" />, label: t("admin.quick.verify") },
                { href: "/admin/schemes", icon: <Layers className="size-6" />, label: t("admin.quick.schemes") },
                { href: "/admin/analytics", icon: <BarChart3 className="size-6" />, label: t("admin.quick.analytics") },
              ].map((q) => (
                <Link key={q.href} href={q.href} className="flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl bg-peach p-3 text-center text-sm font-semibold text-brand-strong hover:bg-peach-deep">
                  <span aria-hidden>{q.icon}</span>{q.label}
                </Link>
              ))}
            </div>
          </Panel>
        </div>
      </div>
      {loading && dataset === "demo" && <span className="sr-only" role="status">{t("state.loading")}</span>}
    </div>
  );
}

export function PublicationBadge({ state }: { state: "unverified" | "published" | "expired" | "retired" }) {
  const { t } = useT();
  const tone = state === "published" ? "success" : state === "unverified" ? "warn" : state === "expired" ? "danger" : "neutral";
  return <Badge tone={tone}>{t(`admin.pub.${state}`)}</Badge>;
}
