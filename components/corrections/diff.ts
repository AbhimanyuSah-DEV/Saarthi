import type { AnswerValue, FormSchema, Locale } from "@/lib/types";
import { lt } from "@/lib/utils";
import { displayValue, isEmpty } from "@/services/form-core";

export interface FieldDiff { fieldId: string; label: string; before: string; after: string; sensitive: boolean }

const same = (a: AnswerValue | undefined, b: AnswerValue | undefined) => (isEmpty(a) && isEmpty(b) && a !== false && b !== false) || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** Changed fields between two versions' forms. Sensitive values are masked by `displayValue` (never revealed). */
export function diffForms(schema: FormSchema, before: Record<string, AnswerValue>, after: Record<string, AnswerValue>, locale: Locale): FieldDiff[] {
  const out: FieldDiff[] = [];
  for (const f of schema.fields) {
    if (same(before[f.id], after[f.id])) continue;
    out.push({
      fieldId: f.id,
      label: lt(f.label, locale),
      before: displayValue(f, before[f.id], locale),
      after: displayValue(f, after[f.id], locale),
      sensitive: !!f.sensitive,
    });
  }
  return out;
}
