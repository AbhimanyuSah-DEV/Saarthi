"use client";
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

export const FAQ_COUNT = 8;

/** Accessible accordion: buttons with aria-expanded/aria-controls, panels as regions. Several can be open. */
export function FaqList({ ids = Array.from({ length: FAQ_COUNT }, (_, i) => i + 1), className }: { ids?: number[]; className?: string }) {
  const { t } = useT();
  const base = useId();
  const [open, setOpen] = useState<Set<number>>(new Set());
  const toggle = (n: number) => setOpen((prev) => { const next = new Set(prev); if (!next.delete(n)) next.add(n); return next; });
  return (
    <div className={cn("divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-card", className)}>
      {ids.map((n) => {
        const isOpen = open.has(n);
        const bid = `${base}-b${n}`;
        const pid = `${base}-p${n}`;
        return (
          <div key={n}>
            <h3>
              <button type="button" id={bid} aria-expanded={isOpen} aria-controls={pid} onClick={() => toggle(n)}
                className="flex min-h-[var(--tap)] w-full items-center justify-between gap-4 px-5 py-4 text-left text-lg font-semibold text-ink hover:bg-peach/50">
                <span>{t(`landing.faq.q${n}`)}</span>
                <ChevronDown className={cn("size-5 shrink-0 text-brand-strong transition-transform", isOpen && "rotate-180")} aria-hidden />
              </button>
            </h3>
            <div id={pid} role="region" aria-labelledby={bid} hidden={!isOpen} className="px-5 pb-5 text-muted">
              <p className="max-w-3xl">{t(`landing.faq.a${n}`)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
