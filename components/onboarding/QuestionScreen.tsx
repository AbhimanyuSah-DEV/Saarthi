"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Keyboard, Mic, ShieldCheck } from "lucide-react";
import { Badge, Banner, Button, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { clearStuck, reportStuck } from "@/lib/ai/stuck";
import { trackBarrier } from "@/store/analytics";
import { cn } from "@/lib/utils";
import type { ProfileAnswers } from "@/lib/types";
import { answerToRaw, isEmptyRaw, rawToAnswer, sectionLabel, statusOf, type AnswerErr, type Question, type Raw } from "@/data/questions";
import { saveAnswer, saveRaw, skipQuestion } from "@/services/profile";
import { QuestionInput } from "./QuestionInput";
import { ReadAloudButton } from "./ReadAloudButton";
import { VoiceAnswer, type AcceptedOutcome } from "./VoiceAnswer";

export type Mode = "manual" | "voice";

/** One question on one screen: Back / Next / Skip / I don't know, Type | Speak, autosave, voice confirmation. */
export function QuestionScreen({ q, subjectId, answers, mode, onModeChange, index, total, onAdvance, onBack }: {
  q: Question; subjectId: string; answers: ProfileAnswers; mode: Mode; onModeChange: (m: Mode) => void; index: number; total: number; onAdvance: () => void; onBack: (() => void) | null;
}) {
  const { t, tx, locale } = useT();
  const [raw, setRaw] = useState<Raw | null>(() => answerToRaw(q, answers));
  const [error, setError] = useState<string | null>(null);
  const [dirty, setDirty] = useState(false);
  const [save, setSave] = useState<"idle" | "saving" | "saved">("idle");
  const [busy, setBusy] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const status = statusOf(q, answers);
  const key = `onboarding:${q.id}`;

  useEffect(() => { head.current?.focus({ preventScroll: true }); }, []);

  // autosave a valid draft shortly after the last edit (provenance: self-reported)
  useEffect(() => {
    if (!dirty) return;
    const r = rawToAnswer(q, raw);
    if (!r.ok) return;
    const h = setTimeout(() => {
      setSave("saving");
      void saveAnswer(subjectId, q, r.answer).then(() => { setSave("saved"); setDirty(false); });
    }, 900);
    return () => clearTimeout(h);
  }, [raw, dirty, q, subjectId]);

  const errText = (e: AnswerErr) => t(`onboarding.err.${e}`, { min: q.number?.min ?? 0, max: q.number?.max ?? 0 });
  const edit = (r: Raw) => { setRaw(r); setError(null); setDirty(true); setSave("idle"); };

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const fail = (e: AnswerErr) => {
    setError(errText(e));
    reportStuck(key, "validation");
    trackBarrier({ stage: "onboarding", reason: "validation_failure", detail: `invalid_${q.id}`, language: locale });
  };
  const commit = (value: Raw | null) => run(async () => {
    if (isEmptyRaw(value)) { if (status === "known") return onAdvance(); setError(t("onboarding.err.required")); return; }
    const r = await saveRaw(subjectId, q, value as Raw);
    if (!r.ok) return fail(r.error);
    clearStuck(key); onAdvance();
  });
  const markSkip = () => run(async () => {
    await skipQuestion(subjectId, q);
    trackBarrier({ stage: "onboarding", reason: "other", detail: `skipped_${q.id}`, language: locale });
    clearStuck(key); onAdvance();
  });
  const markUnknown = () => run(async () => {
    await saveAnswer(subjectId, q, { status: "unknown" });
    trackBarrier({ stage: "onboarding", reason: "unknown_criterion", detail: `unknown_${q.field}`, language: locale });
    clearStuck(key); onAdvance();
  });
  const preferNot = () => run(async () => {
    await saveAnswer(subjectId, q, { status: "skipped" });
    trackBarrier({ stage: "onboarding", reason: "other", detail: `prefer_not_${q.id}`, language: locale });
    onAdvance();
  });
  const back = () => run(async () => {
    const r = dirty ? rawToAnswer(q, raw) : null;
    if (r?.ok) await saveAnswer(subjectId, q, r.answer);
    onBack?.();
  });
  const accept = async (o: AcceptedOutcome) => {
    if (o.type !== "value") {
      if (o.type === "unknown") return markUnknown();
      return q.sensitive ? preferNot() : markSkip();
    }
    setRaw(o.raw); setError(null);
    const r = rawToAnswer(q, o.raw);
    if (!r.ok) return fail(r.error);
    await saveAnswer(subjectId, q, r.answer);
    clearStuck(key); onAdvance();
  };

  return (
    <Card className="space-y-5 p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold text-muted">{tx(sectionLabel(q.section))} · {t("onboarding.q.counter", { n: index, m: total })}</p>
        <div role="group" aria-label={t("onboarding.mode.label")} className="inline-flex overflow-hidden rounded-full border border-line bg-white p-0.5">
          {([["manual", Keyboard, "act.type"], ["voice", Mic, "act.speak"]] as const).map(([m, Icon, label]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => onModeChange(m)}
              className={cn("inline-flex min-h-[var(--tap)] items-center gap-1.5 rounded-full px-4 text-sm font-semibold", mode === m ? "bg-brand text-white" : "text-ink hover:bg-peach")}>
              <Icon className="size-4" aria-hidden />{t(label)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <h1 ref={head} tabIndex={-1} className="text-2xl font-bold outline-none md:text-3xl">{tx(q.prompt)}</h1>
        {q.help && <p className="text-muted">{tx(q.help)}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {(q.optional || q.sensitive) && <Badge tone="neutral">{t("state.optional")}</Badge>}
          {status === "skipped" && !raw && <Badge tone="warn">{t("onboarding.note.skipped")}</Badge>}
          {status === "unknown" && !raw && <Badge tone="warn">{t("onboarding.note.unknown")}</Badge>}
          <ReadAloudButton text={tx(q.spoken)} resetKey={q.id} />
        </div>
      </div>

      {q.sensitive && q.purpose && (
        <Banner tone="info" title={<span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4" aria-hidden />{t("onboarding.why")}</span>}>{tx(q.purpose)}</Banner>
      )}

      {mode === "voice" && <VoiceAnswer q={q} onAccept={accept} disabled={busy} />}
      <div className="space-y-2">
        {mode === "voice" && <p className="text-sm font-semibold text-muted">{t("onboarding.orTap")}</p>}
        <QuestionInput q={q} raw={raw} onChange={edit} error={error} answers={answers} disabled={busy} autoFocus={mode === "manual"} />
        <p className="h-5 text-sm text-muted" role="status" aria-live="polite">{save === "saving" ? t("state.saving") : save === "saved" ? t("onboarding.autosaved") : ""}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button variant="ghost" onClick={back} disabled={!onBack || busy} icon={<ArrowLeft className="size-5" aria-hidden />}>{t("act.back")}</Button>
        <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          {q.sensitive ? (
            <Button variant="soft" onClick={preferNot} disabled={busy}>{t("act.preferNotToSay")}</Button>
          ) : q.allowUnknown ? (
            <Button variant="soft" onClick={markUnknown} disabled={busy}>{t("act.dontKnow")}</Button>
          ) : null}
          <Button variant="ghost" onClick={markSkip} disabled={busy}>{t("act.skip")}</Button>
          <Button onClick={() => commit(raw)} loading={busy} iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("act.next")}</Button>
        </div>
      </div>
    </Card>
  );
}
