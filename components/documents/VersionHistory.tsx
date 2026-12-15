"use client";
import { History } from "lucide-react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { formatBytes, formatDateTime } from "@/lib/utils";
import type { VaultDocument } from "@/lib/types";

/** Every replace creates a new version; older versions stay in the history (applications reference an exact version). */
export function VersionHistory({ doc }: { doc: VaultDocument }) {
  const { t, locale } = useT();
  const versions = [...doc.versions].sort((a, b) => b.version - a.version);
  return (
    <ol className="space-y-2" aria-label={t("documents.versions.label")}>
      {versions.map((v) => (
        <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-line bg-white p-3 text-sm">
          <History className="size-4 shrink-0 text-muted" aria-hidden />
          <span className="font-semibold">{t("documents.versions.v", { n: v.version })}</span>
          {v.id === doc.currentVersionId && <Badge tone="success">{t("documents.versions.current")}</Badge>}
          <span className="min-w-0 break-all text-muted">{v.fileName}</span>
          <span className="text-muted">{formatBytes(v.size)} · {formatDateTime(v.createdAt, locale)}</span>
          <span className="text-muted">{v.reviewStatus === "reviewed" ? t("doc.reviewed") : t("documents.versions.pending")}</span>
        </li>
      ))}
    </ol>
  );
}
