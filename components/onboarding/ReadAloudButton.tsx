"use client";
import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { cancelSpeech, isSynthesisSupported, speak } from "@/lib/voice/speech";

/** Read the question aloud. ONLY on click: nothing auto-plays (PDF §12). Stops when the question changes or the page closes. */
export function ReadAloudButton({ text, resetKey, onSpeakingChange }: { text: string; resetKey?: string; onSpeakingChange?: (s: boolean) => void }) {
  const { t, locale } = useT();
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability is only known after mount (avoids SSR mismatch)
  useEffect(() => { setSupported(isSynthesisSupported()); }, []);
  useEffect(() => { onSpeakingChange?.(speaking); }, [speaking, onSpeakingChange]);
  useEffect(() => () => cancelSpeech(), [resetKey]);
  const toggle = () => {
    if (speaking) { cancelSpeech(); setSpeaking(false); return; }
    speak(text, locale, { onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };
  return (
    <div className="inline-flex flex-col">
      <Button variant="soft" size="sm" onClick={toggle} disabled={!supported} aria-pressed={speaking} className="min-h-[var(--tap)]"
        icon={speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-5" aria-hidden />}>
        {speaking ? t("onboarding.readAloud.stop") : t("act.listen")}
      </Button>
      {!supported && <span className="mt-1 text-xs text-muted">{t("onboarding.readAloud.unsupported")}</span>}
    </div>
  );
}
