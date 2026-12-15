"use client";
import { ShieldCheck } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { digiLockerAdapter } from "@/services/documents";

/** DigiLocker is NOT connected in the demo. No credential collection, no scraping: only an explanatory, disabled card. */
export function DigiLockerCard() {
  const { t, tx } = useT();
  const st = digiLockerAdapter.getStatus();
  return (
    <div className="rounded-xl border border-dashed border-[#cfc9c0] bg-white p-4" aria-labelledby="digilocker-h">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-info-soft text-info"><ShieldCheck className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h3 id="digilocker-h" className="flex flex-wrap items-center gap-2 font-semibold">{t("documents.digilocker.title")} <Badge tone="neutral">{t("documents.digilocker.badge")}</Badge></h3>
          <p className="mt-1 text-sm text-muted">{tx(st.reason)}</p>
          <p className="mt-1 text-sm text-muted">{t("documents.digilocker.noCreds")}</p>
        </div>
        <Button variant="secondary" disabled aria-disabled>{t("documents.digilocker.cta")}</Button>
      </div>
    </div>
  );
}
