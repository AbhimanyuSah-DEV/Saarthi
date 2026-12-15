"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink, Layers } from "lucide-react";
import { Banner, Button, Card, ProgressBar } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { cn } from "@/lib/utils";
import { ROUTES } from "@/lib/routes";
import type { ChecklistItem } from "@/lib/eligibility/documents";
import type { RelevantScheme } from "./useVault";
import { ChecklistStateBadge, NecessityBadge } from "./badges";

const EASY_LIMIT = 6;

/**
 * Consolidated, personalised checklist: union + dedupe across schemes that "appear to match" or "need more information".
 * One document can satisfy several requirements. Document readiness is separate from eligibility.
 */
export function ChecklistPanel({ items, schemes, progress, defaultOpenRequired = false }: {
  items: ChecklistItem[];
  schemes: RelevantScheme[];
  progress: { required: number; ready: number; uploadedAny: number; total: number };
  defaultOpenRequired?: boolean;
}) {
  const { t } = useT();
  const easy = useSession((s) => s.uiMode) === "easy";
  const [showAll, setShowAll] = useState(false);
  const byScheme = useMemo(() => new Map(schemes.map((x) => [x.scheme.id, x])), [schemes]);
  const limit = easy && !showAll ? items.filter((i) => i.necessity === "required").slice(0, EASY_LIMIT) : null;
  const shown = limit ?? items;
  const pct = progress.required ? (progress.ready / progress.required) * 100 : items.length ? (progress.uploadedAny / items.length) * 100 : 0;

  if (!items.length) {
    return (
      <Card>
        <h2 className="text-lg font-bold">{t("documents.checklist.title")}</h2>
        <p className="mt-2 text-muted">{t("documents.checklist.empty")}</p>
        <div className="mt-4"><Button href={ROUTES.onboarding} variant="soft">{t("documents.checklist.emptyCta")}</Button></div>
      </Card>
    );
  }
  return (
    <Card aria-labelledby="doc-checklist-h">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="doc-checklist-h" className="text-xl font-bold text-forest md:text-2xl">{t("documents.checklist.title")}</h2>
          <p className="mt-1 text-muted">{t("documents.checklist.sub", { n: items.length, m: schemes.length })}</p>
        </div>
        <div className="min-w-48 flex-1 sm:flex-none sm:text-right">
          <p className="text-sm font-semibold">{t("documents.checklist.progress", { ready: progress.ready, required: progress.required })}</p>
          <ProgressBar value={pct} label={t("documents.checklist.progressLabel")} tone="green" className="mt-1.5" />
        </div>
      </div>
      <p className="mt-3 rounded-xl bg-peach p-3 text-sm text-ink">{t("documents.checklist.note")}</p>
      <ul className="mt-4 space-y-3">
        {shown.map((item) => (
          <ChecklistRow key={item.docType} item={item} byScheme={byScheme} openByDefault={defaultOpenRequired && item.necessity === "required" && item.state === "missing"} />
        ))}
      </ul>
      {limit && items.length > limit.length && (
        <div className="mt-4"><Button variant="secondary" onClick={() => setShowAll(true)}>{t("documents.checklist.showAll", { n: items.length })}</Button></div>
      )}
    </Card>
  );
}

function ChecklistRow({ item, byScheme, openByDefault }: { item: ChecklistItem; byScheme: Map<string, RelevantScheme>; openByDefault: boolean }) {
  const { t, tx } = useT();
  const label = tx(DOC_CATALOG[item.docType].label);
  const schemeIds = [...new Set(item.requirements.map((r) => r.schemeId))];
  const n = item.requirements.length;
  return (
    <li>
      <details className="group rounded-xl border border-line bg-white open:border-[#e5d3c2]" open={openByDefault}>
        <summary className="flex min-h-[var(--tap)] cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-2 p-3 sm:p-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1">
            <span className="block text-base font-semibold">{label}</span>
            {n > 1 && (
              <span className="mt-0.5 flex items-center gap-1.5 text-sm text-forest">
                <Layers className="size-4 shrink-0" aria-hidden />{t("documents.checklist.covers", { n, m: schemeIds.length })}
              </span>
            )}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <NecessityBadge necessity={item.necessity} />
            <ChecklistStateBadge state={item.state} />
          </span>
          <ChevronDown className="size-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
          <span className="sr-only">{t("documents.checklist.details")}</span>
        </summary>
        <div className="space-y-3 border-t border-line p-3 text-sm sm:p-4">
          <ul className="space-y-2">
            {item.requirements.map((r) => {
              const sc = byScheme.get(r.schemeId);
              if (!sc) return null;
              return (
                <li key={r.requirementId} className="flex flex-wrap items-start gap-x-2 gap-y-1">
                  <NecessityBadge necessity={r.necessity} />
                  <span className="min-w-0 flex-1">
                    <Link href={ROUTES.scheme(r.schemeId)} className="font-semibold text-brand-strong underline-offset-2 hover:underline">{tx(sc.scheme.title)}</Link>
                    <span className="text-muted"> · {tx(r.reason)}</span>
                    {r.necessity === "conditional" && r.conditionText && <span className="block text-muted">{t("documents.checklist.when")} {tx(r.conditionText)}</span>}
                    <a href={sc.scheme.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-muted underline-offset-2 hover:underline">
                      {t("documents.checklist.source")} <ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">{t("documents.opensNew")}</span>
                    </a>
                  </span>
                </li>
              );
            })}
          </ul>
          {item.alternatives.length > 0 && (
            <p><span className="font-semibold">{t("documents.checklist.alternatives")}</span> {item.alternatives.map((a) => tx(DOC_CATALOG[a].label)).join(", ")}</p>
          )}
          {item.satisfiedBy && (
            <p className={cn("rounded-lg bg-pale p-2 text-forest", item.state !== "present" && "bg-warn-soft text-warn")}>
              {item.viaAlternative
                ? t("documents.checklist.viaAlt", { type: tx(DOC_CATALOG[item.satisfiedBy.type].label) })
                : t("documents.checklist.have")}{" "}
              <Link href={`/documents/${item.satisfiedBy.id}`} className="font-semibold underline">{t("act.view")}</Link>
            </p>
          )}
        </div>
      </details>
    </li>
  );
}

/** Shows the "unverified scheme data" caveat once under the checklist. */
export function ChecklistCaveat() {
  const { t } = useT();
  return <Banner tone="info" className="mt-3">{t("documents.checklist.caveat")} {t("demo.unverified")}</Banner>;
}
