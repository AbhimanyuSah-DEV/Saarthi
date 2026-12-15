"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bot, Check, Mic, Send, Square, X } from "lucide-react";
import { Badge, Button, Card, Textarea } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useVoiceInput } from "@/components/voice/useVoiceInput";
import { reportStuck, clearStuck } from "@/lib/ai/stuck";
import { cn, lt, maskId } from "@/lib/utils";
import type { FormField, FormSchema, ProfileAnswers } from "@/lib/types";
import { nextQuestion, respond, validatePatch, type PatchItem } from "@/services/ai/form-assistant";
import { displayValue, type FormValues } from "@/services/form-core";

interface Msg { id: number; role: "assistant" | "user"; text: string; tone?: "refuse" | "info" }
interface Props {
  appId: string;
  schemeId?: string;
  schema: FormSchema;
  values: FormValues;
  answers: ProfileAnswers;
  eligibilityIds: Set<string>;
  disabled?: boolean;
  /** called ONLY after the user accepted the diff; patch is already Zod-validated */
  onApply: (patch: PatchItem[]) => void;
  onSwitchManual: () => void;
}

/** Side chat (text + voice) for AI mode. Connected to Gemini form assistant with offline deterministic fallback. */
export function AiAssistPanel({ appId, schemeId, schema, values, answers, eligibilityIds, disabled, onApply, onSwitchManual }: Props) {
  const { t, tx, locale } = useT();
  const voice = useVoiceInput(locale);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [proposal, setProposal] = useState<{ patch: PatchItem[]; fact: boolean } | null>(null);
  const [asked, setAsked] = useState<FormField | null>(null);
  const seq = useRef(1);
  const endRef = useRef<HTMLDivElement>(null);
  const lastAsked = useRef<string | null>(null);
  const clarifies = useRef(0);
  const stepKey = `ai-form:${appId}`;

  const add = useCallback((role: Msg["role"], text: string, tone?: Msg["tone"]) => setMsgs((m) => [...m, { id: seq.current++, role, text, tone }]), []);

  // Ask the next missing REQUIRED field (never anything else).
  useEffect(() => {
    if (proposal) return;
    const q = nextQuestion(schema, values, locale);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mirrors the question the assistant just asked
    setAsked(q.field);
    const key = q.field?.id ?? "done";
    if (lastAsked.current !== key) { lastAsked.current = key; add("assistant", q.text); }
  }, [schema, values, locale, proposal, add]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [msgs, proposal]);
  // Editable transcript: voice fills the box, the user corrects it and presses Send.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- voice transcript fills the editable input
  useEffect(() => { if (voice.transcript) setInput(voice.transcript); }, [voice.transcript]);

  const send = async () => {
    const text = input.trim();
    if (!text || busy || disabled) return;
    setBusy(true);
    add("user", asked?.sensitive ? maskId(text.replace(/\s+/g, "")) : text);
    setInput(""); voice.reset();
    const r = await respond(text, { schema, form: values, locale, eligibilityIds, answers, askedFieldId: asked?.id ?? null, schemeId });
    add("assistant", r.message, r.kind === "refuse" ? "refuse" : undefined);
    if (r.kind === "patch") { setProposal({ patch: r.patch, fact: r.eligibilityNote }); clarifies.current = 0; clearStuck(stepKey); }
    else if (r.kind === "clarify" || r.kind === "refuse") { clarifies.current += 1; reportStuck(stepKey); }
    setBusy(false);
  };

  const accept = () => {
    if (!proposal) return;
    const { ok, errors } = validatePatch(schema, proposal.patch, locale);
    if (Object.keys(errors).length) add("assistant", Object.values(errors)[0], "refuse");
    if (ok.length) onApply(ok);
    setProposal(null);
    lastAsked.current = null; // ask the next one
  };
  const reject = () => { setProposal(null); lastAsked.current = null; add("assistant", t("applications.ai.rejected")); };

  return (
    <Card className="flex max-h-[80vh] min-h-[22rem] flex-col gap-3 p-4 md:p-5" aria-label={t("applications.ai.title")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><Bot className="size-5 text-brand" aria-hidden />{t("applications.ai.title")}</h2>
        <Badge tone="demo">{t("demo.ai")}</Badge>
      </div>
      <p className="text-sm text-muted">{t("applications.ai.intro")}</p>
      <div className="min-h-32 flex-1 space-y-2 overflow-y-auto pr-1" role="log" aria-live="polite" aria-label={t("applications.ai.log")}>
        {msgs.map((m) => (
          <div key={m.id} className={cn("max-w-[92%] rounded-2xl px-3.5 py-2.5 text-sm", m.role === "user" ? "ml-auto bg-peach text-ink" : m.tone === "refuse" ? "bg-warn-soft text-warn" : "bg-[#F1EFEA] text-ink")}>{m.text}</div>
        ))}
        {proposal && (
          <div className="rounded-xl border-2 border-brand bg-white p-3 text-sm" role="group" aria-label={t("applications.ai.diff")}>
            <p className="mb-2 font-semibold">{t("applications.ai.diff")}</p>
            <ul className="space-y-1.5">
              {proposal.patch.map((p) => {
                const f = schema.fields.find((x) => x.id === p.fieldId);
                if (!f) return null;
                return (
                  <li key={p.fieldId} className="grid gap-0.5">
                    <span className="font-medium">{tx(f.label)}</span>
                    <span className="text-muted line-through">{displayValue(f, p.previous as never, locale) || t("applications.ai.empty2")}</span>
                    <span className="font-semibold text-forest">{displayValue(f, p.value as never, locale)}</span>
                  </li>
                );
              })}
            </ul>
            {proposal.fact && <p className="mt-2 text-xs text-muted">{t("applications.ai.factNote")}</p>}
            <div className="mt-3 flex gap-2">
              <Button size="sm" onClick={accept} icon={<Check className="size-4" aria-hidden />}>{t("applications.ai.accept")}</Button>
              <Button size="sm" variant="secondary" onClick={reject} icon={<X className="size-4" aria-hidden />}>{t("applications.ai.reject")}</Button>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      {!proposal && (
        <div className="space-y-2">
          <label htmlFor={`ai-in-${appId}`} className="sr-only">{asked ? lt(asked.label, locale) : t("applications.ai.title")}</label>
          <Textarea id={`ai-in-${appId}`} className="min-h-20" value={input} onChange={(e) => setInput(e.target.value)} disabled={disabled || busy} placeholder={t("applications.ai.placeholder")}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(); } }} />
          {voice.listening && <p className="text-xs text-muted" role="status">{t("applications.ai.listening")}</p>}
          {voice.error && <p className="text-xs text-danger" role="alert">{voice.error === "denied" ? t("applications.ai.micDenied") : t("applications.ai.micError")}</p>}
          {voice.transcript && !voice.listening && <p className="text-xs text-muted">{t("applications.ai.editTranscript")}</p>}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void send()} disabled={!input.trim() || busy || disabled} loading={busy} icon={<Send className="size-4" aria-hidden />}>{t("applications.ai.send")}</Button>
            {voice.supported ? (
              voice.listening
                ? <Button variant="secondary" onClick={voice.stop} icon={<Square className="size-4" aria-hidden />}>{t("applications.ai.stopMic")}</Button>
                : <Button variant="secondary" onClick={voice.start} disabled={disabled || busy} icon={<Mic className="size-4" aria-hidden />}>{t("applications.ai.startMic")}</Button>
            ) : <span className="self-center text-xs text-muted">{t("applications.ai.noMic")}</span>}
            <Button variant="ghost" onClick={onSwitchManual}>{t("applications.ai.manual")}</Button>
          </div>
        </div>
      )}
    </Card>
  );
}
