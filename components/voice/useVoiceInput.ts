"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { createRecognizer, isRecognitionSupported, type RecognitionErrorKind, type Recognizer } from "@/lib/voice/speech";
import type { Locale } from "@/lib/types";

export interface VoiceInput {
  supported: boolean;
  listening: boolean;
  /** live + final transcript. EDITABLE: bind to a text field and let the user correct it before use. */
  transcript: string;
  setTranscript: (v: string) => void;
  confidence: number | null;
  error: RecognitionErrorKind | null;
  start: () => void;
  stop: () => void;
  reset: () => void;
}

/**
 * Speech-to-text hook. User-initiated only. When unsupported / denied, callers must show the text/tap fallback
 * (check `supported` and `error === "denied"`). Audio is never stored.
 */
export function useVoiceInput(locale: Locale): VoiceInput {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [error, setError] = useState<RecognitionErrorKind | null>(null);
  const rec = useRef<Recognizer | null>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability is only known after mount (avoids SSR mismatch)
  useEffect(() => { setSupported(isRecognitionSupported()); }, []);
  useEffect(() => () => rec.current?.abort(), []);

  const start = useCallback(() => {
    setError(null);
    rec.current?.abort();
    const r = createRecognizer(locale, {
      onStart: () => setListening(true),
      onEnd: () => setListening(false),
      onInterim: (t) => setTranscript(t),
      onFinal: (t, c) => { setTranscript(t); setConfidence(c); },
      onError: (k) => { setError(k); setListening(false); },
    });
    if (!r) { setError("unsupported"); return; }
    rec.current = r;
    r.start();
  }, [locale]);
  const stop = useCallback(() => rec.current?.stop(), []);
  const reset = useCallback(() => { rec.current?.abort(); setTranscript(""); setConfidence(null); setError(null); setListening(false); }, []);

  return { supported, listening, transcript, setTranscript, confidence, error, start, stop, reset };
}
