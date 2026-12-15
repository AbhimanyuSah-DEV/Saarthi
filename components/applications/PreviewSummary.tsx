"use client";
import { Bot, FileScan, PencilLine, UserCheck } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { lt } from "@/lib/utils";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { displayValue, isEmpty, visibleFields } from "@/services/form-core";
import type { Application, Locale, ApplicationVersion, DocumentVersion, FormSchema, Scheme, VaultDocument } from "@/lib/types";

const PROV: Record<string, { key: string; icon: ReactNode }> = {
  "self-reported": { key: "applications.prov.profile", icon: <UserCheck className="size-3.5" aria-hidden /> },
  reviewed: { key: "applications.prov.reviewed", icon: <UserCheck className="size-3.5" aria-hidden /> },
  extracted: { key: "applications.prov.extracted", icon: <FileScan className="size-3.5" aria-hidden /> },
  "ai-proposed": { key: "applications.prov.ai", icon: <Bot className="size-3.5" aria-hidden /> },
  manual: { key: "applications.prov.manual", icon: <PencilLine className="size-3.5" aria-hidden /> },
};

function findVersion(docs: VaultDocument[], versionId: string): { doc: VaultDocument; version: DocumentVersion } | null {
  for (const d of docs) { const v = d.versions.find((x) => x.id === versionId); if (v) return { doc: d, version: v }; }
  return null;
}

interface Props { app: Application; scheme: Scheme; schema: FormSchema; version: ApplicationVersion; docs: VaultDocument[] }

/** Full read-only summary: every visible field with its source, sensitive values masked, attached documents by exact version. */
export function PreviewSummary({ app, scheme, schema, version, docs }: Props) {
  const { t, tx, locale } = useT();
  const fields = visibleFields(schema, version.form);
  return (
    <div className="space-y-5">
      <Card className="space-y-2">
        <h2 className="text-lg font-bold text-forest">{t("applications.preview.about")}</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div><dt className="text-muted">{t("applications.preview.scheme")}</dt><dd className="font-medium">{tx(scheme.title)}</dd></div>
          <div><dt className="text-muted">{t("applications.preview.authority")}</dt><dd className="font-medium">{tx(schema.recipientAuthority)}</dd></div>
          <div><dt className="text-muted">{t("applications.preview.appId")}</dt><dd className="break-all font-medium">{app.id}</dd></div>
          <div><dt className="text-muted">{t("applications.preview.version")}</dt><dd className="font-medium">{version.version}{version.reason === "correction" ? ` (${t("applications.preview.correction")})` : ""}</dd></div>
        </dl>
      </Card>

      {schema.sections.map((sec) => {
        const rows = fields.filter((f) => f.section === sec.id);
        if (!rows.length) return null;
        return (
          <Card key={sec.id} className="space-y-3">
            <h2 className="text-lg font-bold text-forest">{tx(sec.title)}</h2>
            <dl className="divide-y divide-line">
              {rows.map((f) => {
                const raw = version.form[f.id];
                const empty = isEmpty(raw) && raw !== false;
                const p = PROV[version.fieldProvenance[f.id] ?? ""];
                return (
                  <div key={f.id} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
                    <dt className="text-sm text-muted">{tx(f.label)}</dt>
                    <dd className="min-w-0">
                      <span className="break-words font-medium">{empty ? <span className="text-muted">{f.required ? t("applications.preview.empty") : t("applications.preview.notProvided")}</span> : displayValue(f, raw, locale)}</span>
                      {!empty && p && <span className="mt-1 block"><Badge tone="neutral" icon={p.icon}>{t(p.key)}</Badge></span>}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </Card>
        );
      })}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-forest">{t("applications.preview.docs")}</h2>
        <ul className="divide-y divide-line">
          {scheme.documents.map((r) => {
            const label = tx(DOC_CATALOG[r.docType]?.label) || r.docType;
            const hit = version.docRefs[r.id] ? findVersion(docs, version.docRefs[r.id]) : null;
            return (
              <li key={r.id} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-4">
                <span className="text-sm text-muted">{label} <span className="text-xs">({t(`state.${r.necessity}`)})</span></span>
                <span className="min-w-0 break-words">
                  {hit ? <><span className="font-medium">{t("applications.docs.version", { v: hit.version.version, file: hit.version.fileName })}</span><span className="mt-1 block text-xs text-muted">{t("demo.aiNotOfficial")}</span></>
                    : <span className="text-muted">{r.necessity === "required" ? t("applications.preview.docMissing") : t("applications.preview.notProvided")}</span>}
                </span>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

/** Plain text for read-aloud. Sensitive values are NEVER included. */
export function summaryForSpeech(opts: { schema: FormSchema; version: ApplicationVersion; scheme: Scheme; locale: Locale; intro: string; hidden: string; empty: string }): string {
  const { schema, version, scheme, locale } = opts;
  const parts: string[] = [`${opts.intro} ${lt(scheme.title, locale)}.`];
  for (const f of visibleFields(schema, version.form)) {
    const raw = version.form[f.id];
    const empty = isEmpty(raw) && raw !== false;
    const val = f.sensitive ? opts.hidden : empty ? opts.empty : displayValue(f, raw, locale);
    parts.push(`${lt(f.label, locale)}: ${val}.`);
  }
  return parts.join(" ");
}
