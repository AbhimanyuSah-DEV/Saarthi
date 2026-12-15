"use client";
import { Minus, Plus, Type } from "lucide-react";
import { useSession, type TextSize } from "@/store/session";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

const SIZES: TextSize[] = ["sm", "md", "lg", "xl"];

/** Easy / Standard mode: same data & capabilities, different density (PDF §02). */
export function ModeToggle({ className }: { className?: string }) {
  const { t } = useT();
  const mode = useSession((s) => s.uiMode);
  const setMode = useSession((s) => s.setUiMode);
  return (
    <div role="radiogroup" aria-label={t("mode.easy") + " / " + t("mode.standard")} className={cn("grid grid-cols-2 gap-1 rounded-xl bg-[#F1EFEA] p-1", className)}>
      {(["easy", "standard"] as const).map((m) => (
        <button key={m} type="button" role="radio" aria-checked={mode === m} onClick={() => setMode(m)}
          className={cn("min-h-10 rounded-lg px-3 text-sm font-semibold", mode === m ? "bg-white text-brand-strong shadow-sm" : "text-muted hover:text-ink")}>
          {t(`mode.${m}`)}
        </button>
      ))}
    </div>
  );
}

export function TextSizeControl({ className }: { className?: string }) {
  const { t } = useT();
  const size = useSession((s) => s.textSize);
  const setSize = useSession((s) => s.setTextSize);
  const i = SIZES.indexOf(size);
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Type className="size-4 text-muted" aria-hidden />
      <span className="text-sm font-medium">{t("text.size")}</span>
      <div className="ml-auto flex items-center gap-1">
        <button type="button" aria-label={t("text.smaller")} disabled={i === 0} onClick={() => setSize(SIZES[i - 1])} className="grid size-10 place-items-center rounded-lg border border-line bg-white disabled:opacity-40"><Minus className="size-4" aria-hidden /></button>
        <span className="w-10 text-center text-sm tabular-nums" aria-live="polite">{["90%", "100%", "115%", "130%"][i]}</span>
        <button type="button" aria-label={t("text.larger")} disabled={i === SIZES.length - 1} onClick={() => setSize(SIZES[i + 1])} className="grid size-10 place-items-center rounded-lg border border-line bg-white disabled:opacity-40"><Plus className="size-4" aria-hidden /></button>
      </div>
    </div>
  );
}
