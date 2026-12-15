"use client";
import { memo } from "react";
import { Bot, FileScan, PencilLine, UserCheck, Lock } from "lucide-react";
import { Checkbox, Field, Input, RadioCards, Select, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import type { AnswerValue, FormField, FormSchema } from "@/lib/types";
import { isEmpty, visibleFields, type FieldProvenance, type FormValues } from "@/services/form-core";

export function ProvenanceChip({ source }: { source: FieldProvenance[string] | undefined }) {
  const { t } = useT();
  if (!source) return null;
  const m = {
    "self-reported": { icon: <UserCheck className="size-3.5" aria-hidden />, key: "applications.prov.profile" },
    reviewed: { icon: <UserCheck className="size-3.5" aria-hidden />, key: "applications.prov.reviewed" },
    extracted: { icon: <FileScan className="size-3.5" aria-hidden />, key: "applications.prov.extracted" },
    "ai-proposed": { icon: <Bot className="size-3.5" aria-hidden />, key: "applications.prov.ai" },
    manual: { icon: <PencilLine className="size-3.5" aria-hidden />, key: "applications.prov.manual" },
  }[source];
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1EFEA] px-2 py-0.5 text-xs font-medium text-ink" title={source === "extracted" ? t("demo.aiNotOfficial") : undefined}>
      {m.icon}{t(m.key)}
    </span>
  );
}

interface Props {
  schema: FormSchema;
  values: FormValues;
  errors: Record<string, string>;
  provenance: FieldProvenance;
  onChange: (id: string, v: AnswerValue) => void;
  onBlur?: (id: string) => void;
  readOnly?: boolean;
  /** field ids to highlight (e.g. flagged by a correction notice) */
  highlight?: string[];
  /** field ids that mirror eligibility facts: shown with a lock hint */
  factIds?: Set<string>;
}

function Control({ f, v, onChange, onBlur, ctl, readOnly }: { f: FormField; v: AnswerValue | undefined; onChange: (v: AnswerValue) => void; onBlur?: () => void; ctl: { id: string; describedBy?: string; invalid: boolean }; readOnly?: boolean }) {
  const { t, tx } = useT();
  const common = { id: ctl.id, "aria-describedby": ctl.describedBy, "aria-invalid": ctl.invalid || undefined, disabled: readOnly, onBlur };
  switch (f.type) {
    case "textarea": return <Textarea {...common} value={(v as string) ?? ""} onChange={(e) => onChange(e.target.value)} />;
    case "number": return <Input {...common} type="number" inputMode="decimal" min={f.min} max={f.max} value={isEmpty(v) ? "" : String(v)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />;
    case "date": return <Input {...common} type="date" value={typeof v === "string" ? v.slice(0, 10) : ""} onChange={(e) => onChange(e.target.value)} />;
    case "phone": return <Input {...common} type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={10} value={(v as string) ?? ""} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} />;
    case "select":
      return (
        <Select {...common} value={(v as string) ?? ""} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t("applications.form.choose")}</option>
          {f.options?.map((o) => <option key={o.value} value={o.value}>{tx(o.label)}</option>)}
        </Select>
      );
    default:
      return <Input {...common} type="text" autoComplete="off" inputMode={f.sensitive ? "numeric" : undefined} spellCheck={false} value={(v as string) ?? ""} onChange={(e) => onChange(f.id === "ifsc" ? e.target.value.toUpperCase() : e.target.value)} />;
  }
}

/** Schema-driven renderer: the SAME form for manual and AI mode. Errors state the fix and never clear data. */
export const FormRenderer = memo(function FormRenderer({ schema, values, errors, provenance, onChange, onBlur, readOnly, highlight = [], factIds }: Props) {
  const { t, tx } = useT();
  const visible = visibleFields(schema, values);
  return (
    <div className="space-y-8">
      {schema.sections.map((sec) => {
        const fields = visible.filter((f) => f.section === sec.id);
        if (!fields.length) return null;
        return (
          <section key={sec.id} aria-labelledby={`sec-${sec.id}`} className="space-y-5">
            <h2 id={`sec-${sec.id}`} className="border-b border-line pb-2 text-lg font-bold text-forest">{tx(sec.title)}</h2>
            <div className="grid gap-5 md:grid-cols-2">
              {fields.map((f) => {
                const err = errors[f.id];
                const wide = f.type === "textarea" || f.type === "radio" || f.type === "checkbox";
                const fact = factIds?.has(f.id);
                return (
                  <div key={f.id} id={`field-${f.id}`} className={cn("scroll-mt-28 rounded-xl", wide && "md:col-span-2", highlight.includes(f.id) && "bg-warn-soft p-3 ring-2 ring-warn/40")}>
                    {f.type === "checkbox" ? (
                      <div>
                        <Checkbox label={<>{tx(f.label)}{f.required && <span className="text-danger" aria-hidden> *</span>}</>} checked={values[f.id] === true} disabled={readOnly} onChange={(c) => { onChange(f.id, c); onBlur?.(f.id); }} />
                        {err && <p className="text-sm font-medium text-danger" role="alert">{err}</p>}
                      </div>
                    ) : f.type === "radio" ? (
                      <div className="space-y-1.5">
                        <p className="text-sm font-semibold">{tx(f.label)}{f.required ? <span className="text-danger" aria-hidden> *</span> : <span className="ml-1 font-normal text-muted">({t("state.optional")})</span>}</p>
                        <RadioCards name={`f-${f.id}`} legend={tx(f.label)} columns={(f.options?.length ?? 2) > 2 ? 3 : 2} value={(values[f.id] as string) ?? null} onChange={(v) => { if (!readOnly) { onChange(f.id, v); onBlur?.(f.id); } }}
                          options={(f.options ?? []).map((o) => ({ value: o.value, label: tx(o.label) }))} />
                        {f.help && <p className="text-sm text-muted">{tx(f.help)}</p>}
                        {err && <p className="text-sm font-medium text-danger" role="alert">{err}</p>}
                      </div>
                    ) : (
                      <Field label={tx(f.label)} help={f.help ? tx(f.help) : undefined} error={err} required={f.required} optionalText={t("state.optional")}>
                        {(ctl) => <Control f={f} v={values[f.id]} onChange={(v) => onChange(f.id, v)} onBlur={() => onBlur?.(f.id)} ctl={ctl} readOnly={readOnly} />}
                      </Field>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      {!isEmpty(values[f.id]) && <ProvenanceChip source={provenance[f.id]} />}
                      {fact && <span className="inline-flex items-center gap-1 text-xs text-muted"><Lock className="size-3" aria-hidden />{t("applications.form.factHint")}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
});
