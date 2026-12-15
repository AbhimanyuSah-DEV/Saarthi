"use client";
import { useState } from "react";
import { Download, Eye, FileText, Pencil, Trash2 } from "lucide-react";
import { Badge, Button, Card, DemoTag, Modal } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { currentVersion } from "@/store/documents";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { expiryState } from "@/lib/doc-analysis";
import { formatBytes, formatDate } from "@/lib/utils";
import type { VaultDocument } from "@/lib/types";
import { auditView, deleteDocument, downloadVersion } from "@/services/documents";
import { DocStatusBadge } from "./badges";
import { PreviewModal } from "./PreviewModal";
import { ReplaceButton } from "./ReplaceButton";
import { VersionHistory } from "./VersionHistory";

/** Vault card: type, upload date, validity (only if the document states one), status, source, and the document actions. */
export function DocCard({ doc, usedBy, userId, subjectId }: { doc: VaultDocument; usedBy: string[]; userId: string; subjectId: string }) {
  const { t, tx, locale } = useT();
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const v = currentVersion(doc);
  const label = tx(DOC_CATALOG[doc.type].label);
  const es = expiryState(doc.expiresAt);
  const status = es === "expired" ? "expired" : doc.status;
  const openIssues = v.issues.filter((i) => !i.resolved).length;
  const validity =
    es === "none" ? t("documents.validity.none")
    : es === "expired" ? t("documents.validity.expired", { date: formatDate(doc.expiresAt, locale) })
    : es === "expiring" ? t("documents.validity.expiring", { date: formatDate(doc.expiresAt, locale) })
    : t("documents.validity.valid", { date: formatDate(doc.expiresAt, locale) });

  const view = () => { auditView(userId, doc.id); setPreview(true); };
  const download = () => {
    const kind = downloadVersion(userId, doc, v, locale);
    toast({ tone: "info", text: kind === "original" ? t("documents.toast.downloaded") : t("documents.toast.downloadedRecord") });
  };
  const del = () => {
    deleteDocument(userId, subjectId, doc.id);
    setConfirm(false);
    toast({ tone: "success", text: t("documents.toast.deleted") });
  };

  return (
    <Card className="flex flex-col gap-3 p-4 md:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-peach text-brand-strong"><FileText className="size-6" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold leading-tight">{label}</h3>
          <p className="break-all text-sm text-muted">{v.fileName}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <DocStatusBadge status={status} />
          {doc.source === "demo" && <DemoTag />}
        </div>
      </div>

      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted">{t("documents.card.uploaded")}: </dt><dd className="inline font-medium">{formatDate(doc.createdAt, locale)}</dd></div>
        <div><dt className="inline text-muted">{t("documents.card.validity")}: </dt><dd className="inline font-medium">{validity}</dd></div>
        <div><dt className="inline text-muted">{t("documents.card.source")}: </dt><dd className="inline font-medium">{t(`documents.source.${doc.source}`)}</dd></div>
        <div><dt className="inline text-muted">{t("documents.card.size")}: </dt><dd className="inline font-medium">{formatBytes(v.size)}{v.pages && v.pages > 1 ? ` · ${t("documents.queue.pages", { n: v.pages })}` : ""}</dd></div>
      </dl>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {v.reviewStatus === "pending" && <Badge tone="info">{t("documents.card.pendingReview")}</Badge>}
        {openIssues > 0 && <Badge tone="warn">{t("documents.card.openIssues", { n: openIssues })}</Badge>}
        {usedBy.length > 0 && <span className="text-muted">{t("documents.card.usedFor", { list: usedBy.slice(0, 3).join(", ") + (usedBy.length > 3 ? ` +${usedBy.length - 3}` : "") })}</span>}
      </div>
      <p className="text-xs text-muted">{t("demo.aiNotOfficial")}</p>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" href={`/documents/${doc.id}`} icon={<Pencil className="size-4" aria-hidden />}>{v.reviewStatus === "pending" ? t("documents.card.review") : t("documents.card.details")}</Button>
        <Button size="sm" variant="secondary" icon={<Eye className="size-4" aria-hidden />} onClick={view}>{t("act.view")}</Button>
        <Button size="sm" variant="secondary" icon={<Download className="size-4" aria-hidden />} onClick={download}>{t("act.download")}</Button>
        <ReplaceButton docId={doc.id} userId={userId} subjectId={subjectId} size="sm" />
        <Button size="sm" variant="ghost" className="text-danger" icon={<Trash2 className="size-4" aria-hidden />} onClick={() => setConfirm(true)}>{t("act.delete")}</Button>
      </div>

      {doc.versions.length > 1 && (
        <details className="rounded-lg bg-[#faf7f2] p-2">
          <summary className="min-h-[var(--tap)] cursor-pointer py-2 text-sm font-semibold">{t("documents.versions.show", { n: doc.versions.length })}</summary>
          <div className="mt-2"><VersionHistory doc={doc} /></div>
        </details>
      )}

      <PreviewModal doc={doc} open={preview} onClose={() => setPreview(false)} />
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("documents.delete.title")} closeLabel={t("act.close")}
        footer={<><Button variant="secondary" onClick={() => setConfirm(false)}>{t("act.cancel")}</Button><Button variant="danger" onClick={del}>{t("documents.delete.confirm")}</Button></>}>
        <p>{t("documents.delete.body", { type: label })}</p>
        {usedBy.length > 0 && <p className="mt-2 rounded-lg bg-warn-soft p-3 text-sm text-warn">{t("documents.delete.usedWarn", { list: usedBy.join(", ") })}</p>}
        <p className="mt-2 text-sm text-muted">{t("documents.delete.versions", { n: doc.versions.length })}</p>
      </Modal>
    </Card>
  );
}
