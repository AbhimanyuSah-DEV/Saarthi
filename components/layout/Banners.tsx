"use client";
import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { DemoTag } from "@/components/ui/Feedback";

/** Persistent demo-mode strip: synthetic data only, not an official service (PDF §03, §19). */
export function DemoBanner() {
  const { t } = useT();
  return (
    <div className="no-print flex items-center justify-center gap-2 bg-[#1F2A44] px-3 py-1.5 text-center text-xs text-white">
      <DemoTag className="bg-white/15">DEMO</DemoTag><span>{t("demo.banner")}</span>
    </div>
  );
}

/** Offline banner + retry (PDF §03). Drafts are saved locally so work is preserved. */
export function OfflineBanner() {
  const { t } = useT();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync); window.addEventListener("offline", sync);
    return () => { window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, []);
  if (!offline) return null;
  return (
    <div role="alert" className="no-print sticky top-0 z-[55] flex flex-wrap items-center justify-center gap-3 bg-warn-soft px-4 py-2 text-sm font-medium text-warn">
      <WifiOff className="size-4" aria-hidden /><span>{t("state.offline")}</span>
      <button type="button" onClick={() => setOffline(!navigator.onLine)} className="rounded-lg border border-warn px-3 py-1 font-semibold">{t("act.retry")}</button>
    </div>
  );
}
