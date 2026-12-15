"use client";
import { useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface TabDef { id: string; label: ReactNode; count?: number }
/** Accessible tabs: arrow-key navigation, aria-selected. Render panels yourself keyed on `value`. */
export function Tabs({ tabs, value, onChange, label, className }: { tabs: TabDef[]; value: string; onChange: (id: string) => void; label: string; className?: string }) {
  const base = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? (i + 1) % tabs.length : e.key === "ArrowLeft" ? (i - 1 + tabs.length) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
    if (next >= 0) { e.preventDefault(); onChange(tabs[next].id); refs.current[next]?.focus(); }
  };
  return (
    <div role="tablist" aria-label={label} className={cn("flex gap-1 overflow-x-auto border-b border-line", className)}>
      {tabs.map((t, i) => {
        const sel = t.id === value;
        return (
          <button key={t.id} ref={(el) => { refs.current[i] = el; }} role="tab" id={`${base}-${t.id}`} aria-selected={sel} tabIndex={sel ? 0 : -1} type="button"
            onClick={() => onChange(t.id)} onKeyDown={(e) => onKey(e, i)}
            className={cn("min-h-[var(--tap)] whitespace-nowrap border-b-[3px] px-4 text-base font-semibold -mb-px", sel ? "border-brand text-brand-strong" : "border-transparent text-muted hover:text-ink")}>
            {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-peach px-2 py-0.5 text-xs text-brand-strong">{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
