"use client";
import { useId } from "react";
import { Check, Eraser } from "lucide-react";
import { Button, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { SPEECH_LANG } from "@/lib/voice/speech";

/**
 * Editable transcript (PDF §12: STT -> EDITABLE transcript -> parsed value -> confirm).
 * The user can always correct what was heard, or type the answer here without using the microphone.
 */
export function TranscriptEditor({ value, onChange, onSubmit, onClear, confidence, disabled, submitting }: {
  value: string; onChange: (v: string) => void; onSubmit: () => void; onClear: () => void; confidence?: number | null; disabled?: boolean; submitting?: boolean;
}) {
  const { t, locale } = useT();
  const id = useId();
  const low = typeof confidence === "number" && confidence < 0.6 && value.trim().length > 0;
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-semibold">{t("onboarding.voice.transcript")}</label>
      <Textarea
        id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={2} lang={SPEECH_LANG[locale]} disabled={disabled}
        placeholder={t("onboarding.voice.transcriptPlaceholder")} aria-describedby={`${id}-hint`} className="min-h-20"
      />
      <p id={`${id}-hint`} className="text-sm text-muted">{low ? t("onboarding.voice.lowConfidence") : t("onboarding.voice.transcriptHint")}</p>
      <div className="flex flex-wrap gap-2">
        <Button onClick={onSubmit} disabled={disabled || value.trim() === ""} loading={submitting} icon={<Check className="size-5" aria-hidden />}>{t("onboarding.voice.useAnswer")}</Button>
        <Button variant="ghost" onClick={onClear} disabled={disabled || value === ""} icon={<Eraser className="size-5" aria-hidden />}>{t("act.clear")}</Button>
      </div>
    </div>
  );
}
