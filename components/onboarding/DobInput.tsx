"use client";
import { useId, useState } from "react";
import { Input } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { Raw } from "@/data/questions";

const isoOffset = (years: number) => { const d = new Date(); d.setFullYear(d.getFullYear() - years); return d.toISOString().slice(0, 10); };

/** Exact date of birth (preferred) with an "I only know my age" alternative. Stored as ISO date or `age:NN`. */
export function DobInput({ raw, onChange, label, invalid, describedBy, disabled, autoFocus }: {
  raw: Raw | null; onChange: (r: Raw) => void; label: string; invalid?: boolean; describedBy?: string; disabled?: boolean; autoFocus?: boolean;
}) {
  const { t } = useT();
  const id = useId();
  const [localAge, setLocalAge] = useState(false);
  const value = typeof raw === "string" ? raw : "";
  const ageMode = value.startsWith("age:") || (value === "" && localAge);
  return (
    <div className="space-y-3">
      {ageMode ? (
        <div className="flex items-center gap-3">
          <Input
            id={id} type="number" inputMode="numeric" min={0} max={120} step={1} aria-label={t("onboarding.dob.ageLabel")} aria-invalid={invalid || undefined} aria-describedby={describedBy}
            value={value.startsWith("age:") ? value.slice(4) : ""} disabled={disabled} autoFocus={autoFocus} className="max-w-40"
            onChange={(e) => onChange(e.target.value === "" ? "" : `age:${e.target.value}`)}
          />
          <span className="text-muted">{t("onboarding.dob.years")}</span>
        </div>
      ) : (
        <Input
          id={id} type="date" aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy}
          min={isoOffset(120)} max={isoOffset(0)} value={value} disabled={disabled} autoFocus={autoFocus} className="max-w-64"
          onChange={(e) => onChange(e.target.value)}
        />
      )}
      <button type="button" disabled={disabled} className="min-h-[var(--tap)] rounded-lg px-1 text-sm font-semibold text-brand-strong underline underline-offset-4 hover:bg-peach"
        onClick={() => { setLocalAge(!ageMode); onChange(""); }}>
        {ageMode ? t("onboarding.dob.exact") : t("onboarding.dob.onlyAge")}
      </button>
      {ageMode && <p className="text-sm text-muted">{t("onboarding.dob.ageNote")}</p>}
    </div>
  );
}
