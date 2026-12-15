"use client";
import { CircleAlert, Ear, Info, Mic, Volume2 } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import type { RecognitionErrorKind } from "@/lib/voice/speech";
import { cn } from "@/lib/utils";

/** Live, text-only status line for voice (aria-live polite). Always states what is happening and what to do next. */
export function VoiceStatus({ supported, listening, speaking, error, hasTranscript, className }: {
  supported: boolean; listening: boolean; speaking?: boolean; error: RecognitionErrorKind | null; hasTranscript: boolean; className?: string;
}) {
  const { t } = useT();
  let key = "onboarding.voice.status.idle";
  let tone: "info" | "danger" | "ok" = "info";
  let Icon = Info;
  if (!supported || error === "unsupported") { key = "onboarding.voice.status.unsupported"; tone = "danger"; Icon = CircleAlert; }
  else if (error === "denied") { key = "onboarding.voice.status.denied"; tone = "danger"; Icon = CircleAlert; }
  else if (error === "no-speech") { key = "onboarding.voice.status.noSpeech"; tone = "danger"; Icon = CircleAlert; }
  else if (error === "network") { key = "onboarding.voice.status.network"; tone = "danger"; Icon = CircleAlert; }
  else if (error === "unknown") { key = "onboarding.voice.status.unknown"; tone = "danger"; Icon = CircleAlert; }
  else if (listening) { key = "onboarding.voice.status.listening"; Icon = Ear; }
  else if (speaking) { key = "onboarding.voice.status.speaking"; Icon = Volume2; }
  else if (hasTranscript) { key = "onboarding.voice.status.heard"; tone = "ok"; Icon = Mic; }
  return (
    <p role="status" aria-live="polite" className={cn("flex items-start gap-2 rounded-xl px-3 py-2 text-sm font-medium",
      tone === "danger" ? "bg-warn-soft text-warn" : tone === "ok" ? "bg-pale text-forest" : "bg-info-soft text-info", className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{t(key)}</span>
    </p>
  );
}
