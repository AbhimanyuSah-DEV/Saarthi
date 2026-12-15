"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Keyboard, Mic, MicOff, Pause, Play, RotateCcw, Send, Snail, Square, WifiOff, X } from "lucide-react";
import type { Locale } from "@/lib/types";
import type { AssistantReply } from "@/services/ai/assistant";
import { useT } from "@/lib/i18n/useT";
import { translate } from "@/lib/i18n";
import { cancelSpeech, isSynthesisSupported, pauseSpeech, resumeSpeech, speak } from "@/lib/voice/speech";
import { getSuggestions } from "@/lib/ai/page-help-defaults";
import { useVoiceInput } from "@/components/voice/useVoiceInput";
import { Badge, Checkbox } from "@/components/ui";
import { cn } from "@/lib/utils";
import { useChat } from "./chatStore";
import { useChatActions } from "./useChatActions";
import { useOnline } from "./useOnline";
import { ReplyView } from "./ReplyView";

type Phase = "idle" | "thinking" | "speaking" | "paused";
const LANGS: Locale[] = ["en", "hi", "mr"];

/**
 * Full-screen voice mode (PRD §4.8). The USER starts and stops the microphone; nothing auto-plays or auto-listens.
 * Transcript is editable before sending. Audio is never stored. A text / tap alternative is always on screen.
 */
export function VoiceMode({ onClose, onText }: { onClose: () => void; onText: () => void }) {
  const { t, tx, locale } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const online = useOnline();
  const [vLocale, setVLocale] = useState<Locale>(locale);
  const voice = useVoiceInput(vLocale);
  const { send } = useChatActions();
  const busy = useChat((s) => s.busy);
  const [phase, setPhase] = useState<Phase>("idle");
  const [reply, setReply] = useState<AssistantReply | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  const canSpeak = typeof window !== "undefined" && isSynthesisSupported();
  const tv = (k: string) => translate(vLocale, k);
  const closeRef = useRef<HTMLButtonElement>(null);
  const suggestions = getSuggestions(pathname);

  useEffect(() => { closeRef.current?.focus(); return () => cancelSpeech(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  const say = (r: AssistantReply, rate = 1) => {
    speak(r.speakText, vLocale, { rate, onStart: () => setPhase("speaking"), onEnd: () => setPhase("idle"), onError: () => setPhase("idle") });
  };
  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    cancelSpeech();
    setPhase("thinking");
    voice.reset();
    const r = await send(text, vLocale);
    setReply(r);
    setPhase("idle");
    if (r && autoRead && canSpeak) say(r);
  };
  const toggleMic = () => {
    if (voice.listening) { voice.stop(); return; }
    cancelSpeech(); setPhase("idle"); voice.reset(); voice.start();
  };
  const stopAll = () => { cancelSpeech(); voice.reset(); setPhase("idle"); };

  const status = voice.listening ? tv("assistant.voice.listening")
    : phase === "thinking" || busy ? tv("assistant.voice.thinking")
    : phase === "speaking" ? tv("assistant.voice.speaking")
    : phase === "paused" ? tv("assistant.voice.paused") : tv("assistant.voice.idle");

  const errKey = !online ? "network" : !voice.supported ? "unsupported" : voice.error === "denied" ? "denied" : voice.error === "unsupported" ? "unsupported"
    : voice.error === "no-speech" ? "noSpeech" : voice.error === "network" ? "network" : voice.error === "unknown" ? "unknown" : null;
  const lowConf = voice.confidence !== null && voice.confidence < 0.6 && voice.transcript;

  return (
    <div role="dialog" aria-modal="true" aria-label={t("assistant.voice.title")} className="fixed inset-0 z-[60] flex flex-col overflow-y-auto bg-canvas">
      <header className="flex flex-wrap items-center gap-2 border-b border-line bg-white p-3 md:px-8">
        <h2 className="text-xl font-bold md:text-2xl">{tv("assistant.voice.title")}</h2>
        <Badge tone="demo">{t("assistant.label")}</Badge>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={onText} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-peach px-3 text-sm font-semibold text-brand-strong hover:bg-peach-deep"><Keyboard className="size-4" aria-hidden />{t("assistant.textMode")}</button>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t("assistant.close")} className="grid size-11 place-items-center rounded-full hover:bg-peach"><X className="size-6" aria-hidden /></button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 p-4 md:p-8">
        <div role="radiogroup" aria-label={t("assistant.voice.language")} className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">{t("assistant.voice.language")}:</span>
          {LANGS.map((l) => (
            <button key={l} type="button" role="radio" aria-checked={vLocale === l} onClick={() => { voice.reset(); setVLocale(l); }}
              className={cn("min-h-[var(--tap)] rounded-full border px-4 text-sm font-semibold", vLocale === l ? "border-brand bg-brand text-white" : "border-line bg-white hover:bg-peach")}>{t(`lang.${l}`)}</button>
          ))}
        </div>

        <div className="flex flex-col items-center gap-3 py-2">
          <button type="button" onClick={toggleMic} disabled={!voice.supported || !online}
            aria-pressed={voice.listening} aria-label={voice.listening ? tv("assistant.voice.stopListening") : tv("assistant.voice.start")}
            className={cn("grid size-36 place-items-center rounded-full text-white shadow-pop transition-colors disabled:opacity-40 md:size-44", voice.listening ? "pulse-ring bg-danger" : "bg-brand hover:bg-brand-strong")}>
            {voice.supported && online ? <Mic className="size-16 md:size-20" aria-hidden /> : <MicOff className="size-16 md:size-20" aria-hidden />}
          </button>
          <p className="text-center text-lg font-semibold">{voice.listening ? tv("assistant.voice.stopListening") : tv("assistant.voice.start")}</p>
          <p role="status" aria-live="polite" className="rounded-full bg-peach px-4 py-1.5 text-base font-bold text-brand-strong">{status}</p>
          <p className="max-w-md text-center text-sm text-muted">{tv("assistant.voice.micWhy")} {tv("assistant.voice.noAudio")}</p>
        </div>

        {errKey && (
          <p role="alert" className="flex items-start gap-2 rounded-xl bg-warn-soft p-3 text-sm font-medium text-warn">
            {!online && <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />}{tv(`assistant.voice.${errKey}`)}
          </p>
        )}

        <div className="space-y-2">
          <label htmlFor="voice-transcript" className="block text-sm font-semibold">{tv("assistant.voice.transcript")}</label>
          <textarea id="voice-transcript" rows={3} value={voice.transcript} maxLength={1500} onChange={(e) => voice.setTranscript(e.target.value)}
            placeholder={tv("assistant.placeholder")} className="min-h-24 w-full rounded-xl border border-[#cfc9c0] bg-white px-4 py-3 text-lg focus:border-brand" />
          <p className="text-sm text-muted">{tv("assistant.voice.transcriptHint")}</p>
          {lowConf && <p className="text-sm font-medium text-warn">{tv("assistant.voice.lowConfidence")}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void ask(voice.transcript)} disabled={!voice.transcript.trim() || busy}
              className="inline-flex min-h-14 items-center gap-2 rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-strong disabled:opacity-50"><Send className="size-5" aria-hidden />{tv("assistant.send")}</button>
            <button type="button" onClick={stopAll} className="inline-flex min-h-14 items-center gap-2 rounded-xl border border-line bg-white px-5 text-lg font-semibold hover:bg-peach"><Square className="size-5" aria-hidden />{tv("assistant.voice.stop")}</button>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label={t("assistant.suggested")}>
          {suggestions.slice(0, 4).map((q) => (
            <button key={q.en} type="button" disabled={busy} onClick={() => void ask(tx(q))} className="min-h-[var(--tap)] shrink-0 rounded-full border border-line bg-white px-4 text-base hover:border-brand hover:bg-peach disabled:opacity-50">{tx(q)}</button>
          ))}
        </div>

        {reply && (
          <section aria-label={tv("assistant.voice.answer")} className="space-y-3 rounded-panel border border-line bg-white p-4 shadow-card md:p-6">
            <h3 className="text-lg font-bold">{tv("assistant.voice.answer")}</h3>
            <ReplyView reply={reply} tone="voice" onNavigate={onClose}
              onConfirm={(href) => { onClose(); router.push(href); }} onDecline={() => setReply(null)} />
            {canSpeak ? (
              <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                {phase === "speaking" && <button type="button" onClick={() => { pauseSpeech(); setPhase("paused"); }} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-xl border border-line px-4 font-semibold hover:bg-peach"><Pause className="size-4" aria-hidden />{tv("assistant.voice.pause")}</button>}
                {phase === "paused" && <button type="button" onClick={() => { resumeSpeech(); setPhase("speaking"); }} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-xl border border-line px-4 font-semibold hover:bg-peach"><Play className="size-4" aria-hidden />{tv("assistant.voice.resume")}</button>}
                <button type="button" onClick={() => say(reply)} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-xl border border-line px-4 font-semibold hover:bg-peach"><RotateCcw className="size-4" aria-hidden />{tv("assistant.voice.replay")}</button>
                <button type="button" onClick={() => say(reply, 0.7)} className="inline-flex min-h-[var(--tap)] items-center gap-2 rounded-xl border border-line px-4 font-semibold hover:bg-peach"><Snail className="size-4" aria-hidden />{tv("assistant.voice.replaySlow")}</button>
              </div>
            ) : <p className="text-sm text-muted">{tv("assistant.voice.noSpeak")}</p>}
          </section>
        )}
        {canSpeak && <Checkbox checked={autoRead} onChange={setAutoRead} label={tv("assistant.voice.autoRead")} />}
      </div>
    </div>
  );
}
