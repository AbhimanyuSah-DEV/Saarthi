"use client";
import { useMemo, useRef, useState } from "react";
import { CircleAlert, Download, ExternalLink, FlaskConical, HandHelping, Hourglass, Landmark, Lock, RefreshCw, Send } from "lucide-react";
import { Badge, Banner, Button, Card, Field, Input, Select, Spinner } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { submissionModes } from "@/lib/config";
import type { Application, Scheme, Submission, SubmissionMode } from "@/lib/types";
import {
  buildHandoffPack, downloadText, isValidOfficialRef, reconcileSubmission, recordHandoffReference, submitApplication,
  type SimulateScenario,
} from "@/services/submission";
import { useOnline } from "./hooks";

const MODE_ICON: Record<SubmissionMode, typeof Send> = { sandbox: FlaskConical, handoff: Landmark, live: Lock };

/** Submission modes + honest statuses. Double click is blocked (ref lock) and the service dedupes by idempotency key. */
export function SubmissionPanel({ app, scheme, canSend }: { app: Application; scheme: Scheme; canSend: boolean }) {
  const { t, locale } = useT();
  const online = useOnline();
  const cfg = useMemo(() => submissionModes(scheme), [scheme]);
  const [mode, setMode] = useState<SubmissionMode>(cfg.default === "live" ? "handoff" : cfg.default);
  const [scenario, setScenario] = useState<SimulateScenario>("ok");
  const [pending, setPending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ref, setRef] = useState("");
  const [refErr, setRefErr] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const lock = useRef(false);

  const active = [...app.submissions].reverse().find((s) => s.status !== "failed");
  const uncertain = app.submissions.find((s) => s.status === "uncertain");
  const handoffOpen: Submission | undefined = app.submissions.find((s) => s.mode === "handoff" && s.status === "pending" && app.status === "handoff_pending");
  const lastFailed = [...app.submissions].reverse().find((s) => s.status === "failed");
  const sending = app.status === "submission_pending" && !uncertain;

  const submit = async () => {
    if (lock.current || !canSend) return;
    lock.current = true; setPending(true); setErr(null);
    try {
      const out = await submitApplication(app.id, { mode, simulate: mode === "sandbox" ? scenario : undefined });
      if (out.kind === "failed") setErr(t(`applications.submit.err.${out.reason}`));
      else if (out.deduped) toast({ tone: "info", text: t("applications.submit.deduped") });
      else if (out.kind === "confirmed") toast({ tone: "info", text: t("applications.submit.demoDone") });
      else if (out.kind === "handoff") toast({ tone: "info", text: t("applications.submit.handoffReady") });
    } catch {
      setErr(t("state.error"));
    } finally {
      lock.current = false; setPending(false);
    }
  };

  const download = () => downloadText(`saarthi-pack-${app.id}.txt`, buildHandoffPack(app, scheme, { locale }));

  const reconcile = async (sub: Submission) => {
    if (reconciling) return;
    setReconciling(true);
    try {
      const r = await reconcileSubmission(app.id, sub.id);
      toast({ tone: r.result === "confirmed" ? "success" : "info", text: t(`applications.submit.reconcile.${r.result}`) });
    } finally { setReconciling(false); }
  };

  const saveRef = () => {
    if (!handoffOpen) return;
    if (!isValidOfficialRef(ref)) { setRefErr(true); return; }
    setRefErr(false);
    const r = recordHandoffReference(app.id, handoffOpen.id, ref);
    if (r.ok) { toast({ tone: "info", text: t("applications.submit.refSaved") }); setRef(""); } else setRefErr(true);
  };

  /* ---- already sent / confirmed ---- */
  if (active?.status === "confirmed") {
    return <Banner tone="success" title={t(active.mode === "sandbox" ? "applications.submit.confirmedDemo" : "applications.submit.confirmedReported")}>{t("applications.submit.lockedNote")}</Banner>;
  }

  /* ---- uncertain ---- */
  if (uncertain) {
    return (
      <Card className="space-y-3 border-warn">
        <h2 className="flex items-center gap-2 text-lg font-bold text-warn"><CircleAlert className="size-5" aria-hidden />{t("applications.submit.uncertainTitle")}</h2>
        <p className="text-sm">{t("applications.submit.uncertainBody")}</p>
        <Button onClick={() => void reconcile(uncertain)} loading={reconciling} icon={<RefreshCw className="size-4" aria-hidden />}>{t("applications.submit.reconcile")}</Button>
      </Card>
    );
  }

  /* ---- handoff in progress: NOT submitted yet ---- */
  if (handoffOpen) {
    return (
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold text-forest">{t("applications.submit.handoffTitle")}</h2>
          <Badge tone="warn" icon={<Hourglass className="size-3.5" aria-hidden />}>{t("applications.submit.notSubmitted")}</Badge>
        </div>
        <p className="text-sm">{t("applications.submit.handoffBody")}</p>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          {scheme.howToApply.map((s, i) => <li key={i}>{s[locale] || s.en}</li>)}
        </ol>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={download} icon={<Download className="size-4" aria-hidden />}>{t("applications.submit.downloadPack")}</Button>
          <Button href={scheme.officialApplyUrl} external iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("act.officialSite")}</Button>
        </div>
        <div className="space-y-2 rounded-xl bg-peach p-4">
          <Field label={t("applications.submit.refLabel")} help={t("applications.submit.refHelp")} error={refErr ? t("applications.submit.refInvalid") : undefined}>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} aria-invalid={invalid} value={ref} onChange={(e) => { setRef(e.target.value); setRefErr(false); }} autoComplete="off" inputMode="text" maxLength={60} />}</Field>
          <Button onClick={saveRef} disabled={!ref.trim()}>{t("applications.submit.saveRef")}</Button>
          <p className="text-xs text-muted">{t("applications.submit.refNotVerified")}</p>
        </div>
      </Card>
    );
  }

  /* ---- sending ---- */
  if (sending || pending) {
    return <Card className="flex items-center gap-3" role="status" aria-live="polite"><Spinner /><span>{t("applications.submit.sending")}</span></Card>;
  }

  if (!canSend) return null;

  /* ---- choose route ---- */
  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-forest">{t("applications.submit.title")}</h2>
        <p className="text-sm text-muted">{t("applications.submit.intro")}</p>
      </div>
      {lastFailed && <Banner tone="info">{t("applications.submit.retryNote")}</Banner>}
      <div role="radiogroup" aria-label={t("applications.submit.title")} className="grid gap-3 md:grid-cols-2">
        {cfg.options.map((o) => {
          const Icon = MODE_ICON[o.mode];
          const sel = mode === o.mode && o.enabled;
          return (
            <button
              key={o.mode} type="button" role="radio" aria-checked={sel} disabled={!o.enabled}
              onClick={() => setMode(o.mode)}
              className={cn("flex min-h-[var(--tap)] flex-col items-start gap-1 rounded-panel border-2 bg-white p-4 text-left transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-info", sel ? "border-brand bg-peach" : "border-line", !o.enabled && "cursor-not-allowed opacity-70")}
            >
              <span className="flex flex-wrap items-center gap-2 font-bold"><Icon className="size-5" aria-hidden />{t(`applications.submit.mode.${o.mode}`)}{o.mode === "sandbox" && <Badge tone="demo">DEMO</Badge>}</span>
              <span className="text-sm text-muted">{t(`applications.submit.mode.${o.mode}Hint`)}</span>
              {!o.enabled && o.reasonKey && <span className="text-xs font-medium text-warn">{t(o.reasonKey)}</span>}
            </button>
          );
        })}
      </div>

      {mode === "sandbox" && (
        <details className="rounded-xl border border-line p-3 text-sm">
          <summary className="min-h-[var(--tap)] cursor-pointer font-semibold leading-[var(--tap)]">{t("applications.submit.scenarioTitle")}</summary>
          <div className="mt-2 max-w-sm">
            <label htmlFor="sim-scn" className="mb-1 block font-medium">{t("applications.submit.scenario")}</label>
            <Select id="sim-scn" value={scenario} onChange={(e) => setScenario(e.target.value as SimulateScenario)}>
              <option value="ok">{t("applications.submit.scn.ok")}</option>
              <option value="timeout_received">{t("applications.submit.scn.timeout_received")}</option>
              <option value="timeout_lost">{t("applications.submit.scn.timeout_lost")}</option>
            </Select>
          </div>
        </details>
      )}

      {err && <Banner tone="danger">{err}</Banner>}
      {!online && <Banner tone="warn">{t("state.offline")}</Banner>}
      <p className="text-sm">{t(mode === "sandbox" ? "applications.submit.sandboxNote" : "applications.submit.handoffNote")}</p>
      <Button size="lg" onClick={() => void submit()} disabled={pending || !online} loading={pending} icon={<Send className="size-5" aria-hidden />}>
        {t(mode === "sandbox" ? "applications.submit.goSandbox" : "applications.submit.goHandoff")}
      </Button>

      <div className="flex flex-wrap items-start gap-3 rounded-xl bg-pale p-4">
        <HandHelping className="mt-0.5 size-5 shrink-0 text-forest" aria-hidden />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-semibold">{t("applications.submit.assistTitle")}</p>
          <p className="text-sm">{t("applications.submit.assistBody")}</p>
          <Button size="sm" variant="secondary" href={ROUTES.helpAssistance}>{t("applications.submit.assistCta")}</Button>
        </div>
      </div>
    </Card>
  );
}
