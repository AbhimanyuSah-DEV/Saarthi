"use client";
import { useState } from "react";
import { CircleHelp, EyeOff, Minus, Pencil } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { fieldLabel } from "@/lib/profile-fields";
import { formatDateTime } from "@/lib/utils";
import type { ProfileAnswers } from "@/lib/types";
import { answerToRaw, describeStored, statusOf, type AnswerErr, type Question, type Raw } from "@/data/questions";
import { saveAnswer, saveRaw } from "@/services/profile";
import { QuestionInput } from "./QuestionInput";

/** One row of the profile summary: value, status + provenance chips, updated time, inline edit with the same question input. */
export function SummaryRow({ q, subjectId, answers, editable }: { q: Question; subjectId: string; answers: ProfileAnswers; editable: boolean }) {
  const { t, tx, locale } = useT();
  const [editing, setEditing] = useState(false);
  const [raw, setRaw] = useState<Raw | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const status = statusOf(q, answers);
  const value = describeStored(q, answers, locale);
  const rec = [q.field, ...(q.altFields ?? [])].map((k) => answers[k]).find((a) => a?.status === "known") ?? answers[q.field];

  const open = () => { setRaw(answerToRaw(q, answers)); setError(null); setEditing(true); };
  const save = async () => {
    setBusy(true);
    const r = await saveRaw(subjectId, q, raw ?? "");
    setBusy(false);
    if (!r.ok) return setError(t(`onboarding.err.${r.error as AnswerErr}`, { min: q.number?.min ?? 0, max: q.number?.max ?? 0 }));
    setEditing(false);
  };
  const mark = async (s: "unknown" | "skipped") => { setBusy(true); await saveAnswer(subjectId, q, { status: s }); setBusy(false); setEditing(false); };

  return (
    <li className="py-3">
      <div className="grid gap-2 sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)_auto] sm:items-start">
        <p className="text-sm font-semibold text-muted">{tx(fieldLabel(q.field))}</p>
        <div className="min-w-0 space-y-1">
          {status === "known" ? <p className="break-words font-semibold">{value}</p> : (
            <Badge tone={status === "unanswered" ? "neutral" : "warn"} icon={status === "unknown" ? <CircleHelp className="size-3.5" aria-hidden /> : status === "skipped" ? <EyeOff className="size-3.5" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}>
              {status === "unknown" ? t("state.unknown") : status === "skipped" ? t("onboarding.status.skipped") : t("onboarding.status.unanswered")}
            </Badge>
          )}
          {rec && status !== "unanswered" && (
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {status === "known" && <Badge tone={rec.provenance === "self-reported" ? "neutral" : "success"}>{t(`onboarding.prov.${rec.provenance}`)}</Badge>}
              <span>{t("onboarding.updated", { date: formatDateTime(rec.updatedAt, locale) })}</span>
            </p>
          )}
        </div>
        {editable && !editing && (
          <Button variant="ghost" size="sm" onClick={open} className="min-h-[var(--tap)] justify-self-start sm:justify-self-end" icon={<Pencil className="size-4" aria-hidden />} aria-label={`${t("act.edit")}: ${tx(fieldLabel(q.field))}`}>
            {status === "unanswered" ? t("onboarding.answer") : t("act.edit")}
          </Button>
        )}
      </div>
      {editing && (
        <div className="mt-3 space-y-3 rounded-xl bg-peach p-4">
          <p className="font-semibold">{tx(q.prompt)}</p>
          {q.sensitive && q.purpose && <p className="text-sm text-muted">{tx(q.purpose)}</p>}
          <QuestionInput q={q} raw={raw} onChange={(r) => { setRaw(r); setError(null); }} error={error} answers={answers} disabled={busy} autoFocus />
          <div className="flex flex-wrap gap-2">
            <Button onClick={save} loading={busy}>{t("act.save")}</Button>
            <Button variant="secondary" onClick={() => setEditing(false)} disabled={busy}>{t("act.cancel")}</Button>
            {q.sensitive ? <Button variant="ghost" onClick={() => mark("skipped")} disabled={busy}>{t("act.preferNotToSay")}</Button>
              : q.allowUnknown ? <Button variant="ghost" onClick={() => mark("unknown")} disabled={busy}>{t("act.dontKnow")}</Button> : null}
          </div>
        </div>
      )}
    </li>
  );
}
