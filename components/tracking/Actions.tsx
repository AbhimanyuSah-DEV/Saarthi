"use client";
import { useRef, useState } from "react";
import { FlaskConical } from "lucide-react";
import { Banner, Button, Card, DemoTag, Field, Input, Select, Textarea } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import type { Application, ApplicationStatus } from "@/lib/types";
import { CITIZEN_STATUS_CHOICES, reportCitizenUpdate, runSimulatorStep, simulatorSteps } from "@/services/tracking";

/** Demo-only status simulator: every event it creates has source = demo. Only offered for sandbox submissions. */
export function DemoSimulator({ app }: { app: Application }) {
  const { t } = useT();
  const steps = simulatorSteps(app);
  const lock = useRef(false);
  const [busy, setBusy] = useState<string | null>(null);
  if (steps.length === 0) return null;
  const run = async (to: ApplicationStatus) => {
    if (lock.current) return;
    lock.current = true; setBusy(to);
    try { await runSimulatorStep(app.id, to); } finally { lock.current = false; setBusy(null); }
  };
  return (
    <Card tone="peach" className="no-print space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><FlaskConical className="size-5" aria-hidden />{t("applications.sim.title")}</h2>
        <DemoTag />
      </div>
      <p className="text-sm">{t("applications.sim.intro")}</p>
      <div className="flex flex-wrap gap-2">
        {steps.map((s) => <Button key={s.to} variant="secondary" disabled={busy !== null} loading={busy === s.to} onClick={() => void run(s.to)}>{t(s.labelKey)}</Button>)}
      </div>
    </Card>
  );
}

/** "I got an update": the citizen records what the department told them; labelled citizen-reported, never official. */
export function CitizenUpdateForm({ app }: { app: Application }) {
  const { t } = useT();
  const [status, setStatus] = useState<ApplicationStatus>("verification");
  const [text, setText] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState(false);
  const save = () => {
    const r = reportCitizenUpdate(app.id, { status, rawText: text, reason });
    if (r.ok) { setText(""); setReason(""); setError(false); toast({ tone: "success", text: t("applications.update.saved") }); } else setError(true);
  };
  return (
    <Card id="update" className="no-print scroll-mt-24 space-y-3">
      <h2 className="text-lg font-bold text-forest">{t("applications.update.title")}</h2>
      <p className="text-sm text-muted">{t("applications.update.intro")}</p>
      <Field label={t("applications.update.status")}>{({ id, describedBy, invalid }) => <Select id={id} aria-describedby={describedBy} aria-invalid={invalid} value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus)}>
          {CITIZEN_STATUS_CHOICES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
        </Select>}</Field>
      <Field label={t("applications.update.text")} help={t("applications.update.textHelp")} error={error ? t("applications.update.invalid") : undefined}>{({ id, describedBy, invalid }) => <Textarea id={id} aria-describedby={describedBy} aria-invalid={invalid} value={text} maxLength={400} onChange={(e) => { setText(e.target.value); setError(false); }} className="min-h-20" />}</Field>
      {(status === "rejected" || status === "correction_requested") && (
        <Field label={t("applications.update.reason")}>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />}</Field>
      )}
      <Button onClick={save} disabled={text.trim().length < 3}>{t("applications.update.save")}</Button>
      <Banner tone="info">{t("applications.update.note")}</Banner>
    </Card>
  );
}
