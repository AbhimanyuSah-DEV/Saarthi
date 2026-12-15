"use client";
import { useMemo, useState } from "react";
import { Download, Info, RefreshCw } from "lucide-react";
import { Banner, EmptyState, Skeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Form";
import { DatasetToggle, PageHeader, Panel, SourceCaption, type DatasetMode } from "./parts";
import { CHART_COLORS, HBars, TrendLines } from "./charts";
import { useReport } from "./useReport";
import { useT } from "@/lib/i18n/useT";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { SCHEMES } from "@/data/schemes.seed";
import { MAX_K, MIN_K, toCsv, type AnalyticsOptions, type FunnelStage } from "@/services/analytics";
import type { DocType, Locale } from "@/lib/types";
import { formatDate } from "@/lib/utils";

const RANGES: { id: string; days: number | null }[] = [{ id: "30", days: 30 }, { id: "90", days: 90 }, { id: "all", days: null }];
const K_CHOICES = [MIN_K, 5, 10, 20, MAX_K];

export function AnalyticsView() {
  const { t, tx, locale } = useT();
  const [dataset, setDataset] = useState<DatasetMode>("demo");
  const [k, setK] = useState(5);
  const [range, setRange] = useState("90");
  const [scheme, setScheme] = useState("");
  const [language, setLanguage] = useState<"" | Locale>("");
  const opts = useMemo<AnalyticsOptions>(() => ({
    dataset, k, rangeDays: RANGES.find((r) => r.id === range)?.days ?? null, bucket: "week",
    filters: { schemeId: scheme || undefined, language: language || undefined },
  }), [dataset, k, range, scheme, language]);
  const { report, loading, error, reload } = useReport(opts);

  const exportCsv = () => {
    if (!report) return;
    const url = URL.createObjectURL(new Blob([toCsv(report)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url; a.download = `saarthi-analytics-${dataset}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };
  const docLabel = (d: string) => (DOC_CATALOG[d as DocType] ? tx(DOC_CATALOG[d as DocType].label) : d);
  const schemeLabel = (id: string) => { const s = SCHEMES.find((x) => x.id === id); return s ? tx(s.title) : id; };
  const cap = report && (
    <SourceCaption source={dataset} count={report.meta.events.display} from={report.meta.from} to={report.meta.to} k={report.meta.k} />
  );

  return (
    <div>
      <PageHeader
        title={t("admin.analytics.title")}
        subtitle={t("admin.analytics.subtitle")}
        demo={dataset === "demo"}
        action={<Button variant="secondary" size="sm" icon={<Download className="size-4" />} onClick={exportCsv} disabled={!report}>{t("admin.analytics.export")}</Button>}
      />
      {dataset === "demo" && <Banner tone="info" title={t("admin.analytics.syntheticTitle")} className="mb-4">{t("admin.analytics.syntheticBody")}</Banner>}

      <Panel className="mb-4">
        <div className="space-y-3">
          <DatasetToggle value={dataset} onChange={setDataset} />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.analytics.range")}</span>
              <Select value={range} onChange={(e) => setRange(e.target.value)}>{RANGES.map((r) => <option key={r.id} value={r.id}>{t(`admin.analytics.range.${r.id}`)}</option>)}</Select></label>
            <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.analytics.scheme")}</span>
              <Select value={scheme} onChange={(e) => setScheme(e.target.value)}><option value="">{t("admin.filter.allSchemes")}</option>{SCHEMES.map((s) => <option key={s.id} value={s.id}>{tx(s.title)}</option>)}</Select></label>
            <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.drawer.language")}</span>
              <Select value={language} onChange={(e) => setLanguage(e.target.value as "" | Locale)}><option value="">{t("admin.analytics.allLanguages")}</option>{(["en", "hi", "mr"] as const).map((l) => <option key={l} value={l}>{t(`lang.${l}`)}</option>)}</Select></label>
            <label className="block text-sm"><span className="mb-1 block font-semibold">{t("admin.analytics.k")}</span>
              <Select value={String(k)} onChange={(e) => setK(Number(e.target.value))}>{K_CHOICES.map((v) => <option key={v} value={v}>{t("admin.analytics.kOption", { k: v })}</option>)}</Select></label>
          </div>
          <p className="flex items-start gap-1.5 text-xs text-muted"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("admin.analytics.privacy")}</p>
        </div>
      </Panel>

      {loading && !report ? (
        <div className="space-y-4" aria-busy="true"><Skeleton className="h-48" /><Skeleton className="h-64" /></div>
      ) : error ? (
        <EmptyState title={t("admin.analytics.error")} body={t("admin.analytics.errorBody")} action={<Button icon={<RefreshCw className="size-4" />} onClick={reload}>{t("act.retry")}</Button>} />
      ) : !report || report.meta.insufficient ? (
        <EmptyState title={t("admin.analytics.empty")} body={t(dataset === "observed" ? "admin.analytics.emptyObserved" : "admin.analytics.emptyBody")} action={dataset === "observed" ? <Button variant="secondary" onClick={() => setDataset("demo")}>{t("admin.analytics.switchDemo")}</Button> : undefined} />
      ) : (
        <div className="space-y-4">
          {report.insights.length > 0 && (
            <Panel title={t("admin.analytics.insights")}>
              <ul className="space-y-2 text-sm">
                {report.insights.map((i) => (
                  <li key={i.id} className="rounded-lg bg-pale p-3">
                    {t(`admin.insight.${i.id}`, {
                      ...i.vars,
                      from: i.vars.from ? t(`admin.stage.${i.vars.from}`) : "", to: i.vars.to ? t(`admin.stage.${i.vars.to}`) : "",
                      reason: i.vars.reason ? t(`admin.barrier.${i.vars.reason}`) : "", docType: i.vars.docType ? docLabel(String(i.vars.docType)) : "",
                      low: i.vars.low ? t(`lang.${i.vars.low}`) : "", best: i.vars.best ? t(`lang.${i.vars.best}`) : "",
                    })}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">{t("admin.analytics.insightNote")}</p>
            </Panel>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={t("admin.analytics.funnel")}>
              <HBars ariaLabel={t("admin.analytics.funnel")} rows={report.funnel.map((s) => ({
                key: s.stage, label: t(`admin.stage.${s.stage as FunnelStage}`), cell: s,
                note: s.conversionPct === null ? undefined : t("admin.analytics.conversion", { pct: s.conversionPct }),
              }))} />
              {cap}
            </Panel>
            <Panel title={t("admin.analytics.barriers")}>
              <HBars ariaLabel={t("admin.analytics.barriers")} color={CHART_COLORS[1]} rows={report.barriers.map((b) => ({ key: b.reason, label: t(`admin.barrier.${b.reason}`), cell: b }))} />
              {cap}
            </Panel>
          </div>

          <Panel title={t("admin.analytics.docs")}>
            {report.documents.length === 0 ? <p className="text-sm text-muted">{t("admin.analytics.noDocs")}</p> : (
              <HBars ariaLabel={t("admin.analytics.docs")} color={CHART_COLORS[2]} rows={report.documents.map((d) => ({
                key: d.docType, label: docLabel(d.docType), cell: d,
                note: t("admin.analytics.docSplit", { missing: d.missing.display, invalid: d.invalid.display }),
              }))} />
            )}
            {cap}
          </Panel>

          <Panel title={t("admin.analytics.trends")}>
            <TrendLines
              ariaLabel={t("admin.analytics.trends")}
              series={[
                { key: "discovery", label: t("admin.stage.discovery"), color: CHART_COLORS[0] },
                { key: "draft", label: t("admin.stage.draft"), color: CHART_COLORS[2] },
                { key: "submitted", label: t("admin.stage.submitted"), color: CHART_COLORS[1] },
                { key: "barriers", label: t("admin.analytics.barriersShort"), color: CHART_COLORS[4] },
              ]}
              rows={report.trends.map((p) => ({ label: formatDate(p.bucket, locale), series: { discovery: p.discovery, draft: p.draft, submitted: p.submitted, barriers: p.barriers } }))}
            />
            {cap}
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel title={t("admin.analytics.language")}>
              <HBars ariaLabel={t("admin.analytics.language")} rows={report.cuts.language.map((c) => ({ key: c.key, label: t(`lang.${c.key}`), cell: c, note: rateNote(report.languageConversion.find((l) => l.language === c.key)?.ratePct ?? null, t) }))} />
              {cap}
            </Panel>
            <Panel title={t("admin.analytics.schemeCut")}>
              <HBars ariaLabel={t("admin.analytics.schemeCut")} color={CHART_COLORS[2]} rows={report.cuts.scheme.slice(0, 8).map((c) => ({ key: c.key, label: schemeLabel(c.key), cell: c }))} />
              {cap}
            </Panel>
          </div>
          <p className="text-xs text-muted">{t("admin.analytics.correlation")}</p>
        </div>
      )}
    </div>
  );
}

function rateNote(rate: number | null, t: (k: string, v?: Record<string, string | number>) => string): string | undefined {
  return rate === null ? undefined : t("admin.analytics.completionRate", { pct: rate });
}
