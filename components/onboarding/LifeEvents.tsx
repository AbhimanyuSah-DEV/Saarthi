"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Minus, Plus } from "lucide-react";
import { Banner, Button, Card, Modal } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { getScheme } from "@/data/schemes.seed";
import { QUESTION_BY_ID, type Raw } from "@/data/questions";
import type { SubjectProfile } from "@/lib/types";
import { LIFE_EVENTS, applyLifeEvent, hasChanges, type LifeEventDef, type MatchChanges } from "@/services/profile";
import { QuestionInput } from "./QuestionInput";

/** Voluntary life-event updates (PRD §4.10). Updates the relevant fields, re-runs the engine and shows what changed. */
export function LifeEvents({ subject, actorId }: { subject: SubjectProfile; actorId: string }) {
  const { t, tx } = useT();
  const [event, setEvent] = useState<LifeEventDef | null>(null);
  const [changes, setChanges] = useState<MatchChanges | null>(null);
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">{t("onboarding.life.title")}</h2>
        <p className="text-muted">{t("onboarding.life.intro")}</p>
      </div>
      <ul className="grid gap-2 sm:grid-cols-2">
        {LIFE_EVENTS.map((e) => (
          <li key={e.id}><Button variant="secondary" full onClick={() => { setChanges(null); setEvent(e); }} className="justify-start text-left">{tx(e.label)}</Button></li>
        ))}
      </ul>
      {changes && <ChangesPanel changes={changes} onClose={() => setChanges(null)} />}
      {event && <EventForm key={event.id} def={event} subject={subject} actorId={actorId} onClose={() => setEvent(null)} onApplied={(c) => { setEvent(null); setChanges(c); }} />}
    </Card>
  );
}

function EventForm({ def, subject, actorId, onClose, onApplied }: { def: LifeEventDef; subject: SubjectProfile; actorId: string; onClose: () => void; onApplied: (c: MatchChanges) => void }) {
  const { t, tx } = useT();
  const [values, setValues] = useState<Record<string, Raw>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const r = await applyLifeEvent(actorId, subject.id, def.id, values);
    setBusy(false);
    if (r.ok) return onApplied(r.changes);
    setErrors(Object.fromEntries(Object.entries(r.errors).map(([k, v]) => [k, t(`onboarding.err.${v}`, { min: QUESTION_BY_ID[k]?.number?.min ?? 0, max: QUESTION_BY_ID[k]?.number?.max ?? 0 })])));
  };
  return (
    <Modal open onClose={onClose} title={tx(def.label)} closeLabel={t("act.close")}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>{t("act.cancel")}</Button><Button onClick={submit} loading={busy}>{t("onboarding.life.apply")}</Button></>}>
      <div className="space-y-5">
        <p className="text-muted">{tx(def.hint)}</p>
        {def.inputs.map((inp) => {
          const x = QUESTION_BY_ID[inp.q];
          const label = inp.prompt ? tx(inp.prompt) : tx(x.prompt);
          return (
            <div key={inp.q} className="space-y-2">
              <p className="font-semibold">{label} <span className="font-normal text-muted">({t("state.optional")})</span></p>
              <QuestionInput q={x} raw={values[inp.q] ?? null} labelOverride={label} answers={subject.answers} error={errors[inp.q] ?? null}
                onChange={(r) => { setValues((v) => ({ ...v, [inp.q]: r })); setErrors({}); }} />
            </div>
          );
        })}
        <p className="text-sm text-muted">{t("onboarding.life.note")}</p>
      </div>
    </Modal>
  );
}

function ChangesPanel({ changes, onClose }: { changes: MatchChanges; onClose: () => void }) {
  const { t, tx } = useT();
  const rows: { ids: string[]; key: string; icon: React.ReactNode }[] = [
    { ids: changes.gained, key: "onboarding.life.gained", icon: <Plus className="size-4" aria-hidden /> },
    { ids: changes.upgraded, key: "onboarding.life.upgraded", icon: <ArrowUp className="size-4" aria-hidden /> },
    { ids: changes.downgraded, key: "onboarding.life.downgraded", icon: <ArrowDown className="size-4" aria-hidden /> },
    { ids: changes.lost, key: "onboarding.life.lost", icon: <Minus className="size-4" aria-hidden /> },
  ];
  return (
    <Banner tone={hasChanges(changes) ? "success" : "info"} title={t("onboarding.life.changedTitle")} action={<Button size="sm" variant="ghost" onClick={onClose}>{t("act.dismiss")}</Button>}>
      {!hasChanges(changes) ? <p>{t("onboarding.life.noChange")}</p> : (
        <div className="space-y-2">
          {rows.filter((r) => r.ids.length > 0).map((r) => (
            <div key={r.key}>
              <p className="flex items-center gap-1.5 font-semibold">{r.icon}{t(r.key)}</p>
              <ul className="ml-6 list-disc">{r.ids.map((id) => <li key={id}>{tx(getScheme(id)?.title)}</li>)}</ul>
            </div>
          ))}
          <p className="text-xs">{t("onboarding.life.notified")}</p>
        </div>
      )}
    </Banner>
  );
}
