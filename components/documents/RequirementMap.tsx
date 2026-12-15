"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { DOC_CATALOG } from "@/data/documents.catalog";
import type { VaultDocument } from "@/lib/types";
import { getDocumentForRequirement } from "@/services/documents";
import type { RelevantScheme } from "./useVault";
import { DocStatusBadge, NecessityBadge } from "./badges";

/** Requirement -> document map: which vault document currently satisfies which scheme requirement (one document, many requirements). */
export function RequirementMap({ schemes, docs, subjectId }: { schemes: RelevantScheme[]; docs: VaultDocument[]; subjectId: string }) {
  const { t, tx } = useT();
  if (!schemes.length) return null;
  return (
    <section aria-labelledby="map-h" className="space-y-3">
      <div>
        <h2 id="map-h" className="text-xl font-bold text-forest md:text-2xl">{t("documents.map.title")}</h2>
        <p className="mt-1 text-muted">{t("documents.map.sub")}</p>
      </div>
      <div className="space-y-2">
        {schemes.map(({ scheme, result }) => (
          <details key={scheme.id} className="rounded-xl border border-line bg-white">
            <summary className="flex min-h-[var(--tap)] cursor-pointer flex-wrap items-center gap-2 p-3 font-semibold sm:px-4">
              <span className="min-w-0 flex-1">{tx(scheme.title)}</span>
              <Badge tone={result.overall === "APPEARS_TO_MATCH" ? "success" : "info"}>{result.overall === "APPEARS_TO_MATCH" ? t("match.appears") : t("match.needsInfo")}</Badge>
            </summary>
            <Card tone="plain" className="space-y-2 border-t border-line p-3 sm:p-4">
              {scheme.documents.map((req) => {
                const hit = getDocumentForRequirement(req, docs, subjectId);
                return (
                  <div key={req.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <span className="min-w-0 flex-1 font-medium">{tx(DOC_CATALOG[req.docType].label)}</span>
                    <NecessityBadge necessity={req.necessity} />
                    <ArrowRight className="size-4 text-muted" aria-hidden />
                    {hit ? (
                      <span className="flex flex-wrap items-center gap-2">
                        <Link href={`/documents/${hit.doc.id}`} className="font-semibold text-brand-strong underline-offset-2 hover:underline">
                          {tx(DOC_CATALOG[hit.doc.type].label)}{hit.viaAlternative ? ` (${t("documents.map.alt")})` : ""}
                        </Link>
                        <DocStatusBadge status={hit.doc.status} />
                      </span>
                    ) : <DocStatusBadge status="missing" />}
                  </div>
                );
              })}
            </Card>
          </details>
        ))}
      </div>
    </section>
  );
}
