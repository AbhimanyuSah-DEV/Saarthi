"use client";
import type { Locale } from "../types";

/**
 * Thin wrappers over the browser Web Speech API (PDF §12).
 * - The USER starts/stops the microphone; nothing auto-plays or auto-listens.
 * - No audio is recorded or stored; only the transcript (shown + editable) is used.
 * - Every caller MUST offer a text/tap fallback when `supported` is false or permission is denied.
 */
export const SPEECH_LANG: Record<Locale, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

/* eslint-disable @typescript-eslint/no-explicit-any */
type SR = any;
const getSR = (): SR | null => {
  if (typeof window === "undefined") return null;
  const w = window as any;
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
};

export const isRecognitionSupported = () => getSR() !== null;
export const isSynthesisSupported = () => typeof window !== "undefined" && "speechSynthesis" in window;

export type RecognitionErrorKind = "denied" | "no-speech" | "network" | "unsupported" | "aborted" | "unknown";

export interface Recognizer {
  start: () => void;
  stop: () => void;
  abort: () => void;
}
export interface RecognizerHandlers {
  onInterim?: (text: string) => void;
  onFinal: (text: string, confidence: number) => void;
  onError?: (kind: RecognitionErrorKind) => void;
  onStart?: () => void;
  onEnd?: () => void;
}

export function createRecognizer(locale: Locale, h: RecognizerHandlers): Recognizer | null {
  const Ctor = getSR();
  if (!Ctor) return null;
  const rec = new Ctor();
  rec.lang = SPEECH_LANG[locale];
  rec.continuous = false;
  rec.interimResults = true;
  rec.maxAlternatives = 1;
  rec.onstart = () => h.onStart?.();
  rec.onend = () => h.onEnd?.();
  rec.onerror = (e: any) => {
    const code = e?.error as string;
    const kind: RecognitionErrorKind =
      code === "not-allowed" || code === "service-not-allowed" ? "denied"
      : code === "no-speech" ? "no-speech"
      : code === "network" ? "network"
      : code === "aborted" ? "aborted"
      : "unknown";
    h.onError?.(kind);
  };
  rec.onresult = (e: any) => {
    let interim = "";
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const res = e.results[i];
      const alt = res[0];
      if (res.isFinal) h.onFinal(String(alt.transcript).trim(), typeof alt.confidence === "number" ? alt.confidence : 0.8);
      else interim += alt.transcript;
    }
    if (interim) h.onInterim?.(interim);
  };
  return {
    start: () => { try { rec.start(); } catch { h.onError?.("unknown"); } },
    stop: () => { try { rec.stop(); } catch { /* noop */ } },
    abort: () => { try { rec.abort(); } catch { /* noop */ } },
  };
}

export interface SpeakOptions { rate?: number; onEnd?: () => void; onError?: () => void; onStart?: () => void }

let speakTimer: ReturnType<typeof setTimeout> | null = null;

function pickVoice(synth: SpeechSynthesis, locale: Locale, langTag: string) {
  const voices = synth.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase() === langTag.toLowerCase()) ??
    voices.find((v) => v.lang.toLowerCase().startsWith(locale.toLowerCase())) ??
    voices.find((v) => locale === "mr" && v.lang.toLowerCase().startsWith("hi")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    voices[0] ??
    null
  );
}

/** Speak text in the chosen language. Prefers a matching installed voice; falls back cleanly to available voice. */
export function speak(text: string, locale: Locale, opts: SpeakOptions = {}): void {
  if (!isSynthesisSupported() || !text.trim()) { opts.onError?.(); return; }
  const synth = window.speechSynthesis;
  if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }

  const wasBusy = synth.speaking || synth.pending;
  if (wasBusy) synth.cancel();
  if (synth.paused) synth.resume();

  const startUtterance = () => {
    const clean = text.replace(/https?:\/\/\S+/g, "").replace(/[*_`#]/g, "").trim();
    if (!clean) { opts.onError?.(); return; }
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = SPEECH_LANG[locale];
    u.rate = opts.rate ?? 1;
    const voice = pickVoice(synth, locale, u.lang);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang;
    }
    u.onstart = () => opts.onStart?.();
    u.onend = () => opts.onEnd?.();
    u.onerror = () => opts.onError?.();
    synth.speak(u);
  };

  if (wasBusy) {
    speakTimer = setTimeout(startUtterance, 40);
  } else {
    startUtterance();
  }
}
export const cancelSpeech = () => {
  if (speakTimer) { clearTimeout(speakTimer); speakTimer = null; }
  if (isSynthesisSupported()) window.speechSynthesis.cancel();
};
export const pauseSpeech = () => { if (isSynthesisSupported()) window.speechSynthesis.pause(); };
export const resumeSpeech = () => { if (isSynthesisSupported()) window.speechSynthesis.resume(); };
