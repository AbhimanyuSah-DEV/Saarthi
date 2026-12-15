"use client";
import { Modal } from "@/components/ui";
import { Banner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { getPreviews } from "@/services/documents";
import { DOC_CATALOG } from "@/data/documents.catalog";
import type { VaultDocument } from "@/lib/types";

/** In-session preview only: file bytes are never stored, so after a reload only the (masked) details remain. */
export function PreviewModal({ doc, open, onClose }: { doc: VaultDocument | null; open: boolean; onClose: () => void }) {
  const { t, tx } = useT();
  if (!doc) return null;
  const v = doc.versions.find((x) => x.id === doc.currentVersionId) ?? doc.versions[doc.versions.length - 1];
  const files = open ? getPreviews(v.id) : [];
  return (
    <Modal open={open} onClose={onClose} title={tx(DOC_CATALOG[doc.type].label)} closeLabel={t("act.close")} className="sm:max-w-2xl">
      {files.length === 0 ? (
        <div className="space-y-3">
          <Banner tone="info">{t("documents.preview.none")}</Banner>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            {v.extraction.filter((f) => f.value).map((f) => (
              <div key={f.key} className="rounded-lg bg-peach p-2">
                <dt className="text-muted">{t(`documents.field.${f.key}`)}</dt>
                <dd className="break-words font-semibold">{f.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div className="space-y-4">
          {files.map((f, i) =>
            f.mime === "application/pdf" || f.name.toLowerCase().endsWith(".pdf") ? (
              <iframe key={f.url} src={f.url} title={f.name} className="h-[60vh] w-full rounded-lg border border-line" />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={f.url} src={f.url} alt={t("documents.preview.alt", { name: f.name, n: i + 1 })} className="max-h-[60vh] w-full rounded-lg border border-line object-contain" />
            ),
          )}
          <p className="text-xs text-muted">{t("documents.preview.note")}</p>
        </div>
      )}
    </Modal>
  );
}
