"use client";
import { useId } from "react";
import { Check } from "lucide-react";
import { Banner, Input } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { INCOME_RANGES } from "@/lib/profile-fields";
import { formatINR, cn } from "@/lib/utils";
import { schemesStraddledByRange } from "@/services/profile";
import type { Raw } from "@/data/questions";

/**
 * Exact income (preferred) with an approximate-range alternative (Reference A chips).
 * A range that straddles a scheme limit keeps that criterion UNKNOWN in the engine, so we say so and ask for the exact figure.
 */
export function IncomeInput({ field, raw, onChange, label, invalid, describedBy, disabled, autoFocus }: {
  field: "householdIncome" | "individualIncome"; raw: Raw | null; onChange: (r: Raw) => void; label: string; invalid?: boolean; describedBy?: string; disabled?: boolean; autoFocus?: boolean;
}) {
  const { t, locale } = useT();
  const id = useId();
  const value = typeof raw === "string" ? raw : "";
  const rangeId = value.startsWith("range:") ? value.slice(6) : null;
  const exact = rangeId ? "" : value;
  const n = Number(exact);
  const straddled = rangeId ? schemesStraddledByRange(rangeId, field) : [];
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{t("onboarding.income.exact")}</label>
        <div className="relative max-w-sm">
          <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted">₹</span>
          <Input
            id={id} inputMode="numeric" autoComplete="off" aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy}
            placeholder={t("onboarding.income.placeholder")} className="pl-9" disabled={disabled} autoFocus={autoFocus}
            value={exact} onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 10))}
          />
        </div>
        {exact !== "" && Number.isFinite(n) && <p className="mt-1 text-sm text-muted" aria-live="polite">{formatINR(n, locale)} {t("unit.perYear")}</p>}
      </div>
      <div role="group" aria-label={t("onboarding.income.rangeLabel")}>
        <p className="mb-2 text-sm font-semibold">{t("onboarding.income.rangeLabel")}</p>
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {Object.entries(INCOME_RANGES).map(([id2, r]) => {
            const sel = rangeId === id2;
            return (
              <button key={id2} type="button" disabled={disabled} aria-pressed={sel} onClick={() => onChange(sel ? "" : `range:${id2}`)}
                className={cn("flex min-h-[var(--tap)] items-center justify-center gap-1.5 rounded-xl border-2 px-3 py-2 text-sm font-semibold transition-colors",
                  sel ? "border-brand bg-peach text-brand-strong" : "border-line bg-white hover:border-[#d9c7b8]")}>
                {sel && <Check className="size-4" aria-hidden />}
                {r.label[locale] ?? r.label.en}
              </button>
            );
          })}
        </div>
      </div>
      {rangeId && (
        <Banner tone="info" title={t("onboarding.income.approxTitle")}>
          {straddled.length > 0 ? t("onboarding.income.straddle", { n: straddled.length }) : t("onboarding.income.approxNote")}
        </Banner>
      )}
    </div>
  );
}
