"use client";
import Image from "next/image";
import { useAssistant } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

/** Persistent "Talk to Saarthi" control (PDF §12). Opens the assistant overlay; text always available inside. */
export function TalkButton({ variant = "pill", className, voice = true }: { variant?: "pill" | "fab" | "block"; className?: string; voice?: boolean }) {
  const { t } = useT();
  const open = useAssistant((s) => s.openAssistant);
  if (variant === "fab") {
    return (
      <button type="button" onClick={() => open({ voice })} aria-label={t("nav.talk")}
        className={cn("pulse-ring -mt-6 grid size-16 place-items-center rounded-full border-4 border-white bg-brand shadow-pop", className)}>
        <Image src="/images/saarthi-mark.png" alt="" width={48} height={48} aria-hidden className="size-12 object-contain" />
      </button>
    );
  }
  return (
    <button type="button" onClick={() => open({ voice })}
      className={cn("inline-flex min-h-[var(--tap)] items-center justify-center gap-2 rounded-xl font-semibold", variant === "pill" ? "bg-peach px-3.5 text-brand-strong hover:bg-peach-deep" : "w-full bg-brand px-5 text-white hover:bg-brand-strong", className)}>
      <Image src="/images/saarthi-mark.png" alt="" width={28} height={28} aria-hidden className="size-7 shrink-0 object-contain" /><span>{t("nav.talk")}</span>
    </button>
  );
}
