"use client";
import { Scale } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { MAX_COMPARE, useBookmarks } from "@/store/bookmarks";
import { toast } from "@/store/ui";
import { cn } from "@/lib/utils";

/** Select up to 3 schemes to compare side by side. */
export function CompareToggle({ schemeId, className }: { schemeId: string; className?: string }) {
  const { t } = useT();
  const selected = useBookmarks((s) => s.compare.includes(schemeId));
  const toggle = useBookmarks((s) => s.toggleCompare);
  const onClick = () => {
    if (toggle(schemeId) === "full") toast({ tone: "warn", text: t("schemes.compareFull", { n: MAX_COMPARE }) });
  };
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={cn("inline-flex min-h-[var(--tap)] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold",
        selected ? "border-forest bg-pale text-forest" : "border-line bg-white text-ink hover:bg-peach", className)}>
      <Scale className="size-4 shrink-0" aria-hidden />
      <span>{selected ? t("schemes.inCompare") : t("schemes.addCompare")}</span>
    </button>
  );
}
