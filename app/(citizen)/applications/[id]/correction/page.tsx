"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { ClipboardCheck, RotateCcw, Save, Send, ShieldCheck } from "lucide-react";
import { Banner, Button, Card, Checkbox, DemoTag, EmptyState, PageSkeleton } from "@/components/ui";
import { FormRenderer } from "@/components/applications/FormRenderer";
import { DocAttachPanel } from "@/components/applications/DocAttachPanel";
import { StatusBadge } from "@/components/applications/badges";
import { useApplicationCtx, useOnline } from "@/components/applications/hooks";
import { NoticeCard } from "@/components/corrections/NoticeCard";
import { DiffPanel } from "@/components/corrections/DiffPanel";
import { diffForms } from "@/components/corrections/diff";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { AnswerValue } from "@/lib/types";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import {
  approveWithConsent, attachDocument, eligibilityFieldIds, isCorrectionOpen, purposeText, saveDraftMerged, validConsent, validateForm,
  type FieldProvenance, type FormValues,
} from "@/services/applications";
import { latestNotice, startCorrection } from "@/services/tracking";
import { submitApplication, type SubmitOutcome } from "@/services/submission";

export default function CorrectionPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const online = useOnline();
  const hydrated = useHydrated();
  const easy = useSession((s) => s.uiMode) === "easy";
  const { app, scheme, schema, version } = useApplicationCtx(id);
  const allDocs = useDocuments((s) => s.docs);

  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: "success" | "warn" | "danger" | "info"; text: string } | null>(null);
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState<null | "start" | "save" | "consent" | "submit">(null);
  const [result, setResult] = useState<SubmitOutcome | null>(null);
  const dirty = useRef<FormValues>({});
  const initFor = useRef<string | null>(null);
  const [unsaved, setUnsaved] = useState(false);

  const open = !!app && isCorrectionOpen(app);
  useEffect(() => {
    if (!version || initFor.current === version.id) return;
    initFor.current = version.id;
    setValues(version.form); dirty.current = {}; setUnsaved(false);
  }, [version]);

  const prev = app && version ? app.versions.find((v) => v.id === version.supersedes) : undefined;
  const diffs = useMemo(() => (schema && prev ? diffForms(schema, prev.form, values, locale) : []), [schema, prev, values, locale]);
  const docs = useMemo(() => (app ? allDocs.filter((d) => d.ownerId === app.subjectId) : []), [allDocs, app]);
  const factIds = useMemo(() => (schema && scheme ? eligibilityFieldIds(schema, scheme) : new Set<string>()), [schema, scheme]);

  if (!app || !scheme || !schema || !version) {
    return !hydrated ? <PageSkeleton /> : (
      <div className="mx-auto max-w-3xl"><EmptyState title={t("appflow.notFound")} body={t("appflow.notFoundBody")} action={<Button href={ROUTES.applications}>{t("appflow.allApps")}</Button>} /></div>
    );
  }

  const notice = latestNotice(app);
  const needs = app.status === "correction_requested";
  const consent = open ? validConsent(app) : null;
  const header = (
    <header className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-bold text-forest md:text-3xl">{t("appflow.corr.title")}</h1>
        <StatusBadge status={app.status} />
        {app.isDemo && <DemoTag />}
      </div>
      <p className="text-muted">{tx(scheme.title)} · {app.id}</p>
      <p>{t("appflow.corr.subtitle")}</p>
    </header>
  );
  const back = <Button variant="secondary" href={ROUTES.application(id)}>{t("appflow.corr.backToApp")}</Button>;

  /* ---- finished: resubmitted in sandbox ---- */
  if (result && (result.kind === "confirmed" || result.kind === "uncertain")) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {header}
        {result.kind === "confirmed"
          ? <Banner tone="success" title={<span className="flex items-center gap-2">{t("appflow.corr.doneTitle")} <DemoTag /></span>}>{t("appflow.corr.doneBody", { v: version.version, ref: result.submission.externalRef ?? "-" })}</Banner>
          : <Banner tone="warn">{t("appflow.corr.uncertain")}</Banner>}
        {back}
      </div>
    );
  }

  if (!open && !needs) {
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {header}
        <EmptyState icon={<RotateCcw className="size-7" aria-hidden />} title={t("appflow.corr.notNeeded")} body={t("appflow.corr.notNeededBody")} action={back} />
      </div>
    );
  }

  /* ---- correction requested, not yet started ---- */
  if (!open) {
    const start = () => {
      setBusy("start");
      const out = startCorrection(id, notice);
      setBusy(null);
      if (!out.ok) setMsg({ tone: "danger", text: t("appflow.corr.startFail") });
    };
    return (
      <div className="mx-auto max-w-3xl space-y-5">
        {header}
        <NoticeCard notice={notice} schema={schema} />
        {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-forest">{t("appflow.corr.startTitle")}</h2>
          <p>{t("appflow.corr.startBody", { cur: version.version, next: version.version + 1 })}</p>
          <Button size={easy ? "lg" : "md"} loading={busy === "start"} onClick={start} icon={<RotateCcw className="size-4" aria-hidden />}>{t("appflow.corr.startBtn")}</Button>
        </Card>
      </div>
    );
  }

  /* ---- correction version open ---- */
  const flush = (): boolean => {
    const patch = dirty.current;
    if (!Object.keys(patch).length) { setUnsaved(false); return true; }
    const cur = useApplications.getState().apps.find((a) => a.id === id);
    if (!cur) return false;
    const prov: FieldProvenance = Object.fromEntries(Object.keys(patch).map((k) => [k, "manual" as const]));
    const out = saveDraftMerged(id, patch, prov, cur.draftRevision);
    if (out.status === "saved" || out.status === "merged") { dirty.current = {}; setUnsaved(false); return true; }
    setMsg({ tone: "warn", text: t("appflow.corr.saveLocked") });
    return false;
  };

  const onChange = (fid: string, v: AnswerValue) => {
    setValues((s) => ({ ...s, [fid]: v }));
    dirty.current[fid] = v; setUnsaved(true);
    setAgree(false);
    setErrors((e) => { if (!e[fid]) return e; const n = { ...e }; delete n[fid]; return n; });
  };

  const save = () => {
    setBusy("save");
    const errs = validateForm(schema, values, locale);
    setErrors(errs);
    const ok = flush();
    setBusy(null);
    if (!ok) return;
    setMsg(Object.keys(errs).length ? { tone: "warn", text: t("appflow.corr.invalid") } : { tone: "success", text: t("appflow.corr.saved") });
  };

  const approve = () => {
    setBusy("consent");
    const errs = validateForm(schema, values, locale);
    setErrors(errs);
    if (Object.keys(errs).length) { setBusy(null); setMsg({ tone: "warn", text: t("appflow.corr.invalid") }); return; }
    if (!flush()) { setBusy(null); return; }
    const out = approveWithConsent(id, locale, purposeText(tx(scheme.title), locale));
    setBusy(null);
    if (out.ok) setMsg({ tone: "success", text: t("appflow.corr.consentOk") });
    else setMsg({ tone: "warn", text: out.reason === "blocking" ? t("appflow.corr.consentBlocked") : t("appflow.corr.saveLocked") });
  };

  const resubmit = async () => {
    setBusy("submit");
    try {
      const out = await submitApplication(id, { mode: "sandbox" });
      setResult(out);
      if (out.kind === "failed") setMsg({ tone: "danger", text: t("appflow.corr.failed", { reason: out.reason }) });
    } finally { setBusy(null); }
  };

  const step = consent ? 3 : diffs.length ? 2 : 1;
  const onAttach = (reqId: string, versionId: string | null) => {
    flush();
    const cur = useApplications.getState().apps.find((a) => a.id === id);
    if (cur) attachDocument(id, reqId, versionId, cur.draftRevision);
  };

  const onAttachAll = () => {
    flush();
    for (const r of scheme.documents) {
      const cur = useApplications.getState().apps.find((a) => a.id === id);
      const have = cur?.versions.find((v) => v.id === cur.currentVersionId)?.docRefs[r.id];
      if (!cur || have) continue;
      const d = docs.find((x) => (x.type === r.docType || r.alternatives.includes(x.type)) && x.status !== "expired" && x.status !== "missing");
      if (d) attachDocument(id, r.id, d.currentVersionId, cur.draftRevision);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {header}
      {!online && <Banner tone="warn">{t("state.offline")}</Banner>}
      <ol className="flex flex-wrap gap-2 text-sm font-semibold" aria-label={t("appflow.corr.title")}>
        {[1, 2, 3].map((n) => (
          <li key={n} aria-current={step === n ? "step" : undefined} className={`rounded-full px-3 py-1 ${step === n ? "bg-brand text-white" : step > n ? "bg-pale text-forest" : "bg-[#F1EFEA] text-ink"}`}>{t(`appflow.corr.step${n}`)}</li>
        ))}
      </ol>
      <Banner tone="info">{t("appflow.corr.editing", { v: version.version, prev: prev?.version ?? version.version - 1 })}</Banner>
      <NoticeCard notice={notice} schema={schema} />
      {msg && <Banner tone={msg.tone}>{msg.text}</Banner>}

      <Card className="space-y-4" aria-labelledby="corr-form-h">
        <h2 id="corr-form-h" className="text-lg font-bold text-forest">{t("appflow.corr.formTitle")}</h2>
        <FormRenderer schema={schema} values={values} errors={errors} provenance={version.fieldProvenance} onChange={onChange} highlight={notice?.missingFields ?? []} factIds={factIds} />
      </Card>
      <DocAttachPanel scheme={scheme} docs={docs} docRefs={version.docRefs} onAttach={onAttach} onAttachAll={onAttachAll} />

      <DiffPanel diffs={diffs} before={prev?.version ?? version.version - 1} after={version.version} />

      <Card tone="peach" className="space-y-3" aria-labelledby="corr-consent-h">
        <h2 id="corr-consent-h" className="flex items-center gap-2 text-lg font-bold text-forest"><ShieldCheck className="size-5" aria-hidden />{t("appflow.corr.consentTitle")}</h2>
        <p>{t("appflow.corr.consentBody")}</p>
        {consent && !unsaved
          ? <Banner tone="success">{t("appflow.corr.consentValid", { v: version.version })}</Banner>
          : <>
              {app.consents.length > 0 && !consent && <p className="text-sm text-warn">{t("appflow.corr.consentStale")}</p>}
              <Checkbox label={t("appflow.corr.consentCheck")} checked={agree} onChange={setAgree} />
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" loading={busy === "save"} onClick={save} icon={<Save className="size-4" aria-hidden />}>{t("appflow.corr.saveBtn")}</Button>
                <Button loading={busy === "consent"} disabled={!agree} onClick={approve} icon={<ClipboardCheck className="size-4" aria-hidden />}>{t("appflow.corr.consentBtn")}</Button>
                {msg?.tone === "warn" && <Button variant="ghost" href={ROUTES.applicationAudit(id)}>{t("appflow.corr.openAudit")}</Button>}
              </div>
            </>}
      </Card>

      <Card className="space-y-3" aria-labelledby="corr-resub-h">
        <h2 id="corr-resub-h" className="flex flex-wrap items-center gap-2 text-lg font-bold text-forest">{t("appflow.corr.resubmitTitle")} <DemoTag /></h2>
        <p className="text-sm text-muted">{t("appflow.corr.resubmitBody")}</p>
        {!consent && <p className="text-sm font-semibold">{t("appflow.corr.needConsent")}</p>}
        <Button size={easy ? "lg" : "md"} disabled={!consent || unsaved || !online} loading={busy === "submit"} onClick={() => void resubmit()} icon={<Send className="size-4" aria-hidden />}>
          {busy === "submit" ? t("appflow.corr.resubmitting") : t("appflow.corr.resubmitBtn")}
        </Button>
      </Card>
    </div>
  );
}

