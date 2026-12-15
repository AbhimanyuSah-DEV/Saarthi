"use client";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Pencil, Printer, Square, Volume2 } from "lucide-react";
import { Banner, Button, DemoTag, EmptyState, PageSkeleton } from "@/components/ui";
import { ConsentPanel } from "@/components/applications/ConsentPanel";
import { PreviewSummary, summaryForSpeech } from "@/components/applications/PreviewSummary";
import { SubmissionPanel } from "@/components/applications/SubmissionPanel";
import { StatusBadge } from "@/components/applications/badges";
import { useApplicationCtx } from "@/components/applications/hooks";
import { registerApplicationHelp } from "@/components/applications/help";
import { Receipt } from "@/components/tracking/Receipt";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cancelSpeech, isSynthesisSupported, speak } from "@/lib/voice/speech";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { gatherAudit, validConsent } from "@/services/applications";

const EDITABLE = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];

export default function PreviewPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const { app, scheme, schema, version } = useApplicationCtx(id);
  const docs = useDocuments((s) => s.docs);
  const apps = useApplications((s) => s.apps);
  const answers = useProfile((s) => (app ? s.subjects[app.subjectId]?.answers : undefined));
  const [speaking, setSpeaking] = useState(false);
  const canSpeak = useSyncExternalStore(() => () => {}, isSynthesisSupported, () => false);
  useEffect(() => { registerApplicationHelp(); return () => cancelSpeech(); }, []);

  // recomputed on every change of the application, vault, profile or language
  const g = useMemo(() => (app ? gatherAudit(id, locale) : null), [id, app, docs, apps, answers, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!app || !scheme || !schema || !version) {
    return app === undefined || !scheme
      ? <EmptyState title={t("applications.notFound")} body={t("applications.notFoundBody")} action={<Button href={ROUTES.applications}>{t("applications.title")}</Button>} />
      : <PageSkeleton />;
  }

  const editable = EDITABLE.includes(app.status) && !version.locked;
  const consent = validConsent(app);
  const canApprove = g?.audit.canProceed ?? false;
  const confirmed = app.submissions.filter((s) => s.status === "confirmed");
  const afterSend = !editable;
  const sendReady = !!consent && app.status === "consent_recorded";

  const toggleSpeak = () => {
    if (speaking) { cancelSpeech(); setSpeaking(false); return; }
    const text = summaryForSpeech({ schema, version, scheme, locale, intro: t("applications.preview.speakIntro"), hidden: t("applications.hiddenValue"), empty: t("applications.preview.empty") });
    setSpeaking(true);
    speak(text, locale, { onEnd: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* print-only header (the on-screen shell is hidden when printing) */}
      <div className="print-only mb-4 border-b border-line pb-3">
        <p className="text-xl font-bold">{app.isDemo ? "DEMO · " : ""}{t("applications.pack.title")}</p>
        <p className="text-sm">{tx(scheme.title)} · {app.id}</p>
        <p className="text-sm font-semibold">{t(sendReady || afterSend ? "applications.preview.printApproved" : "applications.preview.printDraft")}</p>
        {app.isDemo && <p className="text-sm font-bold">{t("applications.preview.demoWatermark")}</p>}
      </div>

      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-forest md:text-3xl">{t("applications.preview.title")}</h1>
          <StatusBadge status={app.status} />
          {app.isDemo && <DemoTag />}
        </div>
        <p className="text-muted">{tx(scheme.title)} · <span className="break-all">{app.id}</span></p>
        <p className="text-sm text-muted">{t("applications.preview.intro")}</p>
      </header>

      <div className="no-print flex flex-wrap gap-2">
        {canSpeak
          ? <Button variant="secondary" onClick={toggleSpeak} aria-pressed={speaking} icon={speaking ? <Square className="size-4" aria-hidden /> : <Volume2 className="size-4" aria-hidden />}>{speaking ? t("applications.preview.stopListen") : t("act.listen")}</Button>
          : <span className="self-center text-xs text-muted">{t("applications.preview.noSpeech")}</span>}
        <Button variant="secondary" onClick={() => window.print()} icon={<Printer className="size-4" aria-hidden />}>{t("applications.preview.print")}</Button>
        {editable && <Button variant="secondary" href={ROUTES.applicationEdit(id)} icon={<Pencil className="size-4" aria-hidden />}>{t("act.edit")}</Button>}
        <Button variant="ghost" href={ROUTES.application(id)}>{t("applications.preview.openTracking")}</Button>
      </div>
      <p className="no-print -mt-3 text-xs text-muted">{t("applications.preview.speakNote")}</p>

      {scheme.verified === false && <Banner tone="info">{t("demo.unverified")}</Banner>}
      {afterSend && <Banner tone="info" title={t("applications.preview.sentTitle")} action={<Button size="sm" variant="secondary" href={ROUTES.application(id)}>{t("applications.preview.openTracking")}</Button>}>{t("applications.preview.sentBody")}</Banner>}

      {confirmed.map((s) => <Receipt key={s.id} app={app} sub={s} schemeTitle={tx(scheme.title)} />)}

      <PreviewSummary app={app} scheme={scheme} schema={schema} version={version} docs={docs} />
      <p className="text-xs text-muted">{t("disclaimer.eligibility")}</p>

      <div className="no-print space-y-5">
        <ConsentPanel app={app} scheme={scheme} canApprove={canApprove} editable={editable} />
        <SubmissionPanel app={app} scheme={scheme} canSend={sendReady} />
        {!afterSend && !consent && (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" href={ROUTES.applicationAudit(id)} icon={<ArrowLeft className="size-4" aria-hidden />}>{t("applications.preview.backChecks")}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
