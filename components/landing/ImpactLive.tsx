"use client";
import { useMemo, useState, useSyncExternalStore } from "react";
import { Star } from "lucide-react";
import { Badge, Banner, Card, DemoTag, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { cn, formatNumber } from "@/lib/utils";
import { useAnalytics } from "@/store/analytics";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import {
  addEaseRating, computeImpact, getRatingsSnapshot, onboardingMinutes, pct, subscribeRatings, summariseRatings, type EaseRating, type ImpactColumn,
} from "@/services/impact";

type T = (key: string, vars?: Record<string, string | number>) => string;
interface Row { key: string; label: string; value: (c: ImpactColumn) => { main: string; sub?: string } }

function buildRows(t: T, locale: "en" | "hi" | "mr"): Row[] {
  const n = (v: number) => formatNumber(v, locale);
  const rate = (a: number, b: number) => {
    const p = pct(a, b);
    return p === null ? { main: t("landing.impact.live.noData") } : { main: `${n(p)}%`, sub: t("landing.impact.live.of", { a: n(a), b: n(b) }) };
  };
  return [
    { key: "started", label: t("landing.impact.live.started"), value: (c) => ({ main: n(c.started) }) },
    { key: "completed", label: t("landing.impact.live.completed"), value: (c) => ({ main: n(c.completed) }) },
    { key: "rate", label: t("landing.impact.live.rate"), value: (c) => rate(c.completed, c.started) },
    { key: "errors", label: t("landing.impact.live.errors"), value: (c) => ({ main: n(c.errorsFlagged) }) },
    { key: "corrReq", label: t("landing.impact.live.corrReq"), value: (c) => ({ main: n(c.correctionsRequested) }) },
    { key: "corrRes", label: t("landing.impact.live.corrRes"), value: (c) => ({ main: n(c.correctionsResolved) }) },
    { key: "corrRate", label: t("landing.impact.live.corrRate"), value: (c) => rate(c.correctionsResolved, c.correctionsRequested) },
  ];
}

function Value({ v, className }: { v: { main: string; sub?: string }; className?: string }) {
  return <span className={cn("block", className)}><span className="block text-lg font-bold tabular-nums text-ink">{v.main}</span>{v.sub && <span className="block text-xs text-muted">{v.sub}</span>}</span>;
}

/** Live counters from the local stores. Demo (synthetic accounts) and observed (accounts made on this device) are always separate. */
export function ImpactLive() {
  const { t, locale } = useT();
  const hydrated = useHydrated();
  const apps = useApplications((s) => s.apps);
  const barriers = useAnalytics((s) => s.barriers);
  const user = useSession((s) => s.user);
  const subjects = useProfile((s) => s.subjects);
  const summary = useMemo(() => computeImpact(apps, barriers), [apps, barriers]);
  const rows = useMemo(() => buildRows(t, locale), [t, locale]);
  const minutes = onboardingMinutes(user, user ? subjects[user.id] : null);

  if (!hydrated) return <div role="status"><span className="sr-only">{t("state.loading")}</span><Skeleton className="h-72 w-full" /></div>;

  const small = summary.demo.started < 10 && summary.observed.started < 10;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold md:text-3xl">{t("landing.impact.live.title")}</h2>
        <p className="mt-2 max-w-3xl text-muted">{t("landing.impact.live.sub")}</p>
      </div>

      <div className="hidden overflow-hidden rounded-panel border border-line bg-white shadow-card md:block">
        <table className="w-full text-left">
          <thead className="bg-peach/60 text-sm">
            <tr>
              <th scope="col" className="px-5 py-3 font-semibold">{t("landing.impact.live.metric")}</th>
              <th scope="col" className="px-5 py-3 font-semibold"><span className="mr-2">{t("landing.impact.live.demo")}</span><DemoTag /></th>
              <th scope="col" className="px-5 py-3 font-semibold">{t("landing.impact.live.obs")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.key}>
                <th scope="row" className="px-5 py-3 font-medium">{r.label}</th>
                <td className="px-5 py-3"><Value v={r.value(summary.demo)} /></td>
                <td className="px-5 py-3"><Value v={r.value(summary.observed)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="space-y-3 md:hidden">
        {rows.map((r) => (
          <li key={r.key} className="rounded-card border border-line bg-white p-4 shadow-card">
            <p className="mb-3 font-semibold">{r.label}</p>
            <div className="grid grid-cols-2 gap-3">
              <div><p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted">{t("landing.impact.live.demo")} <DemoTag /></p><Value v={r.value(summary.demo)} /></div>
              <div><p className="mb-1 text-xs font-semibold text-muted">{t("landing.impact.live.obs")}</p><Value v={r.value(summary.observed)} /></div>
            </div>
          </li>
        ))}
      </ul>
      {small && <p className="text-sm text-muted">{t("landing.impact.live.small")}</p>}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="text-lg font-bold">{t("landing.impact.onb.title")}</h3>
          <p className="mt-2 text-muted">{minutes === null ? t("landing.impact.onb.none") : t("landing.impact.onb.value", { m: formatNumber(minutes, locale) })}</p>
        </Card>
        <EaseCard />
      </div>

      <Banner tone="info" title={t("landing.impact.caveat.title")}>{t("landing.impact.caveat.body")}</Banner>
    </div>
  );
}

function EaseCard() {
  const { t, locale } = useT();
  const snap = useSyncExternalStore(subscribeRatings, getRatingsSnapshot, () => "[]");
  const list = useMemo<EaseRating[]>(() => { try { return JSON.parse(snap) as EaseRating[]; } catch { return []; } }, [snap]);
  const { n, avg } = summariseRatings(list);
  const [thanks, setThanks] = useState(false);
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2"><h3 className="text-lg font-bold">{t("landing.impact.ease.title")}</h3><Badge tone="neutral">{t("landing.impact.live.obs")}</Badge></div>
      <p id="ease-q" className="mt-2 text-muted">{t("landing.impact.ease.ask")}</p>
      <div role="group" aria-labelledby="ease-q" className="mt-3 flex gap-2">
        {[1, 2, 3, 4, 5].map((r) => (
          <button key={r} type="button" aria-label={t("landing.impact.ease.rate", { n: r })} onClick={() => { addEaseRating(r); setThanks(true); }}
            className="grid size-12 place-items-center rounded-xl border-2 border-line bg-white text-lg font-bold hover:border-brand hover:bg-peach">
            <span className="flex items-center gap-0.5">{r}<Star className="size-3.5 text-brand-strong" aria-hidden /></span>
          </button>
        ))}
      </div>
      <p role="status" className="mt-3 text-sm font-medium text-forest">{thanks ? t("landing.impact.ease.thanks") : ""}</p>
      <p className="mt-1 text-sm text-muted">{avg === null ? t("landing.impact.ease.none") : t("landing.impact.ease.avg", { avg: formatNumber(avg, locale), n: formatNumber(n, locale) })}</p>
    </Card>
  );
}
