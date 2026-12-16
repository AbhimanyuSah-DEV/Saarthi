"use client";
import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { Keyboard, Mic, MicOff, Pause, Play, RotateCcw, Send, Snail, Square, Volume2, VolumeX, WifiOff, X } from "lucide-react";
import type { Locale } from "@/lib/types";
import type { AssistantReply } from "@/services/ai/assistant";
import { useT } from "@/lib/i18n/useT";
import { translate } from "@/lib/i18n";
import { cancelSpeech, isSynthesisSupported, pauseSpeech, resumeSpeech, speak } from "@/lib/voice/speech";
import { getSuggestions } from "@/lib/ai/page-help-defaults";
import { useVoiceInput } from "@/components/voice/useVoiceInput";
import { cn } from "@/lib/utils";
import { useChat } from "./chatStore";
import { useChatActions } from "./useChatActions";
import { useOnline } from "./useOnline";
import { ReplyView } from "./ReplyView";

type Phase = "idle" | "thinking" | "speaking" | "paused";
const LANGS: Locale[] = ["en", "hi", "mr"];

/**
 * Full-screen two-column Voice AI companion. Keeps input controls on the left and the live answer + text-to-speech
 * playback controls pinned in view on the right so citizens see and hear every response immediately without scrolling.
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
  const [autoRead, setAutoRead] = useState(true);
  const canSpeak = typeof window !== "undefined" && isSynthesisSupported();
  const tv = (k: string) => translate(vLocale, k);
  const closeRef = useRef<HTMLButtonElement>(null);
  const answerPanelRef = useRef<HTMLElement>(null);
  const suggestions = getSuggestions(pathname);

  useEffect(() => {
    closeRef.current?.focus();
    // Pre-warm speech synthesis voices list on Chromium/Edge
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }
    return () => cancelSpeech();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  const say = (r: AssistantReply, rate = 1) => {
    const spoken = (r.speakText || r.text || "").trim();
    if (!spoken) return;
    speak(spoken, vLocale, {
      rate,
      onStart: () => setPhase("speaking"),
      onEnd: () => setPhase("idle"),
      onError: () => setPhase("idle"),
    });
  };

  const ask = async (text: string) => {
    if (!text.trim() || busy) return;
    cancelSpeech();
    setPhase("thinking");
    voice.reset();
    const r = await send(text, vLocale);
    setReply(r);
    setPhase("idle");
    if (r && autoRead && canSpeak) {
      say(r);
    }
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      requestAnimationFrame(() => answerPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }));
    }
  };

  const toggleMic = () => {
    if (voice.listening) { voice.stop(); return; }
    cancelSpeech();
    setPhase("idle");
    voice.reset();
    voice.start();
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
    <div role="dialog" aria-modal="true" aria-label={t("assistant.voice.title")} className="fixed inset-0 z-[60] flex flex-col overflow-hidden bg-canvas">
      <header className="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-white px-4 py-3 md:px-6">
        <Image src="/images/saarthi-mark.png" alt="" width={40} height={40} aria-hidden className="size-10 shrink-0 object-contain" />
        <h2 className="text-lg font-bold text-forest md:text-xl">{tv("assistant.voice.title")}</h2>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {canSpeak && (
            <button
              type="button"
              onClick={() => {
                const next = !autoRead;
                setAutoRead(next);
                if (!next) { cancelSpeech(); setPhase("idle"); }
              }}
              aria-pressed={autoRead}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition-colors md:text-sm",
                autoRead ? "border-forest/30 bg-pale text-forest" : "border-line bg-white text-muted hover:bg-peach",
              )}
              title={tv("assistant.voice.autoRead")}
            >
              {autoRead ? <Volume2 className="size-4" aria-hidden /> : <VolumeX className="size-4" aria-hidden />}
              <span>{tv("assistant.voice.autoRead")}</span>
            </button>
          )}
          <button type="button" onClick={onText} className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-peach px-3 text-xs font-semibold text-brand-strong hover:bg-peach-deep md:text-sm">
            <Keyboard className="size-4" aria-hidden />{t("assistant.textMode")}
          </button>
          <button ref={closeRef} type="button" onClick={onClose} aria-label={t("assistant.close")} className="grid size-10 place-items-center rounded-full hover:bg-peach">
            <X className="size-5" aria-hidden />
          </button>
        </div>
      </header>

      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.15fr)] lg:overflow-hidden lg:p-6">
        {/* Left column: Voice capture, language selector & editable transcript */}
        <div className="flex flex-col gap-3 rounded-panel border border-line bg-white p-4 shadow-card lg:min-h-0 lg:overflow-y-auto lg:p-5">
          <div role="radiogroup" aria-label={t("assistant.voice.language")} className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted">{t("assistant.voice.language")}:</span>
            {LANGS.map((l) => (
              <button key={l} type="button" role="radio" aria-checked={vLocale === l} onClick={() => { voice.reset(); setVLocale(l); }}
                className={cn("min-h-9 rounded-full border px-3.5 text-sm font-semibold transition-colors", vLocale === l ? "border-brand bg-brand text-white" : "border-line bg-canvas hover:bg-peach")}>
                {t(`lang.${l}`)}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-4 rounded-2xl bg-peach/60 p-3.5">
            <button type="button" onClick={toggleMic} disabled={!voice.supported || !online}
              aria-pressed={voice.listening} aria-label={voice.listening ? tv("assistant.voice.stopListening") : tv("assistant.voice.start")}
              className={cn("grid size-20 shrink-0 place-items-center rounded-full text-white shadow-pop transition-colors disabled:opacity-40 md:size-24", voice.listening ? "pulse-ring bg-danger" : "bg-brand hover:bg-brand-strong")}>
              {voice.supported && online ? <Mic className="size-9 md:size-10" aria-hidden /> : <MicOff className="size-9 md:size-10" aria-hidden />}
            </button>
            <div className="min-w-0 space-y-1">
              <p className="text-base font-bold text-forest">{voice.listening ? tv("assistant.voice.stopListening") : tv("assistant.voice.start")}</p>
              <p role="status" aria-live="polite" className="inline-block rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-strong shadow-sm">{status}</p>
              <p className="text-xs leading-snug text-muted">{tv("assistant.voice.noAudio")}</p>
            </div>
          </div>

          {errKey && (
            <p role="alert" className="flex items-start gap-2 rounded-xl bg-warn-soft p-2.5 text-xs font-medium text-warn">
              {!online && <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />}{tv(`assistant.voice.${errKey}`)}
            </p>
          )}

          <div className="space-y-1.5">
            <label htmlFor="voice-transcript" className="block text-sm font-semibold">{tv("assistant.voice.transcript")}</label>
            <textarea id="voice-transcript" rows={2} value={voice.transcript} maxLength={1500} onChange={(e) => voice.setTranscript(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void ask(voice.transcript); } }}
              placeholder={tv("assistant.placeholder")} className="min-h-20 w-full resize-none rounded-xl border border-[#cfc9c0] bg-canvas/40 px-3.5 py-2.5 text-base focus:border-brand focus:bg-white" />
            {lowConf && <p className="text-xs font-medium text-warn">{tv("assistant.voice.lowConfidence")}</p>}
            <div className="flex flex-wrap gap-2 pt-1">
              <button type="button" onClick={() => void ask(voice.transcript)} disabled={!voice.transcript.trim() || busy}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-white hover:bg-brand-strong disabled:opacity-50">
                <Send className="size-4" aria-hidden />{tv("assistant.send")}
              </button>
              <button type="button" onClick={stopAll} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:bg-peach">
                <Square className="size-4" aria-hidden />{tv("assistant.voice.stop")}
              </button>
            </div>
          </div>

          <div className="mt-auto space-y-1.5 border-t border-line pt-3">
            <p className="text-xs font-semibold text-muted">{t("assistant.suggested")}</p>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("assistant.suggested")}>
              {suggestions.slice(0, 3).map((q) => (
                <button key={q.en} type="button" disabled={busy} onClick={() => void ask(tx(q))}
                  className="min-h-9 rounded-full border border-line bg-canvas px-3 py-1 text-left text-xs font-medium hover:border-brand hover:bg-peach disabled:opacity-50">
                  {tx(q)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column: Always-visible Response + Audio Playback controls */}
        <section ref={answerPanelRef} aria-label={tv("assistant.voice.answer")}
          className="flex min-h-[260px] flex-col overflow-hidden rounded-panel border border-line bg-white shadow-card lg:min-h-0">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-peach/40 px-4 py-3">
            <h3 className="flex items-center gap-2 text-base font-bold text-forest md:text-lg">
              <Image src="/images/saarthi-mark.png" alt="" width={24} height={24} aria-hidden className="size-6 shrink-0 object-contain" />
              {tv("assistant.voice.answer")}
            </h3>
            {reply && canSpeak && (
              <div className="flex flex-wrap items-center gap-1.5">
                {phase === "speaking" && (
                  <button type="button" onClick={() => { pauseSpeech(); setPhase("paused"); }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold hover:bg-peach">
                    <Pause className="size-3.5" aria-hidden />{tv("assistant.voice.pause")}
                  </button>
                )}
                {phase === "paused" && (
                  <button type="button" onClick={() => { resumeSpeech(); setPhase("speaking"); }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold hover:bg-peach">
                    <Play className="size-3.5" aria-hidden />{tv("assistant.voice.resume")}
                  </button>
                )}
                <button type="button" onClick={() => say(reply)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-brand bg-white px-3 text-xs font-semibold text-brand-strong hover:bg-peach">
                  <RotateCcw className="size-3.5" aria-hidden />{tv("assistant.voice.replay")}
                </button>
                <button type="button" onClick={() => say(reply, 0.75)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold hover:bg-peach">
                  <Snail className="size-3.5" aria-hidden />{tv("assistant.voice.replaySlow")}
                </button>
                {(phase === "speaking" || phase === "paused") && (
                  <button type="button" onClick={() => { cancelSpeech(); setPhase("idle"); }}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold hover:bg-peach">
                    <Square className="size-3.5" aria-hidden />{tv("assistant.voice.stop")}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6" aria-live="polite">
            {phase === "thinking" || busy ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                <div className="size-10 animate-spin rounded-full border-4 border-peach-deep border-t-brand" aria-hidden />
                <p className="text-base font-semibold text-forest">{tv("assistant.thinking")}</p>
              </div>
            ) : reply ? (
              <div className="space-y-4">
                {!canSpeak && <p className="text-xs text-muted">{tv("assistant.voice.noSpeak")}</p>}
                <ReplyView reply={reply} tone="voice" onNavigate={onClose}
                  onConfirm={(href) => { onClose(); router.push(href); }} onDecline={() => setReply(null)} />
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-3 py-10 text-center">
                <span className="grid size-14 place-items-center rounded-full bg-peach text-brand-strong"><Volume2 className="size-7" aria-hidden /></span>
                <p className="max-w-md text-sm leading-relaxed text-muted">{tv("assistant.voice.emptyAnswer")}</p>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
