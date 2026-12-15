"use client";
import { Check } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { ProgressBar } from "@/components/ui";
import { SECTIONS, type SectionId } from "@/data/questions";
import { cn } from "@/lib/utils";

type Progress = Record<SectionId, { total: number; handled: number }>;

/** Left stepper (Reference A, desktop): Personal Details -> Family -> Income -> Life Situation -> Documents -> Review. */
export function Stepper({ current, progress, onJump }: { current: SectionId; progress: Progress; onJump?: (s: SectionId) => void }) {
  const { t, tx } = useT();
  const currentIdx = SECTIONS.findIndex((s) => s.id === current);
  return (
    <nav aria-label={t("onboarding.stepper")} className="hidden lg:block">
      <ol className="space-y-1">
        {SECTIONS.map((s, i) => {
          const later = s.id === "documents";
          const done = !later && i < currentIdx;
          const isCurrent = i === currentIdx;
          const p = progress[s.id];
          const clickable = !!onJump && p.total > 0;
          const status = done ? t("onboarding.step.done") : isCurrent ? t("onboarding.step.current") : later ? t("onboarding.step.documentsLater") : t("onboarding.step.todo");
          const inner = (
            <>
              <span aria-hidden className={cn("grid size-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold",
                done ? "border-forest bg-forest text-white" : isCurrent ? "border-brand bg-white text-brand ring-4 ring-peach" : "border-[#cfc9c0] bg-white text-muted", later && !isCurrent && "border-dashed")}>
                {done ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className={cn("block text-sm", isCurrent ? "font-bold text-ink" : "font-medium text-ink")}>{tx(s.label)}</span>
                <span className="block text-xs text-muted">{status}{p.total > 0 && ` · ${p.handled}/${p.total}`}</span>
              </span>
            </>
          );
          return (
            <li key={s.id} aria-current={isCurrent ? "step" : undefined}>
              {clickable ? (
                <button type="button" onClick={() => onJump?.(s.id)} className="flex min-h-12 w-full items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-peach">{inner}</button>
              ) : (
                <div className="flex min-h-12 w-full items-center gap-3 px-2 py-1.5">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** Compact progress for small screens (the stepper is hidden below lg). */
export function MobileProgress({ current, index, total }: { current: SectionId; index: number; total: number }) {
  const { t, tx } = useT();
  const si = SECTIONS.findIndex((s) => s.id === current);
  return (
    <div className="space-y-1.5 lg:hidden">
      <p className="text-sm font-semibold text-muted">{t("onboarding.stepOf", { n: si + 1, total: SECTIONS.length })} · <span className="text-ink">{tx(SECTIONS[si].label)}</span></p>
      <ProgressBar value={total ? (index / total) * 100 : 0} label={t("onboarding.progress")} />
    </div>
  );
}
