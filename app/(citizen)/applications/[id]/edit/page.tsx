"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Bot, ClipboardCheck, PencilLine, Save } from "lucide-react";
import { Banner, Button, Card, DemoTag, EmptyState, PageSkeleton, ProgressBar } from "@/components/ui";
import { FormRenderer } from "@/components/applications/FormRenderer";
import { DocAttachPanel } from "@/components/applications/DocAttachPanel";
import { AiAssistPanel } from "@/components/applications/AiAssistPanel";
import { StatusBadge } from "@/components/applications/badges";
import { useApplicationCtx, useOnline } from "@/components/applications/hooks";
import { registerApplicationHelp } from "@/components/applications/help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { reportStuck, clearStuck } from "@/lib/ai/stuck";
import { cn } from "@/lib/utils";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { trackBarrier } from "@/store/analytics";
import type { AnswerValue } from "@/lib/types";
import { attachDocument, eligibilityFieldIds, formProgress, isCorrectionOpen, saveDraftMerged, validateField, validateForm, type FieldProvenance, type FormValues } from "@/services/applications";
import { latestNotice } from "@/services/tracking-core";
import type { PatchItem } from "@/services/ai/form-assistant";

type SaveState = "idle" | "saving" | "saved" | "merged" | "locked";
const EDITABLE = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];

export default function EditApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const router = useRouter();
  const online = useOnline();
  const { app, scheme, schema, version } = useApplicationCtx(id);
  const allDocs = useDocuments((s) => s.docs);
  const answers = useProfile((s) => (app ? s.subjects[app.subjectId]?.answers : undefined));
  const setMode = useApplications((s) => s.setMode);
  const easy = useSession((s) => s.uiMode) === "easy";
  const language = useSession((s) => s.locale);

  const [values, setValues] = useState<FormValues>({});
  const [prov, setProv] = useState<FieldProvenance>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [save, setSave] = useState<SaveState>("idle");
  const [ready, setReady] = useState(false);
  const dirty = useRef<FormValues>({});
  const dirtyProv = useRef<FieldProvenance>({});
  const baseRev = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initFor = useRef<string | null>(null);
  const reported = useRef<Set<string>>(new Set());

  useEffect(() => { registerApplicationHelp(); }, []);

  // (Re)initialise local state from the stored current version (resume). Re-runs when a new correction version appears.
  useEffect(() => {
    if (!app || !version) return;
    if (initFor.current === version.id) return;
    initFor.current = version.id;
    setValues(version.form); setProv(version.fieldProvenance); baseRev.current = app.draftRevision; dirty.current = {}; dirtyProv.current = {}; setReady(true);
  }, [app, version]);

  const docs = useMemo(() => (app ? allDocs.filter((d) => d.ownerId === app.subjectId) : []), [allDocs, app]);
  const factIds = useMemo(() => (schema && scheme ? eligibilityFieldIds(schema, scheme) : new Set<string>()), [schema, scheme]);
  const editable = !!app && !!version && !version.locked && EDITABLE.includes(app.status);

  const flush = useCallback(() => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null; }
    const patch = dirty.current;
    if (!Object.keys(patch).length) return;
    const p = dirtyProv.current;
    dirty.current = {}; dirtyProv.current = {};
    setSave("saving");
    const out = saveDraftMerged(id, patch, p, baseRev.current);
    if (out.status === "saved" || out.status === "merged") { baseRev.current = out.app.draftRevision; setSave(out.status); }
    else setSave("locked");
  }, [id]);
  useEffect(() => () => { flush(); }, [flush]);

  const schedule = () => { if (timer.current) clearTimeout(timer.current); timer.current = setTimeout(flush, 800); };

  const onChange = (fid: string, v: AnswerValue) => {
    if (!editable) return;
    setValues((s) => ({ ...s, [fid]: v }));
    setProv((s) => ({ ...s, [fid]: "manual" }));
    dirty.current[fid] = v; dirtyProv.current[fid] = "manual";
    setErrors((e) => { if (!e[fid]) return e; const n = { ...e }; delete n[fid]; return n; });
    schedule();
  };

  const onBlur = (fid: string) => {
    if (!schema) return;
    const f = schema.fields.find((x) => x.id === fid);
    if (!f) return;
    const msg = validateField(f, values[fid], locale);
    setErrors((e) => { const n = { ...e }; if (msg) n[fid] = msg; else delete n[fid]; return n; });
    if (msg && (values[fid] !== undefined && values[fid] !== "" && values[fid] !== null)) {
      reportStuck(`form:${id}`);
      if (!reported.current.has(fid)) { reported.current.add(fid); trackBarrier({ stage: "draft", reason: "validation_failure", schemeId: app?.schemeId, detail: `field_${fid}`, language }); }
    } else if (!msg) clearStuck(`form:${id}`);
  };

  const applyPatch = (patch: PatchItem[]) => {
    const vals: FormValues = {}; const pr: FieldProvenance = {};
    for (const p of patch) { vals[p.fieldId] = p.value; pr[p.fieldId] = "ai-proposed"; }
    setValues((s) => ({ ...s, ...vals })); setProv((s) => ({ ...s, ...pr }));
    Object.assign(dirty.current, vals); Object.assign(dirtyProv.current, pr);
    flush();
  };

  const onAttach = (reqId: string, versionId: string | null) => {
    flush();
    const out = attachDocument(id, reqId, versionId, baseRev.current);
    if (out.status === "saved" || out.status === "merged") { baseRev.current = out.app.draftRevision; setSave(out.status); } else setSave("locked");
  };
  const onAttachAll = () => {
    if (!scheme || !version) return;
    flush();
    for (const r of scheme.documents) {
      const cur = useApplications.getState().apps.find((a) => a.id === id);
      if (!cur) return;
      const have = cur.versions.find((v) => v.id === cur.currentVersionId)?.docRefs[r.id];
      if (have) continue;
      const d = docs.find((x) => (x.type === r.docType || r.alternatives.includes(x.type)) && x.status !== "expired" && x.status !== "missing");
      if (d) { const out = attachDocument(id, r.id, d.currentVersionId, cur.draftRevision); if (out.status === "saved" || out.status === "merged") baseRev.current = out.app.draftRevision; }
    }
    setSave("saved");
  };

  // ?focus=<fieldId | doc-<reqId>> deep link from the audit
  useEffect(() => {
    if (!ready) return;
    const f = new URLSearchParams(window.location.search).get("focus");
    if (!f) return;
    const el = document.getElementById(`field-${f}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.querySelector<HTMLElement>("input,select,textarea,button")?.focus({ preventScroll: true });
  }, [ready]);

  const checkAll = () => {
    if (!schema) return;
    flush();
    const errs = validateForm(schema, values, locale);
    setErrors(errs);
    const first = Object.keys(errs)[0];
    if (first) {
      reportStuck(`form:${id}`);
      document.getElementById(`field-${first}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    } else router.push(ROUTES.applicationAudit(id));
  };

  if (!app || !scheme || !schema || !version) {
    return app === undefined || !scheme ? <div className="mx-auto max-w-5xl"><NotFound /></div> : <PageSkeleton />;
  }
  const progress = formProgress(schema, values);
  const notice = isCorrectionOpen(app) ? latestNotice(app) : null;
  const flagged = notice ? notice.missingFields.filter((m) => !m.startsWith("doc:")) : [];
  const hasConsent = app.consents.some((c) => c.valid);
  const aiMode = app.mode === "ai";

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-forest md:text-3xl">{tx(scheme.title)}</h1>
          <StatusBadge status={app.status} />
          {app.isDemo && <DemoTag />}
        </div>
        <p className="text-sm text-muted">{tx(schema.title)} · {app.id}</p>
        <div className="max-w-xl space-y-1">
          <div className="flex justify-between text-sm"><span>{t("applications.form.progress", { done: progress.done, total: progress.total })}</span><span aria-live="polite" className="text-muted">{save === "saving" ? t("state.saving") : save === "saved" ? t("applications.form.saved") : save === "merged" ? t("applications.form.merged") : ""}</span></div>
          <ProgressBar value={progress.pct} label={t("applications.form.progressLabel")} />
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("applications.mode.label")}>
          <Button size="sm" variant={aiMode ? "secondary" : "primary"} onClick={() => setMode(id, "manual")} icon={<PencilLine className="size-4" aria-hidden />} aria-pressed={!aiMode}>{t("applications.mode.manual")}</Button>
          <Button size="sm" variant={aiMode ? "primary" : "secondary"} onClick={() => setMode(id, "ai")} icon={<Bot className="size-4" aria-hidden />} aria-pressed={aiMode}>{t("applications.mode.ai")}</Button>
        </div>
      </header>

      {!online && <Banner tone="warn">{t("state.offline")}</Banner>}
      {save === "merged" && <Banner tone="info">{t("applications.form.mergedBanner")}</Banner>}
      {(save === "locked" || !editable) && <Banner tone="warn" title={t("applications.form.locked")} action={<Button size="sm" variant="secondary" href={ROUTES.application(id)}>{t("applications.form.openTracking")}</Button>}>{t("applications.form.lockedBody")}</Banner>}
      {editable && hasConsent && <Banner tone="warn">{t("applications.form.consentWarn")}</Banner>}
      {notice && (
        <Banner tone="info" title={t("applications.form.correctionBanner")}>
          <p>{notice.reasonSummary}</p>
          {flagged.length > 0 && <p className="mt-1">{t("applications.form.flagged")}: {flagged.map((f) => schema.fields.find((x) => x.id === f)).filter(Boolean).map((f) => tx(f!.label)).join(", ")}</p>}
        </Banner>
      )}
      {scheme.verified === false && <Banner tone="info">{t("demo.unverified")}</Banner>}

      <div className={cn("grid gap-6", aiMode && "lg:grid-cols-[minmax(0,1fr)_380px]")}>
        <div className={cn("space-y-6", aiMode && "lg:order-1")}>
          <Card className={cn(easy && "p-5")}>
            <FormRenderer schema={schema} values={values} errors={errors} provenance={prov} onChange={onChange} onBlur={onBlur} readOnly={!editable} highlight={flagged} factIds={factIds} />
          </Card>
          <DocAttachPanel scheme={scheme} docs={docs} docRefs={version.docRefs} readOnly={!editable} onAttach={onAttach} onAttachAll={onAttachAll} />
          {editable && (
            <div className="sticky bottom-20 z-10 flex flex-wrap gap-3 rounded-panel border border-line bg-white/95 p-3 shadow-pop backdrop-blur lg:bottom-4">
              <Button variant="secondary" onClick={flush} icon={<Save className="size-4" aria-hidden />}>{t("applications.form.saveNow")}</Button>
              <Button onClick={checkAll} icon={<ClipboardCheck className="size-4" aria-hidden />}>{t("applications.form.check")}</Button>
            </div>
          )}
        </div>
        {aiMode && (
          <aside className="lg:sticky lg:top-24 lg:self-start" aria-label={t("applications.ai.title")}>
            <AiAssistPanel appId={id} schemeId={scheme.id} schema={schema} values={values} answers={answers ?? {}} eligibilityIds={factIds} disabled={!editable} onApply={applyPatch} onSwitchManual={() => setMode(id, "manual")} />
          </aside>
        )}
      </div>
    </div>
  );
}

function NotFound() {
  const { t } = useT();
  return <EmptyState title={t("applications.notFound")} body={t("applications.notFoundBody")} action={<Button href={ROUTES.applications}>{t("applications.title")}</Button>} />;
}
