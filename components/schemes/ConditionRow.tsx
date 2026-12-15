"use client";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui";
import { fieldLabel } from "@/lib/profile-fields";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { Condition, ConditionEvidence } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { CondBadge } from "./MatchBadge";

const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

function SourceLine({ url, checkedAt, sourceDate }: { url: string; checkedAt: string; sourceDate: string | null }) {
  const { t, locale } = useT();
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-semibold text-info underline">
        {t("schemes.source")}: {hostOf(url)}<ExternalLink className="size-3" aria-hidden /><span className="sr-only">{t("schemes.opensNewTab")}</span>
      </a>
      <span>{t("schemes.checkedOn", { date: formatDate(checkedAt, locale) })}</span>
      {sourceDate && <span>{t("schemes.sourceDated", { date: formatDate(sourceDate, locale) })}</span>}
    </p>
  );
}

/** Where to answer a missing criterion: onboarding when it was never completed, otherwise the profile. */
export const answerHref = (onboardingDone: boolean) => (onboardingDone ? ROUTES.profile : ROUTES.onboarding);

/** One criterion with the engine's result, observed value, rule text, dated source and mandatory/advisory flag. */
export function EvidenceRow({ ev, answerTo }: { ev: ConditionEvidence; answerTo: string }) {
  const { t, tx } = useT();
  const field = ev.field === "age" ? "dob" : ev.field;
  const observed = ev.observedLabel === "yes" ? t("act.yes") : ev.observedLabel === "no" ? t("act.no") : ev.observedLabel;
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 font-semibold text-ink">{tx(ev.ruleText)}</p>
        <div className="flex flex-wrap gap-1.5">
          <CondBadge result={ev.result} />
          <Badge tone={ev.mandatory ? "brand" : "neutral"}>{ev.mandatory ? t("schemes.mandatory") : t("schemes.advisory")}</Badge>
        </div>
      </div>
      <p className="mt-1.5 text-sm text-muted">
        {ev.result === "UNKNOWN"
          ? t("schemes.observedUnknown", { field: tx(fieldLabel(field)) })
          : t("schemes.observed", { value: observed || "-" })}
      </p>
      {ev.result === "UNKNOWN" && (
        <Link href={answerTo} className="mt-2 inline-flex min-h-[var(--tap)] items-center rounded-lg bg-peach px-3 text-sm font-semibold text-brand-strong hover:bg-peach-deep">
          {t("schemes.answerThis", { field: tx(fieldLabel(field)) })}
        </Link>
      )}
      <div className="mt-2"><SourceLine url={ev.sourceUrl} checkedAt={ev.checkedAt} sourceDate={ev.sourceDate} /></div>
    </li>
  );
}

/** Published rule without any personal result (anonymous visitors / empty profiles). */
export function RuleRow({ cond, inOrGroup, source }: { cond: Condition; inOrGroup: boolean; source: { url: string; checkedAt: string; sourceDate: string | null } }) {
  const { t, tx } = useT();
  return (
    <li className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 flex-1 font-semibold text-ink">{tx(cond.ruleText)}</p>
        <div className="flex flex-wrap gap-1.5">
          <Badge tone={cond.mandatory ? "brand" : "neutral"}>{cond.mandatory ? t("schemes.mandatory") : t("schemes.advisory")}</Badge>
          {inOrGroup && <Badge tone="info">{t("schemes.anyOne")}</Badge>}
        </div>
      </div>
      <div className="mt-2"><SourceLine url={source.url} checkedAt={source.checkedAt} sourceDate={source.sourceDate} /></div>
    </li>
  );
}
