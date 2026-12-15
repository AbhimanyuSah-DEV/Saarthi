"use client";
import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Banner, Button, Card, Modal } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { resetDemo } from "@/lib/demo";

/** "Reset demo data": confirm, wipe every persisted Saarthi store, reload to the landing page. */
export function ResetDemo() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Card tone="peach">
      <h2 className="text-xl font-bold">{t("landing.support.reset.title")}</h2>
      <p className="mt-2 max-w-2xl text-muted">{t("landing.support.reset.body")}</p>
      <Button className="mt-4" variant="secondary" icon={<RotateCcw className="size-4" aria-hidden />} onClick={() => setOpen(true)}>{t("landing.support.reset.btn")}</Button>
      <Modal open={open} onClose={() => { if (!busy) setOpen(false); }} title={t("landing.support.reset.confirmTitle")} closeLabel={t("act.close")}
        footer={<>
          <Button variant="ghost" onClick={() => setOpen(false)} disabled={busy}>{t("act.cancel")}</Button>
          <Button variant="danger" loading={busy} onClick={() => { setBusy(true); resetDemo(); }}>{t("landing.support.reset.confirm")}</Button>
        </>}>
        <Banner tone="warn">{t("landing.support.reset.confirmBody")}</Banner>
      </Modal>
    </Card>
  );
}
