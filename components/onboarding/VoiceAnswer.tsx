"use client";
import { useEffect, useRef, useState } from "react";
import { Check, Pencil } from "lucide-react";
import { Banner, Button } from "@/components/ui";
import { MicButton, type MicState } from "@/components/voice/MicButton";
import { TranscriptEditor } from "@/components/voice/TranscriptEditor";
import { VoiceStatus } from "@/components/voice/VoiceStatus";
import { useVoiceInput } from "@/components/voice/useVoiceInput";
import { useT } from "@/lib/i18n/useT";
import { cancelSpeech, isRecognitionSupported } from "@/lib/voice/speech";
import { describeRaw, parseVoiceAnswer, type ParseFail, type ParseOutcome, type Question } from "@/data/questions";

export type AcceptedOutcome = Extract<ParseOutcome, { ok: true }>;

/**
 * Voice answer for one question: mic -> EDITABLE transcript -> parsed value -> "I understood X, is that right?" -> save.
 * Nothing is saved until the citizen confirms. The manual input stays available next to this panel (the wizard renders it).
 */
export function VoiceAnswer({ q, onAccept, disabled }: { q: Question; onAccept: (o: AcceptedOutcome) => Promise<void> | void; disabled?: boolean }) {
  const { t, locale } = useT();
  const voice = useVoiceInput(locale);
  const [supported] = useState(() => isRecognitionSupported());
  const [pending, setPending] = useState<AcceptedOutcome | null>(null);
  const [fail, setFail] = useState<ParseFail | null>(null);
  const [busy, setBusy] = useState(false);
  const was = useRef(false);

  const parse = (text: string) => {
    const r = parseVoiceAnswer(q, text);
    if (r.ok) { setPending(r); setFail(null); } else { setPending(null); setFail(r.reason); }
  };

  // when listening stops and something was heard, parse it automatically (still needs the user's confirmation)
  const { listening, transcript } = voice;
  useEffect(() => {
    if (was.current && !listening && transcript.trim()) parse(transcript);
    was.current = listening;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listening]);

  const micState: MicState = !supported ? "unsupported" : voice.error === "denied" ? "denied" : voice.listening ? "listening" : "idle";
  const start = () => { cancelSpeech(); setPending(null); setFail(null); voice.start(); };

  const accept = async () => {
    if (!pending) return;
    setBusy(true);
    try { await onAccept(pending); voice.reset(); setPending(null); } finally { setBusy(false); }
  };
  const understood = pending
    ? pending.type === "value" ? describeRaw(q, pending.raw, locale) : pending.type === "unknown" ? t("onboarding.voice.understoodUnknown") : t("onboarding.voice.understoodSkip")
    : "";

  return (
    <section aria-label={t("onboarding.voice.panel")} className="space-y-4 rounded-panel border border-peach-deep bg-peach p-4 md:p-6">
      <MicButton state={micState} onStart={start} onStop={voice.stop} disabled={disabled || busy} />
      <VoiceStatus supported={supported} listening={voice.listening} error={voice.error} hasTranscript={transcript.trim() !== ""} />
      <TranscriptEditor
        value={transcript} onChange={(v) => { voice.setTranscript(v); setPending(null); setFail(null); }} confidence={voice.confidence}
        onSubmit={() => parse(transcript)} onClear={() => { voice.reset(); setPending(null); setFail(null); }} disabled={disabled || busy}
      />
      {fail && <Banner tone="warn" title={t("onboarding.voice.cantUnderstand")}>{t(`onboarding.voice.fail.${fail}`)}</Banner>}
      {pending && (
        <div role="group" aria-label={t("onboarding.voice.confirmTitle")} className="space-y-3 rounded-xl border-2 border-brand bg-white p-4">
          <p className="text-sm font-semibold text-muted">{t("onboarding.voice.confirmTitle")}</p>
          <p className="text-xl font-bold text-forest" aria-live="polite">{understood}</p>
          <p className="text-sm">{t("onboarding.voice.confirmQuestion")}</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={accept} loading={busy} icon={<Check className="size-5" aria-hidden />}>{t("onboarding.voice.yesRight")}</Button>
            <Button variant="secondary" onClick={() => setPending(null)} disabled={busy} icon={<Pencil className="size-5" aria-hidden />}>{t("onboarding.voice.noFix")}</Button>
          </div>
        </div>
      )}
    </section>
  );
}
