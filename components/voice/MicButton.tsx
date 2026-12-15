"use client";
import { Mic, MicOff, Square } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

export type MicState = "idle" | "listening" | "denied" | "unsupported";

/**
 * Large microphone control (PDF §12). The USER starts and stops listening: nothing auto-starts.
 * States are conveyed by text + icon (never colour alone). `denied` stays tappable so the user can retry after
 * changing the browser permission; `unsupported` is disabled and the caller shows the manual fallback.
 */
export function MicButton({ state, onStart, onStop, className, disabled }: { state: MicState; onStart: () => void; onStop: () => void; className?: string; disabled?: boolean }) {
  const { t } = useT();
  const listening = state === "listening";
  const label = t(`onboarding.mic.${state}`);
  const Icon = listening ? Square : state === "denied" || state === "unsupported" ? MicOff : Mic;
  return (
    <div className={cn("flex flex-col items-center gap-2", className)}>
      <button
        type="button"
        onClick={listening ? onStop : onStart}
        disabled={disabled || state === "unsupported"}
        aria-pressed={listening}
        aria-label={label}
        className={cn(
          "grid size-20 place-items-center rounded-full border-4 border-white text-white shadow-pop transition-colors md:size-24",
          "disabled:cursor-not-allowed disabled:opacity-50",
          listening ? "pulse-ring bg-danger" : state === "denied" ? "bg-warn" : "bg-brand hover:bg-brand-strong",
        )}
      >
        <Icon className={cn("size-9 md:size-10", listening && "size-7")} aria-hidden />
      </button>
      <span className="max-w-[16rem] text-center text-sm font-semibold text-ink">{label}</span>
    </div>
  );
}
