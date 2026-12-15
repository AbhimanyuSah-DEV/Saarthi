"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ExternalLink, Scale, X } from "lucide-react";
import { Banner, Button, EmptyState, PageSkeleton, SectionTitle } from "@/components/ui";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { registerPageHelp } from "@/lib/ai/page-help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { OverallResult, Scheme } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { useBookmarks } from "@/store/bookmarks";
import { getSchemesByIds } from "@/services/schemes";
import { MatchBadge } from "./MatchBadge";
import { UnverifiedFlag } from "./UnverifiedFlag";
import { benefitAmountText } from "./OverviewTab";
import { COMPARE_PAGE_HELP } from "./pageHelp";
import { seedText } from "./seedText";
import { useMatches } from "./useMatches";

export function CompareView() {
  return <Suspense fallback={<div className="mx-auto max-w-6xl p-6"><PageSkeleton /></div>}><Inner /></Suspense>;
}

interface Row { id: string; label: string; cells: (s: Scheme) => React.ReactNode }

function Inner() {
  const { t, tx, locale } = useT();
  const params = useSearchParams();
  const ctx = useMatches();
  const stored = useBookmarks((s) => s.compare);
  const toggle = useBookmarks((s) => s.toggleCompare);
  const [schemes, setSchemes] = useState<Scheme[] | null>(null);
  const [error, setError] = useState(false);

  const urlIds = params.get("ids") ?? "";
  // a shared link seeds the selection once; afterwards the store is the source of truth
  useEffect(() => { const f = urlIds.split(",").filter(Boolean); if (f.length) useBookmarks.getState().setCompare(f); }, [urlIds]);
  const ids = stored;
  useEffect(() => { registerPageHelp({ routePrefix: ROUTES.compare, suggestions: COMPARE_PAGE_HELP }); }, []);
  useEffect(() => {
    let off = false;
    getSchemesByIds(ids).then((r) => { if (!off) { setSchemes(r); setError(false); } }).catch(() => { if (!off) setError(true); });
    return () => { off = true; };
  }, [ids]);

  const rows: Row[] = useMemo(() => {
    const r: Row[] = [];
    if (ctx.results) r.push({ id: "match", label: t("schemes.cmpMatch"), cells: (s) => <MatchBadge overall={ctx.results![s.id].overall as OverallResult} /> });
    r.push(
      { id: "benefit", label: t("schemes.cmpBenefit"), cells: (s) => (
        <div className="space-y-1">
          <p className="font-semibold">{t(`schemes.btype.${s.benefit.type}`)}</p>
          <p>{tx(s.benefit.description)}</p>
          <p className="text-sm text-muted">{benefitAmountText(s, t, locale) ?? t("schemes.amountNotFixed")}{!s.benefit.certain && s.benefit.amount != null ? ` · ${t("schemes.amountUnconfirmed")}` : ""}</p>
        </div>) },
      { id: "criteria", label: t("schemes.cmpCriteria"), cells: (s) => <ConditionList scheme={s} /> },
      { id: "docs", label: t("schemes.cmpDocs"), cells: (s) => (
        <ul className="list-disc space-y-0.5 pl-5">{s.documents.map((d) => <li key={d.id}>{tx(DOC_CATALOG[d.docType].label)} <span className="text-sm text-muted">({t(`state.${d.necessity}`)})</span></li>)}</ul>) },
      { id: "process", label: t("schemes.cmpProcess"), cells: (s) => (
        <div className="space-y-1.5">
          <p>{t(`mode.${s.capability}`)}</p>
          <p className="text-sm text-muted">{t("schemes.deadline")}: {s.deadline === "rolling" ? t("schemes.rolling") : formatDate(s.deadline, locale)}</p>
          <p className="text-sm text-muted">{t("schemes.processing")}: {s.processingDays !== null ? t("unit.days", { n: s.processingDays }) : t("schemes.processingNotPublished")}</p>
          <ol className="list-decimal space-y-0.5 pl-5 text-sm">{s.howToApply.map((h, i) => <li key={i}>{seedText(h, locale)}</li>)}</ol>
        </div>) },
      { id: "source", label: t("schemes.cmpSource"), cells: (s) => (
        <div className="space-y-1 text-sm">
          <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-info underline">{t("schemes.source")}<ExternalLink className="size-3" aria-hidden /><span className="sr-only">{t("schemes.opensNewTab")}</span></a>
          <p className="text-muted">{t("schemes.checkedOn", { date: formatDate(s.checkedAt, locale) })}</p>
          <p className="text-muted">{s.sourceDate ? t("schemes.sourceDated", { date: formatDate(s.sourceDate, locale) }) : t("schemes.sourceDateUnknown")}</p>
          {!s.verified && <UnverifiedFlag />}
        </div>) },
    );
    return r;
  }, [ctx.results, t, tx, locale]);

  if (!schemes && !error) return <div className="mx-auto max-w-6xl p-4 md:p-8"><PageSkeleton /></div>;
  if (error) return <div className="mx-auto max-w-3xl p-4 md:p-8"><Banner tone="danger" title={t("state.error")} /></div>;
  const list = schemes ?? [];
  if (list.length < 2) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-8">
        <SectionTitle as="h1">{t("schemes.compareTitle")}</SectionTitle>
        <EmptyState icon={<Scale className="size-6" aria-hidden />} title={t("schemes.compareEmptyTitle")} body={t("schemes.compareEmptyBody", { n: list.length })}
          action={<Button href={ROUTES.schemes}>{t("schemes.browseAll")}</Button>} />
      </div>
    );
  }
  const remove = (id: string) => toggle(id);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-8">
      <SectionTitle as="h1">{t("schemes.compareTitle")}</SectionTitle>
      <p className="-mt-2 text-muted">{t("schemes.compareIntro")}</p>

      {/* tablet / desktop: side-by-side table */}
      <div className="hidden overflow-x-auto rounded-panel border border-line bg-white shadow-card md:block">
        <table className="w-full min-w-[40rem] table-fixed border-collapse text-left align-top">
          <caption className="sr-only">{t("schemes.compareTitle")}</caption>
          <thead>
            <tr className="border-b border-line bg-peach/60">
              <th scope="col" className="w-36 p-4 text-sm font-semibold text-muted">{t("schemes.cmpField")}</th>
              {list.map((s) => (
                <th key={s.id} scope="col" className="p-4 align-top">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={ROUTES.scheme(s.id)} className="text-base font-bold text-forest hover:underline">{tx(s.title)}</Link>
                    <button type="button" onClick={() => remove(s.id)} aria-label={t("schemes.removeFromCompare", { name: tx(s.title) })} className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-peach"><X className="size-4" aria-hidden /></button>
                  </div>
                  <p className="mt-0.5 text-sm font-normal text-muted">{t(`cat.${s.category}`)} · {t(`jur.${s.jurisdiction}`)}</p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-b border-line last:border-0">
                <th scope="row" className="p-4 text-sm font-semibold text-muted">{r.label}</th>
                {list.map((s) => <td key={s.id} className="p-4 align-top text-sm">{r.cells(s)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* mobile: stacked cards */}
      <div className="space-y-4 md:hidden">
        {list.map((s) => (
          <article key={s.id} className="rounded-panel border border-line bg-white p-4 shadow-card">
            <div className="flex items-start justify-between gap-2">
              <Link href={ROUTES.scheme(s.id)} className="text-lg font-bold text-forest hover:underline">{tx(s.title)}</Link>
              <button type="button" onClick={() => remove(s.id)} aria-label={t("schemes.removeFromCompare", { name: tx(s.title) })} className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-peach"><X className="size-4" aria-hidden /></button>
            </div>
            <dl className="mt-3 space-y-4">
              {rows.map((r) => (
                <div key={r.id}><dt className="text-sm font-semibold text-muted">{r.label}</dt><dd className="mt-1 text-sm">{r.cells(s)}</dd></div>
              ))}
            </dl>
          </article>
        ))}
      </div>
      <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
    </div>
  );
}

function ConditionList({ scheme }: { scheme: Scheme }) {
  const { t, tx } = useT();
  const items = scheme.rules.items.flatMap((i) => (i.kind === "condition" ? [i] : i.items.filter((x) => x.kind === "condition")));
  return (
    <ul className="list-disc space-y-0.5 pl-5">
      {items.map((c) => c.kind === "condition" && <li key={c.id}>{tx(c.ruleText)}{!c.mandatory && <span className="text-muted"> ({t("schemes.advisory")})</span>}</li>)}
    </ul>
  );
}
