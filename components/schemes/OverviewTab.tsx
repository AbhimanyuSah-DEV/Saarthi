"use client";
import { ExternalLink } from "lucide-react";
import { Banner, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { EligibilityResult, Scheme } from "@/lib/types";
import { formatDate, formatINR } from "@/lib/utils";
import { daysUntil } from "./helpers";
import { UnverifiedFlag } from "./UnverifiedFlag";


function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><dt className="text-sm font-semibold text-muted">{label}</dt><dd className="mt-0.5 text-base font-semibold text-ink">{children}</dd></div>;
}

export function benefitAmountText(s: Scheme, t: (k: string, v?: Record<string, string | number>) => string, locale: "en" | "hi" | "mr"): string | null {
  const b = s.benefit;
  if (b.amount == null) return null;
  const freq = b.frequency === "monthly" ? t("unit.perMonth") : b.frequency === "yearly" ? t("unit.perYear") : b.frequency === "quarterly" ? t("schemes.perQuarter") : b.frequency === "one-time" ? t("unit.oneTime") : "";
  const amt = b.amountMax ? `${formatINR(b.amount, locale)} - ${formatINR(b.amountMax, locale)}` : formatINR(b.amount, locale);
  return `${amt} ${freq}`.trim();
}

export function OverviewTab({ scheme, result }: { scheme: Scheme; result: EligibilityResult | null }) {
  const { t, tx, locale } = useT();
  const left = daysUntil(scheme.deadline);
  const amount = benefitAmountText(scheme, t, locale);
  const met = result && result.overall !== "DOES_NOT_MATCH" ? result.evidence.filter((e) => e.mandatory && e.result === "MET") : [];
  let host = scheme.sourceUrl;
  try { host = new URL(scheme.sourceUrl).hostname.replace(/^www\./, ""); } catch { /* keep raw url */ }
  return (
    <div className="space-y-5">
      {!scheme.verified && (
        <Banner tone="warn" title={t("demo.unverified")}>
          <details className="mt-1">
            <summary className="min-h-[var(--tap)] cursor-pointer py-2 font-semibold">{t("schemes.unverifiedDetails")}</summary>
            <p>{scheme.verificationNote}</p>
          </details>
        </Banner>
      )}
      <Card>
        <p className="text-base text-ink">{tx(scheme.summary)}</p>
        <dl className="mt-5 grid gap-x-8 gap-y-4 sm:grid-cols-2">
          <Fact label={t("schemes.benefit")}>
            {tx(scheme.benefit.description)}
            {amount && <span className="mt-0.5 block text-sm font-medium text-muted">{amount}{!scheme.benefit.certain && ` · ${t("schemes.amountUnconfirmed")}`}</span>}
          </Fact>
          <Fact label={t("schemes.department")}>{tx(scheme.department)}</Fact>
          <Fact label={t("schemes.jurisdiction")}>{t(`jur.${scheme.jurisdiction}`)} · {t(`cat.${scheme.category}`)}</Fact>
          <Fact label={t("schemes.deadline")}>
            {scheme.deadline === "rolling" ? t("schemes.rolling") : formatDate(scheme.deadline, locale)}
            {left !== null && <span className="ml-2 text-sm font-medium text-muted">{left >= 0 ? t("schemes.daysLeft", { n: left }) : t("schemes.deadlinePassed")}</span>}
          </Fact>
          <Fact label={t("schemes.processing")}>
            {scheme.processingDays !== null ? t("unit.days", { n: scheme.processingDays }) : <span className="font-medium text-muted">{t("schemes.processingNotPublished")}</span>}
          </Fact>
          <Fact label={t("schemes.sourceLabel")}>
            <a href={scheme.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-info underline">
              {host}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">{t("schemes.opensNewTab")}</span>
            </a>
            <span className="mt-0.5 block text-sm font-medium text-muted">
              {t("schemes.checkedOn", { date: formatDate(scheme.checkedAt, locale) })}
              {scheme.sourceDate ? ` · ${t("schemes.sourceDated", { date: formatDate(scheme.sourceDate, locale) })}` : ` · ${t("schemes.sourceDateUnknown")}`}
            </span>
          </Fact>
        </dl>
        {!scheme.verified && <UnverifiedFlag className="mt-4" />}
      </Card>

      {met.length > 0 && (
        <Card tone="pale">
          <h3 className="text-lg font-bold">{t("schemes.whyTitle")}</h3>
          <p className="mt-1 text-sm text-muted">{t("schemes.whyBody")}</p>
          <ul className="mt-3 space-y-2">
            {met.map((e) => (
              <li key={e.conditionId} className="flex items-start gap-2 text-sm">
                <span aria-hidden className="mt-0.5 font-bold text-forest">✔</span>
                <span><span className="font-semibold">{tx(e.ruleText)}</span>{e.observedLabel && <span className="text-muted"> — {t("schemes.observed", { value: e.observedLabel === "yes" ? t("act.yes") : e.observedLabel === "no" ? t("act.no") : e.observedLabel })}</span>}</span>
              </li>
            ))}
          </ul>
          {result?.provisional && <p className="mt-3 text-sm font-medium text-warn">{t("match.provisional")}</p>}
        </Card>
      )}
      <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
    </div>
  );
}
