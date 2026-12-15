"use client";
import { useRef, useState } from "react";
import { FileUp } from "lucide-react";
import { Banner } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { DocsView, PanelShell, ReadBoundary } from "@/components/access/panels";
import { useScopedRead } from "@/components/access/shared";
import { useT } from "@/lib/i18n/useT";
import { MAX_FILE_BYTES } from "@/lib/doc-limits";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { listDocuments, uploadDocuments } from "@/services/access";
import type { FileProgress } from "@/services/documents";
import { useSession } from "@/store/session";
import { denyKey } from "@/components/access/shared";

/** Lists document metadata and adds files for the citizen through the shared documents pipeline. */
export function DocsPanel({ grantId }: { grantId: string }) {
  const { t, tx } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listDocuments, grantId, user, true);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<FileProgress[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onPick = async (files: FileList | null) => {
    if (!user || !files || files.length === 0) return;
    setBusy(true); setError(null); setRows([]);
    try {
      const res = await uploadDocuments(grantId, user, [...files], (p) => setRows((cur) => [...cur.filter((x) => x.itemId !== p.itemId), p]));
      if (!res.ok) setError(res.reason === "no_owner" ? t("state.error") : t(denyKey(res.reason)));
      else setRows(res.data.results.filter(Boolean));
      reload();
    } catch { setError(t("state.error")); }
    finally { setBusy(false); if (input.current) input.current.value = ""; }
  };

  return (
    <PanelShell title={t("access.docs.title")} hint={t("operator.docs.hint")}
      action={<>
        <input ref={input} type="file" multiple accept="application/pdf,image/jpeg,image/png" className="sr-only" id="op-upload" onChange={(e) => void onPick(e.target.files)} aria-label={t("operator.docs.pick")} />
        <Button loading={busy} icon={<FileUp className="size-4" aria-hidden />} onClick={() => input.current?.click()}>{t("operator.docs.pick")}</Button>
      </>}>
      <p className="text-sm text-muted">{t("operator.docs.limits", { mb: Math.round(MAX_FILE_BYTES / 1_048_576) })}</p>
      {error && <Banner tone="danger">{error}</Banner>}
      {rows.length > 0 && (
        <ul className="space-y-1.5" aria-live="polite">
          {rows.map((r) => (
            <li key={r.itemId} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2 text-sm">
              <span className="min-w-0 truncate font-medium">{r.name}</span>
              <span className="text-muted">
                {r.state === "done" && r.result ? `${t("operator.docs.added")}: ${tx(DOC_CATALOG[r.result.docType].label)}` : r.state === "rejected" || r.state === "failed" ? t("operator.docs.rejected", { code: r.error?.code ?? "" }) : `${r.percent}%`}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Banner tone="warn">{t("operator.docs.review")}</Banner>
      <ReadBoundary state={state} reload={reload}>{(d) => <DocsView docs={d} />}</ReadBoundary>
    </PanelShell>
  );
}
