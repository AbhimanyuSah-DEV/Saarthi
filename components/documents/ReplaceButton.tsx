"use client";
import { useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { ACCEPT_ATTR } from "@/lib/doc-limits";
import { replaceDocument, type FileProgress } from "@/services/documents";

/** Re-upload / replace = a NEW VERSION of the same vault document (history is kept). */
export function ReplaceButton({ docId, userId, subjectId, label, variant = "secondary", size, onDone }: {
  docId: string; userId: string; subjectId: string; label?: string; variant?: "secondary" | "soft" | "ghost"; size?: "sm" | "md"; onDone?: (p: FileProgress) => void;
}) {
  const { t } = useT();
  const ref = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<string | null>(null);
  const run = async (file: File | undefined) => {
    if (!file) return;
    setStage(t("documents.stage.quarantine"));
    const p = await replaceDocument(docId, [file], {
      ownerId: userId, subjectId, simulateDrop: false,
      onProgress: (x) => setStage(x.state === "running" ? t(`documents.stage.${x.stage}`) : null),
    });
    setStage(null);
    if (p.state === "done") toast({ tone: "success", text: t("documents.toast.replaced") });
    else toast({ tone: "error", text: p.error ? t(`documents.reject.${p.error.code}`) : t("documents.err.processing") });
    onDone?.(p);
  };
  return (
    <span className="inline-flex flex-col items-start gap-1">
      <input ref={ref} type="file" accept={ACCEPT_ATTR} className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; void run(f); }} />
      <Button variant={variant} size={size} loading={stage !== null} icon={<RefreshCw className="size-4" aria-hidden />} onClick={() => ref.current?.click()}>
        {label ?? t("act.replace")}
      </Button>
      {stage && <span className="text-xs text-muted" aria-live="polite">{stage}</span>}
    </span>
  );
}
