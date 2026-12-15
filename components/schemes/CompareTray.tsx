"use client";
import { Scale, X } from "lucide-react";
import { Button } from "@/components/ui";
import { getScheme } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { MAX_COMPARE, useBookmarks } from "@/store/bookmarks";

/** Sticky tray shown while schemes are selected for comparison. */
export function CompareTray() {
  const { t, tx } = useT();
  const ids = useBookmarks((s) => s.compare);
  const toggle = useBookmarks((s) => s.toggleCompare);
  const clear = useBookmarks((s) => s.clearCompare);
  if (ids.length === 0) return null;
  return (
    <div className="no-print fixed inset-x-0 bottom-3 z-40 px-3 md:bottom-6" role="region" aria-label={t("schemes.compareTray")}>
      <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 rounded-panel border border-line bg-white p-3 shadow-pop md:gap-3">
        <Scale className="ml-1 size-5 shrink-0 text-forest" aria-hidden />
        <p className="text-sm font-semibold">{t("schemes.compareCount", { n: ids.length, max: MAX_COMPARE })}</p>
        <ul className="flex min-w-0 flex-1 flex-wrap gap-1.5">
          {ids.map((id) => {
            const s = getScheme(id);
            return (
              <li key={id}>
                <button type="button" onClick={() => toggle(id)} aria-label={t("schemes.removeFromCompare", { name: s ? tx(s.title) : id })}
                  className="inline-flex max-w-[11rem] items-center gap-1 rounded-full bg-pale px-2.5 py-1 text-xs font-semibold text-forest hover:bg-[#dcecd8]">
                  <span className="truncate">{s ? tx(s.title) : id}</span><X className="size-3.5 shrink-0" aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={clear} className="min-h-[var(--tap)] rounded-lg px-2 text-sm font-semibold text-muted hover:text-ink">{t("act.clear")}</button>
        {ids.length < 2
          ? <p className="text-xs font-medium text-muted">{t("schemes.compareNeedTwo")}</p>
          : <Button href={`${ROUTES.compare}?ids=${ids.join(",")}`} size="md" icon={<Scale className="size-4" aria-hidden />}>{t("schemes.compareNow")}</Button>}
      </div>
    </div>
  );
}
