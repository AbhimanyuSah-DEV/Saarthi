"use client";
import { ImageOff } from "lucide-react";
import { useId } from "react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { usePrefs } from "@/store/prefs";

/** Low-data mode switch (stored on this device only). Exported so the Help hub can place it too. */
export function LowDataToggle({ className }: { className?: string }) {
  const { t } = useT();
  const id = useId();
  const lowData = usePrefs((s) => s.lowData);
  const set = usePrefs((s) => s.setLowData);
  return (
    <div className={cn("flex items-start gap-3 rounded-panel border border-line bg-white p-4", className)}>
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peach text-brand-strong" aria-hidden><ImageOff className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <label htmlFor={id} className="block font-semibold">{t("help.lowdata.title")}</label>
        <p className="text-sm text-muted">{t("help.lowdata.body")}</p>
        <p className="mt-1 text-sm font-medium" aria-live="polite">{lowData ? t("help.lowdata.on") : t("help.lowdata.off")}</p>
      </div>
      <button
        id={id} type="button" role="switch" aria-checked={lowData} onClick={() => set(!lowData)}
        className={cn("relative mt-1 h-8 w-14 shrink-0 rounded-full border-2 transition-colors", lowData ? "border-brand bg-brand" : "border-[#9aa39d] bg-[#e9e5de]")}
      >
        <span className="sr-only">{lowData ? t("help.lowdata.on") : t("help.lowdata.off")}</span>
        <span aria-hidden className={cn("absolute top-0.5 size-6 rounded-full bg-white shadow transition-all", lowData ? "left-[1.625rem]" : "left-0.5")} />
      </button>
    </div>
  );
}
