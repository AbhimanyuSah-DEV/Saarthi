"use client";
import Link from "next/link";
import { FileImage, FileText, RotateCw, ShieldX, TriangleAlert, X } from "lucide-react";
import { Badge, Button, ProgressBar, Spinner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { formatBytes } from "@/lib/utils";
import type { FileProgress } from "@/services/documents";
import { DocStatusBadge } from "./badges";

/** Per-file progress with visible stage text, retry for transient failures, plain-language rejection reasons. */
export function FileQueue({ rows, onRetry, onRemove }: { rows: FileProgress[]; onRetry: (id: string) => void; onRemove: (id: string) => void }) {
  const { t, tx } = useT();
  if (!rows.length) return null;
  return (
    <ul className="space-y-3" aria-label={t("documents.queue.label")}>
      {rows.map((r) => {
        const isPdf = r.name.toLowerCase().includes(".pdf");
        const Icon = isPdf ? FileText : FileImage;
        const busy = r.state === "running" || r.state === "queued";
        return (
          <li key={r.itemId} className="rounded-xl border border-line bg-white p-3 sm:p-4">
            <div className="flex flex-wrap items-start gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-peach text-brand-strong"><Icon className="size-5" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="break-all font-semibold">{r.name}</p>
                <p className="text-sm text-muted">
                  {r.pages > 1 && <>{t("documents.queue.pages", { n: r.pages })} · </>}{r.size > 0 && formatBytes(r.size)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {r.state === "done" && r.result && (
                  <>
                    <Badge tone="success">{t("documents.queue.added")}</Badge>
                    <DocStatusBadge status={r.result.status} />
                  </>
                )}
                {r.state === "failed" && <Badge tone="warn" icon={<TriangleAlert className="size-3.5" aria-hidden />}>{t("documents.queue.failed")}</Badge>}
                {r.state === "rejected" && <Badge tone="danger" icon={<ShieldX className="size-3.5" aria-hidden />}>{t("documents.queue.rejected")}</Badge>}
                {busy && <Badge tone="neutral">{r.state === "queued" ? t("documents.queue.waiting") : t("documents.queue.working")}</Badge>}
              </div>
            </div>

            {busy && (
              <div className="mt-3">
                <p className="mb-1.5 flex items-center gap-2 text-sm font-medium" aria-live="polite">
                  {r.state === "running" && <Spinner className="size-4 text-brand" />}
                  {r.state === "running" ? t(`documents.stage.${r.stage}`) : t("documents.queue.waiting")}
                </p>
                <ProgressBar value={r.percent} label={`${r.name}: ${t(`documents.stage.${r.stage}`)}`} />
              </div>
            )}

            {r.state === "done" && r.result && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                <p>
                  <span className="font-semibold">{tx(DOC_CATALOG[r.result.docType].label)}</span>
                  {" · "}
                  {r.result.issues.length ? t("documents.queue.checks", { n: r.result.issues.length }) : t("documents.queue.noChecks")}
                </p>
                <Link href={`/documents/${r.result.docId}`} className="inline-flex min-h-[var(--tap)] items-center font-semibold text-brand-strong underline-offset-2 hover:underline">{t("documents.queue.reviewIt")}</Link>
              </div>
            )}

            {r.state === "failed" && r.error && (
              <div className="mt-3 rounded-lg bg-warn-soft p-3 text-sm text-warn">
                <p className="font-semibold">{r.error.simulated ? t("documents.err.drop") : t("documents.err.processing")}</p>
                <p className="mt-0.5">{t("documents.err.keepData")}</p>
                <div className="mt-2"><Button size="sm" variant="secondary" icon={<RotateCw className="size-4" aria-hidden />} onClick={() => onRetry(r.itemId)}>{t("act.retry")}</Button></div>
              </div>
            )}

            {r.state === "rejected" && r.error && (
              <div className="mt-3 rounded-lg bg-danger-soft p-3 text-sm text-danger" role="alert">
                <p className="font-semibold">{t(`documents.reject.${r.error.code}`)}</p>
                <div className="mt-2"><Button size="sm" variant="secondary" icon={<X className="size-4" aria-hidden />} onClick={() => onRemove(r.itemId)}>{t("act.remove")}</Button></div>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
