"use client";
import { useMemo } from "react";
import { CircleCheck, CircleHelp, Lightbulb } from "lucide-react";
import type { ReactNode } from "react";
import { Banner, Button, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { Application, Scheme } from "@/lib/types";
import type { AuditResult } from "@/services/audit";
import { diagnoseDelay, type Finding } from "@/services/tracking-core";

function Group({ title, icon, items }: { title: string; icon: ReactNode; items: Finding[] }) {
  if (!items.length) return null;
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 font-bold">{icon}{title}</h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((f, i) => (
          <li key={i} className="flex flex-wrap items-start gap-x-2 rounded-lg bg-white p-2.5">
            <span className="min-w-0 flex-1 break-words">{f.text}</span>
            {f.href && <Button size="sm" variant="ghost" href={f.href} external={f.href.startsWith("http")}>{f.href.startsWith("http") ? "↗" : "→"}<span className="sr-only">{f.text}</span></Button>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Confirmed reasons vs plausible explanations vs unknowns, a corrective checklist and an escalation path. No approval prediction. */
export function DelayDiagnosis({ app, scheme, audit }: { app: Application; scheme: Scheme; audit: AuditResult | null }) {
  const { t, locale } = useT();
  const d = useMemo(() => diagnoseDelay({ app, scheme, audit, locale }), [app, scheme, audit, locale]);
  if (!d.applicable) return null;
  return (
    <Card className="no-print space-y-4">
      <div>
        <h2 className="text-lg font-bold text-forest">{t("applications.diag.title")}</h2>
        <p className="text-sm text-muted">{t("applications.diag.intro")}</p>
      </div>
      {d.overdue === true && <Banner tone="warn">{t("applications.diag.overdue")}</Banner>}
      <div className="grid gap-4 lg:grid-cols-3">
        <Group title={t("applications.diag.confirmed")} icon={<CircleCheck className="size-5 text-forest" aria-hidden />} items={d.confirmed} />
        <Group title={t("applications.diag.plausible")} icon={<Lightbulb className="size-5 text-warn" aria-hidden />} items={d.plausible} />
        <Group title={t("applications.diag.unknown")} icon={<CircleHelp className="size-5 text-muted" aria-hidden />} items={d.unknown} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Group title={t("applications.diag.checklist")} icon={<CircleCheck className="size-5 text-brand" aria-hidden />} items={d.checklist} />
        <Group title={t("applications.diag.escalate")} icon={<Lightbulb className="size-5 text-brand" aria-hidden />} items={d.escalation.steps} />
      </div>
    </Card>
  );
}
