"use client";
import { useMemo, useState } from "react";
import { FileCheck2, FileWarning, Paperclip, Upload } from "lucide-react";
import { Badge, Button, Card, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { currentVersion } from "@/store/documents";
import type { DocRequirement, DocumentVersion, Scheme, VaultDocument } from "@/lib/types";

interface Props {
  scheme: Scheme;
  docs: VaultDocument[];
  docRefs: Record<string, string>;
  readOnly?: boolean;
  onAttach: (requirementId: string, versionId: string | null) => void;
  onAttachAll: () => void;
}

function findAttached(docs: VaultDocument[], versionId: string | undefined): { doc: VaultDocument; version: DocumentVersion } | null {
  if (!versionId) return null;
  for (const d of docs) { const v = d.versions.find((x) => x.id === versionId); if (v) return { doc: d, version: v }; }
  return null;
}

function Row({ req, docs, ref0, readOnly, onAttach }: { req: DocRequirement; docs: VaultDocument[]; ref0: string | undefined; readOnly?: boolean; onAttach: Props["onAttach"] }) {
  const { t, tx } = useT();
  const label = tx(DOC_CATALOG[req.docType]?.label);
  const candidates = docs.filter((d) => (d.type === req.docType || req.alternatives.includes(d.type)) && d.status !== "missing");
  const [sel, setSel] = useState<string>("");
  const [now] = useState(() => Date.now());
  const att = findAttached(docs, ref0);
  const unresolved = att?.version.issues.filter((i) => !i.resolved) ?? [];
  const expired = att && (att.doc.status === "expired" || (att.doc.expiresAt !== null && new Date(att.doc.expiresAt).getTime() < now));
  return (
    <li id={`field-doc-${req.id}`} className="scroll-mt-28 space-y-2 rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-semibold">{label}</span>
        <Badge tone={req.necessity === "required" ? "brand" : "neutral"}>{t(`state.${req.necessity}`)}</Badge>
        {att ? (expired ? <Badge tone="danger">{t("doc.expired")}</Badge> : unresolved.length ? <Badge tone="warn">{t("doc.needs_attention")}</Badge> : <Badge tone="success" icon={<FileCheck2 className="size-3.5" aria-hidden />}>{t("applications.docs.attached")}</Badge>)
          : req.necessity === "optional" ? null : <Badge tone="danger" icon={<FileWarning className="size-3.5" aria-hidden />}>{t("doc.missing")}</Badge>}
      </div>
      <p className="text-sm text-muted">{tx(req.reason)}</p>
      {att ? (
        <div className="space-y-2">
          <p className="text-sm"><Paperclip className="mr-1 inline size-4" aria-hidden />{t("applications.docs.version", { v: att.version.version, file: att.version.fileName })}{att.doc.currentVersionId !== att.version.id && <span className="ml-2 text-warn">{t("applications.docs.newerExists")}</span>}</p>
          {unresolved.map((i) => <p key={i.code} className="text-sm text-warn" role="status">{tx(i.message)}</p>)}
          <p className="text-xs text-muted">{t("demo.aiNotOfficial")}</p>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              {att.doc.currentVersionId !== att.version.id && <Button size="sm" variant="soft" onClick={() => onAttach(req.id, att.doc.currentVersionId)}>{t("applications.docs.useLatest")}</Button>}
              <Button size="sm" variant="ghost" onClick={() => onAttach(req.id, null)}>{t("act.remove")}</Button>
              <Button size="sm" variant="ghost" href={`${ROUTES.documents}/${att.doc.id}`}>{t("act.view")}</Button>
            </div>
          )}
        </div>
      ) : readOnly ? null : candidates.length ? (
        <div className="flex flex-wrap items-end gap-2">
          <label className="min-w-0 flex-1 text-sm font-medium">
            <span className="sr-only">{t("applications.docs.pick", { doc: label })}</span>
            <Select value={sel} onChange={(e) => setSel(e.target.value)} aria-label={t("applications.docs.pick", { doc: label })}>
              <option value="">{t("applications.docs.pick", { doc: label })}</option>
              {candidates.map((d) => { const v = currentVersion(d); return <option key={d.id} value={v.id}>{tx(DOC_CATALOG[d.type]?.label)} · v{v.version} · {v.fileName}{d.status === "expired" ? ` (${t("doc.expired")})` : ""}</option>; })}
            </Select>
          </label>
          <Button disabled={!sel} onClick={() => { onAttach(req.id, sel); setSel(""); }} icon={<Paperclip className="size-4" aria-hidden />}>{t("applications.docs.attach")}</Button>
        </div>
      ) : (
        <div className="space-y-1.5">
          <p className="text-sm">{t("applications.docs.noneInVault")}</p>
          <Button size="sm" variant="secondary" href={ROUTES.documents} icon={<Upload className="size-4" aria-hidden />}>{t("applications.docs.upload")}</Button>
        </div>
      )}
    </li>
  );
}

/** Requirement -> exact vault document VERSION id (stored in `docRefs`). Missing documents are flagged. */
export function DocAttachPanel({ scheme, docs, docRefs, readOnly, onAttach, onAttachAll }: Props) {
  const { t } = useT();
  const attachable = useMemo(() => scheme.documents.filter((r) => !docRefs[r.id] && docs.some((d) => (d.type === r.docType || r.alternatives.includes(d.type)) && d.status !== "expired" && d.status !== "missing")), [scheme, docs, docRefs]);
  return (
    <Card id="documents" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-forest">{t("applications.docs.title")}</h2>
          <p className="text-sm text-muted">{t("applications.docs.intro")}</p>
        </div>
        {!readOnly && attachable.length > 0 && <Button variant="soft" onClick={onAttachAll}>{t("applications.docs.attachAll", { n: attachable.length })}</Button>}
      </div>
      <ul className="space-y-3">
        {scheme.documents.map((r) => <Row key={r.id} req={r} docs={docs} ref0={docRefs[r.id]} readOnly={readOnly} onAttach={onAttach} />)}
      </ul>
    </Card>
  );
}
