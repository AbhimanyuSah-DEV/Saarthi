"use client";
import { GitCompare } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { FieldDiff } from "./diff";

export function DiffPanel({ diffs, before, after }: { diffs: FieldDiff[]; before: number; after: number }) {
  const { t } = useT();
  const val = (s: string) => (s ? s : <span className="text-muted">{t("appflow.corr.empty")}</span>);
  return (
    <Card aria-labelledby="corr-diff-h" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="corr-diff-h" className="flex items-center gap-2 text-lg font-bold text-forest"><GitCompare className="size-5" aria-hidden />{t("appflow.corr.diffTitle")}</h2>
        <Badge tone={diffs.length ? "info" : "neutral"}>{t("appflow.corr.diffCount", { n: diffs.length })}</Badge>
      </div>
      {diffs.length === 0 ? <p className="text-muted">{t("appflow.corr.diffNone")}</p> : (
        <ul className="space-y-3" aria-live="polite">
          {diffs.map((d) => (
            <li key={d.fieldId} className="rounded-xl border border-line p-3">
              <p className="text-sm font-semibold">{d.label}{d.sensitive && <span className="ml-2 font-normal text-muted">({t("appflow.corr.diffSensitive")})</span>}</p>
              <dl className="mt-1 grid gap-2 text-sm sm:grid-cols-2">
                <div className="rounded-lg bg-danger-soft p-2"><dt className="text-xs font-semibold text-danger">{t("appflow.corr.diffBefore", { v: before })}</dt><dd className="break-words line-through decoration-1">{val(d.before)}</dd></div>
                <div className="rounded-lg bg-pale p-2"><dt className="text-xs font-semibold text-forest">{t("appflow.corr.diffAfter", { v: after })}</dt><dd className="break-words font-medium">{val(d.after)}</dd></div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
