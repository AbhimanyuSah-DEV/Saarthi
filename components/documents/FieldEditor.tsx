"use client";
import { CircleCheck, Lock, TriangleAlert } from "lucide-react";
import { Badge, Field, Input } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { CONFIRM_BELOW, normDate } from "@/lib/doc-analysis";
import type { ExtractedField } from "@/lib/types";

const DATE_KEYS = new Set(["dob", "issueDate", "validTill"]);

/** One extracted field: editable, with confidence. Identity / bank numbers are masked and can never be revealed. */
export function FieldEditor({ field, value, onChange }: { field: ExtractedField; value: string; onChange: (v: string) => void }) {
  const { t } = useT();
  const key = `documents.field.${field.key}`;
  const translated = t(key);
  const label = translated === key ? field.label : translated;
  const pct = Math.round(field.confidence * 100);
  const low = value.trim() === "" || field.confidence < CONFIRM_BELOW;

  if (field.masked) {
    return (
      <div className="space-y-1.5">
        <p className="text-sm font-semibold">{label}</p>
        <p className="flex min-h-[var(--tap)] items-center gap-2 rounded-xl border border-line bg-[#f6f3ee] px-4 font-mono text-base tracking-wider" aria-label={`${label}: ${t("documents.field.maskedAria")}`}>
          <Lock className="size-4 shrink-0 text-muted" aria-hidden />{field.value}
        </p>
        <p className="text-sm text-muted">{t("documents.field.maskedHelp")}</p>
      </div>
    );
  }
  const isDate = DATE_KEYS.has(field.key);
  const dateVal = isDate ? normDate(value) ?? "" : value;
  return (
    <Field
      label={<span className="flex flex-wrap items-center gap-2">{label}
        {low
          ? <Badge tone="warn" icon={<TriangleAlert className="size-3.5" aria-hidden />}>{value.trim() ? t("documents.field.confirm", { pct }) : t("documents.field.unread")}</Badge>
          : <Badge tone="success" icon={<CircleCheck className="size-3.5" aria-hidden />}>{t("documents.field.confidence", { pct })}</Badge>}
      </span>}
      help={low ? t("documents.field.confirmHelp") : undefined}
    >
      {({ id, describedBy }) => (
        <Input id={id} aria-describedby={describedBy} type={isDate ? "date" : "text"} value={dateVal} inputMode={field.key === "annualIncome" ? "numeric" : undefined}
          className={low ? "border-[#e0b04c] bg-warn-soft/40" : undefined}
          onChange={(e) => onChange(e.target.value)} />
      )}
    </Field>
  );
}
