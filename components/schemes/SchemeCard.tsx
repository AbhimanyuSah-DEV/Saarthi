"use client";
import Link from "next/link";
import { ArrowRight, CalendarClock, Landmark } from "lucide-react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatDate } from "@/lib/utils";
import type { OverallResult, Scheme } from "@/lib/types";
import { BookmarkButton } from "./BookmarkButton";
import { CompareToggle } from "./CompareToggle";
import { MatchBadge } from "./MatchBadge";
import { UnverifiedFlag } from "./UnverifiedFlag";
import { schemeImage } from "./helpers";

/** Catalogue card (Reference A/B): photo, category chip, benefit, match badge, source date, unverified flag, actions. */
export function SchemeCard({ scheme, match, showActions = true, extra }: { scheme: Scheme; match?: OverallResult | null; showActions?: boolean; extra?: React.ReactNode }) {
  const { t, tx, locale } = useT();
  const href = ROUTES.scheme(scheme.id);
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-panel border border-line bg-white shadow-card">
      <Link href={href} tabIndex={-1} aria-hidden className="block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={schemeImage(scheme)} alt="" loading="lazy" className="h-32 w-full object-cover" />
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">{t(`cat.${scheme.category}`)}</Badge>
          <Badge tone="neutral" icon={<Landmark className="size-3.5" aria-hidden />}>{t(`jur.${scheme.jurisdiction}`)}</Badge>
          {match && <MatchBadge overall={match} />}
        </div>
        <h3 className="text-lg font-bold leading-snug text-forest">
          <Link href={href} className="hover:underline">{tx(scheme.title)}</Link>
        </h3>
        <p className="rounded-lg bg-pale px-3 py-2 text-sm font-semibold text-forest">{tx(scheme.benefit.description)}</p>
        <p className="line-clamp-2 text-sm text-muted">{tx(scheme.summary)}</p>
        <div className="mt-auto space-y-1.5 pt-1">
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <CalendarClock className="size-3.5 shrink-0" aria-hidden />
            {scheme.sourceDate
              ? t("schemes.sourceDated", { date: formatDate(scheme.sourceDate, locale) })
              : t("schemes.sourceChecked", { date: formatDate(scheme.checkedAt, locale) })}
          </p>
          {!scheme.verified && <UnverifiedFlag />}
        </div>
        {extra}
        {showActions && (
          <div className="flex flex-wrap items-stretch gap-2 border-t border-line pt-3">
            <Link href={href} className="inline-flex min-h-[var(--tap)] flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong">
              {t("act.viewDetails")}<ArrowRight className="size-4" aria-hidden />
            </Link>
            <BookmarkButton schemeId={scheme.id} compact className="w-[var(--tap)] px-0" />
            <CompareToggle schemeId={scheme.id} />
          </div>
        )}
      </div>
    </article>
  );
}
