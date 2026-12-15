"use client";
import { CloudOff, Wifi } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { useOfflineReady } from "@/store/prefs";
import { useOnline } from "./useOnline";

/** Status chip (icon + text, never colour alone): connection state and whether this device keeps public pages for offline use. */
export function OfflinePill({ className }: { className?: string }) {
  const { t } = useT();
  const online = useOnline();
  const ready = useOfflineReady((s) => s.ready);
  const Icon = online ? Wifi : CloudOff;
  return (
    <p role="status" className={cn("inline-flex flex-wrap items-center gap-x-2 gap-y-1 rounded-full px-3 py-1.5 text-sm font-medium", online ? "bg-pale text-forest" : "bg-warn-soft text-warn", className)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>{online ? t("help.online") : t("help.offline")}</span>
      {ready && online && <span className="text-forest/80">{t("help.offlineReady")}</span>}
    </p>
  );
}
