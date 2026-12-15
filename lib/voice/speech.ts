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

/** Speak text in the chosen language. Prefers a matching installed voice; falls back to lang tag. */
export function speak(text: string, locale: Locale, opts: SpeakOptions = {}): void {
  if (!isSynthesisSupported() || !text.trim()) { opts.onError?.(); return; }
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = SPEECH_LANG[locale];
  u.rate = opts.rate ?? 1;
  const voice = synth.getVoices().find((v) => v.lang === u.lang) ?? synth.getVoices().find((v) => v.lang.startsWith(locale));
  if (voice) u.voice = voice;
  u.onstart = () => opts.onStart?.();
  u.onend = () => opts.onEnd?.();
  u.onerror = () => opts.onError?.();
  synth.speak(u);
}
export const cancelSpeech = () => { if (isSynthesisSupported()) window.speechSynthesis.cancel(); };
export const pauseSpeech = () => { if (isSynthesisSupported()) window.speechSynthesis.pause(); };
export const resumeSpeech = () => { if (isSynthesisSupported()) window.speechSynthesis.resume(); };
