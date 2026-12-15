"use client";
import { useId } from "react";
import { Check, X } from "lucide-react";
import { Checkbox, Input, RadioCards, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { MAHARASHTRA_DISTRICTS } from "@/data/states";
import type { ProfileAnswers } from "@/lib/types";
import type { Question, Raw } from "@/data/questions";
import { DobInput } from "./DobInput";
import { IncomeInput } from "./IncomeInput";

/**
 * The manual input for one question (also used by the profile editor and life events).
 * Controlled by a string-ish `raw` value; parsing/validation lives in data/questions.ts (rawToAnswer).
 */
export function QuestionInput({ q, raw, onChange, error, disabled, answers, autoFocus, labelOverride }: {
  q: Question; raw: Raw | null; onChange: (r: Raw) => void; error?: string | null; disabled?: boolean; answers?: ProfileAnswers; autoFocus?: boolean; labelOverride?: string;
}) {
  const { t, tx } = useT();
  const errId = useId();
  const label = labelOverride ?? tx(q.prompt);
  const describedBy = error ? errId : undefined;
  const str = typeof raw === "string" ? raw : "";
  const invalid = !!error;
  let control: React.ReactNode;

  switch (q.kind) {
    case "text": {
      const props = { value: str, disabled, autoFocus, "aria-label": label, "aria-invalid": invalid || undefined, "aria-describedby": describedBy, placeholder: q.placeholder ? tx(q.placeholder) : undefined, onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => onChange(e.target.value) };
      const isDistrict = q.field === "district";
      const listId = `${errId}-districts`;
      control = q.multiline ? <Textarea {...props} rows={3} autoComplete="street-address" /> : (
        <>
          <Input {...props} autoComplete={q.field === "fullName" ? "name" : "off"} list={isDistrict && answers?.state?.value === "Maharashtra" ? listId : undefined} />
          {isDistrict && <datalist id={listId}>{MAHARASHTRA_DISTRICTS.map((d) => <option key={d} value={d} />)}</datalist>}
        </>
      );
      break;
    }
    case "phone":
      control = (
        <div className="relative max-w-sm">
          <span aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-semibold text-muted">+91</span>
          <Input type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={14} className="pl-14" value={str} disabled={disabled} autoFocus={autoFocus}
            aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} placeholder={q.placeholder ? tx(q.placeholder) : undefined}
            onChange={(e) => onChange(e.target.value.replace(/[^\d\s]/g, ""))} />
        </div>
      );
      break;
    case "dob":
      control = <DobInput raw={raw} onChange={onChange} label={label} invalid={invalid} describedBy={describedBy} disabled={disabled} autoFocus={autoFocus} />;
      break;
    case "income":
      control = <IncomeInput field={q.field as "householdIncome" | "individualIncome"} raw={raw} onChange={onChange} label={label} invalid={invalid} describedBy={describedBy} disabled={disabled} autoFocus={autoFocus} />;
      break;
    case "yesno":
      control = (
        <RadioCards name={q.id} legend={label} columns={2} value={str as "yes" | "no" | ""} onChange={onChange}
          options={[
            { value: "yes", label: t("act.yes"), icon: <Check className="size-6" /> },
            { value: "no", label: t("act.no"), icon: <X className="size-6" /> },
          ]} />
      );
      break;
    case "choice":
      control = (
        <RadioCards name={q.id} legend={label} columns={(q.options?.length ?? 0) === 3 ? 3 : 2} value={str} onChange={onChange}
          options={(q.options ?? []).map((o) => ({ value: o.value, label: tx(o.label) }))} />
      );
      break;
    case "select":
      control = (
        <Select value={str} disabled={disabled} autoFocus={autoFocus} aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} className="max-w-md" onChange={(e) => onChange(e.target.value)}>
          <option value="">{t("onboarding.input.choose")}</option>
          {(q.options ?? []).map((o) => <option key={o.value} value={o.value}>{tx(o.label)}</option>)}
        </Select>
      );
      break;
    case "multi": {
      const list = Array.isArray(raw) ? raw : [];
      const toggle = (v: string, on: boolean) => {
        if (v === "none") return onChange(on ? ["none"] : []);
        const next = on ? [...list.filter((x) => x !== "none"), v] : list.filter((x) => x !== v);
        onChange(next);
      };
      control = (
        <fieldset aria-label={label} aria-describedby={describedBy}>
          <legend className="sr-only">{label}</legend>
          <div className="grid gap-x-4 sm:grid-cols-2">
            {(q.options ?? []).map((o) => <Checkbox key={o.value} label={tx(o.label)} checked={list.includes(o.value)} disabled={disabled} onChange={(on) => toggle(o.value, on)} />)}
          </div>
        </fieldset>
      );
      break;
    }
    case "number": {
      const r = q.number!;
      control = (
        <div className="flex max-w-xs items-center gap-3">
          <Input type="number" inputMode={r.integer ? "numeric" : "decimal"} min={r.min} max={r.max} step={r.integer ? 1 : "any"} value={str} disabled={disabled} autoFocus={autoFocus}
            aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)} />
          {r.unit && <span className="text-muted">{tx(r.unit)}</span>}
        </div>
      );
      break;
    }
  }
  return (
    <div>
      {control}
      {error && <p id={errId} role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
    </div>
  );
}
