"use client";
import Link from "next/link";
import { Hourglass } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { DelayDiagnosis, Finding } from "@/services/tracking-core";

function List({ title, items }: { title: string; items: Finding[] }) {
  if (!items.length) return null;
  return (
    <div>
      <h3 className="text-sm font-bold text-forest">{title}</h3>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {items.map((f, i) => <li key={i}>{f.href ? <Link href={f.href} className="font-medium text-brand-strong underline">{f.text}</Link> : f.text}</li>)}
      </ul>
    </div>
  );
}

/** Delay diagnosis: confirmed facts vs plausible (unconfirmed) vs unknown. Never predicts an outcome or invents a reason. */
export function DelayCard({ d }: { d: DelayDiagnosis }) {
  const { t } = useT();
  const state = d.elapsedDays === null ? null
    : d.expectedDays === null ? t("appflow.delay.noTimeline", { days: d.elapsedDays })
    : d.overdue ? t("appflow.delay.over", { days: d.elapsedDays, expected: d.expectedDays })
    : t("appflow.delay.within", { days: d.elapsedDays, expected: d.expectedDays });
  return (
    <Card className="space-y-4" aria-labelledby="delay-h">
      <h2 id="delay-h" className="flex items-center gap-2 text-lg font-bold text-forest"><Hourglass className="size-5" aria-hidden />{t("appflow.delay.title")}</h2>
      {!d.applicable ? <p className="text-muted">{t("appflow.delay.na")}</p> : (
        <>
          {state && <Badge tone={d.overdue ? "warn" : "info"}>{state}</Badge>}
          <List title={t("appflow.delay.confirmed")} items={d.confirmed} />
          <List title={t("appflow.delay.plausible")} items={d.plausible} />
          <List title={t("appflow.delay.unknown")} items={d.unknown} />
          <List title={t("appflow.delay.checklist")} items={d.checklist} />
          <List title={t("appflow.delay.escalate")} items={d.escalation.steps} />
        </>
      )}
    </Card>
  );
}
