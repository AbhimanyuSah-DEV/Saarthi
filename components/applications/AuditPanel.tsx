"use client";
import { useState } from "react";
import { ArrowRight, Bot, CircleAlert, CircleCheck, ExternalLink, TriangleAlert } from "lucide-react";
import { Badge, Button, Card, ProgressBar } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { explainAudit, type AuditCheck, type AuditResult } from "@/services/audit";

function CheckItem({ c }: { c: AuditCheck }) {
  const { t } = useT();
  const blocking = c.severity === "blocking" && c.status === "fail";
  return (
    <li className={cn("space-y-1.5 rounded-xl border p-4", c.status === "pass" ? "border-line bg-white" : blocking ? "border-danger/40 bg-danger-soft" : "border-warn/40 bg-warn-soft")}>
      <div className="flex flex-wrap items-center gap-2">
        {c.status === "pass" ? <CircleCheck className="size-5 text-forest" aria-hidden /> : blocking ? <CircleAlert className="size-5 text-danger" aria-hidden /> : <TriangleAlert className="size-5 text-warn" aria-hidden />}
        <span className="font-semibold">{c.title}</span>
        <Badge tone="neutral">{t(`applications.audit.cat.${c.category}`)}</Badge>
        {c.status === "fail" && <Badge tone={blocking ? "danger" : "warn"}>{t(blocking ? "applications.audit.blocking" : "applications.audit.warning")}</Badge>}
      </div>
      <p className="text-sm"><span className="font-medium">{t("applications.audit.evidence")}:</span> {c.evidence}</p>
      {c.status === "fail" && c.nextStep && <p className="text-sm"><span className="font-medium">{t("applications.audit.next")}:</span> {c.nextStep}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {c.status === "fail" && c.href && <Button size="sm" variant={blocking ? "primary" : "secondary"} href={c.href} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("applications.audit.fix")}</Button>}
        {c.sourceUrl && <Button size="sm" variant="ghost" href={c.sourceUrl} external iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("applications.audit.source")}</Button>}
      </div>
    </li>
  );
}

/** Blocking vs warnings with evidence + next step. Readiness = completed applicable checks / applicable checks (NOT approval likelihood). */
export function AuditPanel({ audit }: { audit: AuditResult }) {
  const { t, locale } = useT();
  const [explain, setExplain] = useState(false);
  const items = explain ? explainAudit(audit, locale) : [];
  return (
    <div className="space-y-6">
      <Card className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-xl font-bold text-forest">{t("applications.audit.readiness", { done: audit.completed, total: audit.applicable })}</h2>
          <span className="text-2xl font-bold text-brand-strong" aria-hidden>{audit.readiness}%</span>
        </div>
        <ProgressBar value={audit.readiness} label={t("applications.audit.readinessLabel")} tone="green" />
        <p className="text-sm text-muted">{t("applications.audit.notApproval")}</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <Badge tone={audit.blocking.length ? "danger" : "success"}>{t("applications.audit.nBlocking", { n: audit.blocking.length })}</Badge>
          <Badge tone={audit.warnings.length ? "warn" : "success"}>{t("applications.audit.nWarnings", { n: audit.warnings.length })}</Badge>
        </div>
      </Card>

      <section aria-labelledby="blk" className="space-y-3">
        <h2 id="blk" className="text-lg font-bold">{t("applications.audit.blockingTitle")}</h2>
        {audit.blocking.length ? <ul className="space-y-3">{audit.blocking.map((c) => <CheckItem key={c.id} c={c} />)}</ul> : <p className="rounded-xl bg-pale p-4 text-sm text-forest">{t("applications.audit.noBlocking")}</p>}
      </section>

      <section aria-labelledby="wrn" className="space-y-3">
        <h2 id="wrn" className="text-lg font-bold">{t("applications.audit.warningsTitle")}</h2>
        {audit.warnings.length ? <ul className="space-y-3">{audit.warnings.map((c) => <CheckItem key={c.id} c={c} />)}</ul> : <p className="rounded-xl bg-pale p-4 text-sm text-forest">{t("applications.audit.noWarnings")}</p>}
      </section>

      <Card tone="peach" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><Bot className="size-5 text-brand" aria-hidden />{t("applications.audit.explainTitle")}</h2>
          <Badge tone="demo">{t("demo.ai")}</Badge>
        </div>
        <p className="text-sm">{t("applications.audit.explainIntro")}</p>
        <Button variant="secondary" onClick={() => setExplain((v) => !v)} aria-expanded={explain}>{explain ? t("applications.audit.hideExplain") : t("applications.audit.showExplain")}</Button>
        {explain && (items.length ? (
          <ul className="space-y-3" aria-live="polite">
            {items.map((e) => <li key={e.checkId} className="rounded-xl bg-white p-3 text-sm"><p>{e.explanation}</p><p className="mt-1 font-medium">{e.suggestion}</p></li>)}
          </ul>
        ) : <p className="text-sm">{t("applications.audit.nothingToExplain")}</p>)}
      </Card>

      <details className="rounded-panel border border-line bg-white p-4">
        <summary className="min-h-[var(--tap)] cursor-pointer font-semibold">{t("applications.audit.passedTitle", { n: audit.passed.length })}</summary>
        <ul className="mt-3 space-y-2">{audit.passed.map((c) => <CheckItem key={c.id} c={c} />)}</ul>
      </details>
      <p className="text-xs text-muted">{t("disclaimer.eligibility")}</p>
    </div>
  );
}
