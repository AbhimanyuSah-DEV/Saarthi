"use client";
import { FlaskConical, Printer, ReceiptText } from "lucide-react";
import { Badge, Button, Card, DemoTag } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { formatDateTime } from "@/lib/utils";
import type { Application, Submission } from "@/lib/types";
import { shortHash } from "@/services/applications";

/** Receipt for a CONFIRMED submission. Sandbox receipts are DEMO; handoff references are "reported by you", never verified. */
export function Receipt({ app, sub, schemeTitle }: { app: Application; sub: Submission; schemeTitle: string }) {
  const { t, locale } = useT();
  const sandbox = sub.mode === "sandbox";
  const consent = app.consents.find((c) => c.versionId === sub.versionId && c.snapshotHash);
  return (
    <Card tone={sandbox ? "peach" : "pale"} className="space-y-3" aria-labelledby={`rc-${sub.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`rc-${sub.id}`} className="flex items-center gap-2 text-lg font-bold text-forest"><ReceiptText className="size-5" aria-hidden />{t(sandbox ? "applications.receipt.demoTitle" : "applications.receipt.reportedTitle")}</h2>
        {sandbox ? <DemoTag /> : <Badge tone="neutral">{t("source.citizen")}</Badge>}
      </div>
      <p className="text-sm">{t(sandbox ? "applications.receipt.demoNote" : "applications.receipt.reportedNote")}</p>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div><dt className="text-muted">{t("applications.receipt.ref")}</dt><dd className="break-all text-base font-bold" data-testid="receipt-ref">{sub.externalRef ?? "-"}</dd></div>
        <div><dt className="text-muted">{t("applications.receipt.receiptId")}</dt><dd className="break-all font-medium">{sub.receiptId ?? "-"}</dd></div>
        <div><dt className="text-muted">{t("applications.preview.scheme")}</dt><dd className="font-medium">{schemeTitle}</dd></div>
        <div><dt className="text-muted">{t("applications.receipt.when")}</dt><dd className="font-medium">{formatDateTime(sub.createdAt, locale)}</dd></div>
        {consent && <div><dt className="text-muted">{t("applications.receipt.snapshot")}</dt><dd className="font-mono font-medium">{shortHash(consent.snapshotHash)}</dd></div>}
      </dl>
      {sandbox && <p className="flex items-start gap-2 text-sm font-medium"><FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />{t("applications.receipt.notOfficial")}</p>}
      <div className="no-print">
        <Button size="sm" variant="secondary" onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>{t("applications.receipt.print")}</Button>
      </div>
    </Card>
  );
}
