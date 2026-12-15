"use client";
import { useMemo } from "react";
import { ExternalLink, FolderOpen } from "lucide-react";
import { Badge, Button, Card } from "@/components/ui";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { buildChecklist, type ChecklistItem } from "@/lib/eligibility/documents";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { Scheme } from "@/lib/types";
import { useDocuments } from "@/store/documents";
import { seedText } from "./seedText";
import type { MatchContext } from "./useMatches";

const NECESSITY_TONE = { required: "brand", optional: "neutral", conditional: "info" } as const;

function stateBadge(state: ChecklistItem["state"], t: (k: string) => string) {
  if (state === "present") return <Badge tone="success">{t("schemes.docPresent")}</Badge>;
  if (state === "needs_attention") return <Badge tone="warn">{t("doc.needs_attention")}</Badge>;
  if (state === "expired") return <Badge tone="danger">{t("doc.expired")}</Badge>;
  return <Badge tone="neutral" icon={<FolderOpen className="size-3.5" aria-hidden />}>{t("doc.missing")}</Badge>;
}

export function DocumentsTab({ scheme, ctx }: { scheme: Scheme; ctx: MatchContext }) {
  const { t, tx, locale } = useT();
  const vaultAll = useDocuments((s) => s.docs);
  const loggedIn = ctx.hydrated && !!ctx.user;
  const items = useMemo(() => {
    const vault = loggedIn ? vaultAll.filter((d) => d.ownerId === ctx.profile?.id) : [];
    return buildChecklist([scheme], vault);
  }, [scheme, vaultAll, loggedIn, ctx.profile?.id]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{t("schemes.docsIntro")}</p>
      <ul className="space-y-3">
        {items.map((it) => {
          const cat = DOC_CATALOG[it.docType];
          return (
            <li key={it.docType} className="rounded-xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h3 className="text-base font-bold text-forest">{tx(cat.label)}</h3>
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={NECESSITY_TONE[it.necessity]}>{t(`state.${it.necessity}`)}</Badge>
                  {loggedIn && stateBadge(it.state, t)}
                </div>
              </div>
              {it.requirements.map((r) => (
                <div key={r.requirementId} className="mt-1.5 text-sm">
                  <p className="text-ink">{seedText(r.reason, locale)}</p>
                  {r.conditionText && <p className="text-muted">{seedText(r.conditionText, locale)}</p>}
                </div>
              ))}
              {it.alternatives.length > 0 && (
                <p className="mt-2 text-sm"><span className="font-semibold">{t("schemes.alternatives")}:</span> {it.alternatives.map((a) => tx(DOC_CATALOG[a].label)).join(", ")}
                  {it.viaAlternative && <span className="text-muted"> ({t("schemes.viaAlternative")})</span>}</p>
              )}
              <p className="mt-2 text-sm"><span className="font-semibold">{t("schemes.howToGet")}:</span> {tx(cat.howToGet)}</p>
              {cat.centre && <p className="text-sm text-muted">{t("schemes.where")}: {tx(cat.centre)}</p>}
              {cat.officialUrl && (
                <a href={cat.officialUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[var(--tap)] items-center gap-1 text-sm font-semibold text-info underline">
                  {t("act.officialSite")}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">{t("schemes.opensNewTab")}</span>
                </a>
              )}
            </li>
          );
        })}
      </ul>
      {loggedIn ? (
        <Card tone="peach" className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium">{t("schemes.vaultHint")}</p>
          <Button href={ROUTES.documents} variant="secondary" size="sm">{t("nav.documents")}</Button>
        </Card>
      ) : <p className="text-sm text-muted">{t("schemes.docsAnon")}</p>}
    </div>
  );
}
