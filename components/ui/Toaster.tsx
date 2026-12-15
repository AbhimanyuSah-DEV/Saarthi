"use client";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { useToasts } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

const ICON = { success: CircleCheck, error: CircleAlert, info: Info, warn: TriangleAlert } as const;
const TONE = { success: "bg-pale text-forest", error: "bg-danger-soft text-danger", info: "bg-info-soft text-info", warn: "bg-warn-soft text-warn" } as const;

export function Toaster() {
  const { toasts, dismiss } = useToasts();
  const { tx, t } = useT();
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 md:bottom-6" aria-live="polite">
      {toasts.map((x) => {
        const I = ICON[x.tone];
        return (
          <div key={x.id} className={cn("pointer-events-auto flex w-full max-w-md items-start gap-3 rounded-xl p-4 shadow-pop", TONE[x.tone])} role="status">
            <I className="mt-0.5 size-5 shrink-0" aria-hidden />
            <p className="flex-1 text-sm font-medium">{typeof x.text === "string" ? x.text : tx(x.text)}</p>
            <button type="button" aria-label={t("act.dismiss")} onClick={() => dismiss(x.id)} className="grid size-7 place-items-center rounded-full hover:bg-black/5"><X className="size-4" aria-hidden /></button>
          </div>
        );
      })}
    </div>
  );
}
