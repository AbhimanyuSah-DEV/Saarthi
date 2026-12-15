"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Route as RouteIcon } from "lucide-react";
import { Badge, Banner, Button, EmptyState, PageSkeleton, Tabs } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { registerPageHelp } from "@/lib/ai/page-help";
import { ROUTES } from "@/lib/routes";
import type { EligibilityResult, Scheme } from "@/lib/types";
import { getSchemeWithEligibility } from "@/services/schemes";
import { BookmarkButton } from "./BookmarkButton";
import { CompareToggle } from "./CompareToggle";
import { CompareTray } from "./CompareTray";
import { MatchBadge } from "./MatchBadge";
import { OverviewTab } from "./OverviewTab";
import { EligibilityTab } from "./EligibilityTab";
import { DocumentsTab } from "./DocumentsTab";
import { ApplyTab, applyHref } from "./ApplyTab";
import { UnverifiedFlag } from "./UnverifiedFlag";
import { SCHEME_DETAIL_PAGE_HELP } from "./pageHelp";
import { trackUnknowns } from "./track";
import { schemeImage } from "./helpers";
import { useMatches } from "./useMatches";

const TABS = ["overview", "eligibility", "documents", "apply"] as const;
type TabId = (typeof TABS)[number];

export function SchemeDetail() {
  return <Suspense fallback={<div className="mx-auto max-w-5xl p-6"><PageSkeleton /></div>}><Inner /></Suspense>;
}

function Inner() {
  const { t, tx, locale } = useT();
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const ctx = useMatches();
  const [state, setState] = useState<{ status: "loading" } | { status: "error" } | { status: "missing" } | { status: "ok"; scheme: Scheme; result: EligibilityResult }>({ status: "loading" });
  const initial = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as TabId) : "overview";
  const [tab, setTab] = useState<TabId>(initial);

  useEffect(() => { registerPageHelp({ routePrefix: "/schemes/", suggestions: SCHEME_DETAIL_PAGE_HELP }); }, []);

  const load = useCallback(() => {
    let cancelled = false;
    getSchemeWithEligibility(id, ctx.hasProfile ? ctx.answers : {})
      .then((r) => { if (!cancelled) setState(r ? { status: "ok", scheme: r.scheme, result: r.result } : { status: "missing" }); })
      .catch(() => { if (!cancelled) setState({ status: "error" }); });
    return () => { cancelled = true; };
  }, [id, ctx.hasProfile, ctx.answers]);
  useEffect(() => load(), [load]);

  const result = state.status === "ok" && ctx.hasProfile ? state.result : null;
  useEffect(() => { if (result) trackUnknowns(result, locale); }, [result, locale]);

  const onTab = (v: string) => {
    setTab(v as TabId);
    const next = new URLSearchParams(params.toString());
    next.set("tab", v);
    router.replace(`${ROUTES.scheme(id)}?${next.toString()}`, { scroll: false });
  };

  if (state.status === "loading") return <div className="mx-auto max-w-5xl px-4 py-8 md:px-8"><PageSkeleton /></div>;
  if (state.status === "error") {
    return <div className="mx-auto max-w-3xl px-4 py-10"><Banner tone="danger" title={t("state.error")} action={<Button size="sm" variant="secondary" onClick={() => { setState({ status: "loading" }); load(); }}>{t("act.retry")}</Button>} /></div>;
  }
  if (state.status === "missing") {
    return <div className="mx-auto max-w-3xl px-4 py-10"><EmptyState title={t("schemes.notFound")} body={t("schemes.notFoundBody")} action={<Button href={ROUTES.schemes}>{t("schemes.backToList")}</Button>} /></div>;
  }
  const { scheme } = state;
  const unknownCount = result?.unknownMandatory.length ?? 0;

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-5 md:px-8 md:pt-8">
      <Link href={ROUTES.schemes} className="inline-flex min-h-[var(--tap)] items-center gap-1.5 text-sm font-semibold text-brand-strong hover:underline">
        <ArrowLeft className="size-4" aria-hidden />{t("schemes.backToList")}
      </Link>
      <header className="mt-2 overflow-hidden rounded-panel border border-line bg-white shadow-card md:flex">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={schemeImage(scheme)} alt="" className="h-32 w-full object-cover md:h-auto md:w-56" />
        <div className="flex-1 space-y-3 p-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{t(`cat.${scheme.category}`)}</Badge>
            <Badge tone="neutral">{t(`jur.${scheme.jurisdiction}`)}</Badge>
            {result && <MatchBadge overall={result.overall} />}
          </div>
          <h1 className="text-2xl font-bold md:text-3xl">{tx(scheme.title)}</h1>
          <p className="text-muted">{tx(scheme.department)}</p>
          {!scheme.verified && <UnverifiedFlag />}
          <div className="flex flex-wrap items-stretch gap-2 pt-1">
            <Button href={applyHref(scheme.id)} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("schemes.startApplication")}</Button>
            <BookmarkButton schemeId={scheme.id} />
            <CompareToggle schemeId={scheme.id} />
            {ctx.hasProfile && <Button href={`${ROUTES.roadmap}?scheme=${scheme.id}`} variant="ghost" icon={<RouteIcon className="size-4" aria-hidden />}>{t("schemes.seeRoadmap")}</Button>}
          </div>
        </div>
      </header>

      <Tabs className="mt-6" label={t("schemes.tabsLabel")} value={tab} onChange={onTab} tabs={[
        { id: "overview", label: t("schemes.tabOverview") },
        { id: "eligibility", label: t("schemes.tabEligibility"), count: unknownCount || undefined },
        { id: "documents", label: t("schemes.tabDocuments") },
        { id: "apply", label: t("schemes.tabApply") },
      ]} />
      <section role="tabpanel" aria-label={t(`schemes.tab${tab[0].toUpperCase()}${tab.slice(1)}`)} className="mt-5">
        {tab === "overview" && <OverviewTab scheme={scheme} result={result} />}
        {tab === "eligibility" && <EligibilityTab scheme={scheme} result={result} ctx={ctx} />}
        {tab === "documents" && <DocumentsTab scheme={scheme} ctx={ctx} />}
        {tab === "apply" && <ApplyTab scheme={scheme} />}
      </section>
      <CompareTray />
    </div>
  );
}
