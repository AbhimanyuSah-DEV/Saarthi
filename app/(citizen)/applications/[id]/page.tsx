"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowRight, ClipboardCheck, Eye, FileSearch, LifeBuoy, MessageSquareWarning, TriangleAlert } from "lucide-react";
import { Banner, Button, Card, DemoTag, EmptyState, Modal, PageSkeleton } from "@/components/ui";
import { SourceTag, StatusBadge } from "@/components/applications/badges";
import { SubmissionPanel } from "@/components/applications/SubmissionPanel";
import { useApplicationCtx } from "@/components/applications/hooks";
import { registerApplicationHelp } from "@/components/applications/help";
import { Receipt } from "@/components/tracking/Receipt";
import { History, Timeline } from "@/components/tracking/Timeline";
import { CitizenUpdateForm, DemoSimulator } from "@/components/tracking/Actions";
import { DelayDiagnosis } from "@/components/tracking/DelayDiagnosis";
import { BenefitRecords } from "@/components/tracking/BenefitRecords";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatDate, formatDateTime } from "@/lib/utils";
import { toast } from "@/store/ui";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { gatherAudit } from "@/services/applications";
import { canWithdraw, currentSource, diagnoseDelay, latestNotice, nextAction, pushBenefitReminders, pushDelayNotice, staleness, withdrawApplication } from "@/services/tracking";

const BENEFIT_STATUSES = ["approved", "disbursement_pending", "benefit_received", "closed"];
const POST_SUBMIT = ["handoff_pending", "submission_pending", "submitted", "verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending"];

export default function TrackingPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const { app, scheme } = useApplicationCtx(id);
  const docs = useDocuments((s) => s.docs);
  const apps = useApplications((s) => s.apps);
  const answers = useProfile((s) => (app ? s.subjects[app.subjectId]?.answers : undefined));
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  useEffect(() => { registerApplicationHelp(); }, []);

  const audit = useMemo(() => (app ? gatherAudit(id, locale)?.audit ?? null : null), [id, app, docs, apps, answers, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  // Deduped notifications: overdue delay + upcoming saved benefit dates.
  useEffect(() => {
    if (!app || !scheme) return;
    if (diagnoseDelay({ app, scheme, audit, locale }).overdue === true) pushDelayNotice(app);
    if (app.benefitRecords.length) pushBenefitReminders(app);
  }, [app, scheme, audit, locale]);

  if (!app || !scheme) {
    return <EmptyState title={t("applications.notFound")} body={t("applications.notFoundBody")} action={<Button href={ROUTES.applications}>{t("applications.title")}</Button>} />;
  }
  if (!app.versions.length) return <PageSkeleton />;

  const st = staleness(app);
  const src = currentSource(app);
  const next = nextAction(app);
  const notice = latestNotice(app);
  const confirmed = app.submissions.filter((s) => s.status === "confirmed");
  const withdraw = canWithdraw(app);
  const postSubmit = POST_SUBMIT.includes(app.status);
  const preSend = ["draft", "ready_for_review", "consent_recorded"].includes(app.status);

  const doWithdraw = () => {
    setConfirmWithdraw(false);
    if (withdrawApplication(app.id).ok) toast({ tone: "info", text: t("applications.track.withdrawn") });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-forest md:text-3xl">{tx(scheme.title)}</h1>
          {app.isDemo && <DemoTag />}
        </div>
        <p className="text-sm text-muted">{tx(scheme.department)} · <span className="break-all">{app.id}</span></p>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={app.status} />
          {src && <SourceTag source={src} />}
        </div>
        <dl className="grid gap-x-8 gap-y-1 text-sm sm:grid-cols-3">
          <div><dt className="text-muted">{t("applications.track.lastUpdate")}</dt><dd className="font-medium">{st.lastEvent ? formatDateTime(st.lastEvent.observedAt, locale) : "-"}</dd></div>
          <div><dt className="text-muted">{t("applications.track.expected")}</dt><dd className="font-medium">{scheme.processingDays !== null ? t("applications.track.days", { n: scheme.processingDays }) : t("applications.track.noTimeline")}</dd></div>
          <div><dt className="text-muted">{t("applications.track.started")}</dt><dd className="font-medium">{formatDate(app.createdAt, locale)}</dd></div>
        </dl>
      </header>

      {st.stale && <Banner tone="warn" title={t("applications.track.staleTitle")}>{t("applications.track.staleBody", { days: st.daysSinceUpdate ?? 0 })}</Banner>}
      {st.unknownStatus && <Banner tone="info" title={t("applications.track.unknownTitle")}>{t("applications.track.unknownBody")}</Banner>}
      {scheme.verified === false && <Banner tone="info">{t("demo.unverified")}</Banner>}

      <Card tone="peach" className="space-y-3" aria-labelledby="what-next">
        <h2 id="what-next" className="text-lg font-bold text-forest">{t("applications.track.whatNext")}</h2>
        <p className="text-lg font-medium">{t(next.key)}</p>
        {next.href && <Button href={next.href} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("act.continue")}</Button>}
        <p className="text-xs text-muted">{t("applications.track.noPrediction")}</p>
      </Card>

      <SubmissionPanel app={app} scheme={scheme} canSend={false} />
      {confirmed.map((s) => <Receipt key={s.id} app={app} sub={s} schemeTitle={tx(scheme.title)} />)}

      {notice && (
        <Card className="space-y-2 border-warn">
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold text-forest"><MessageSquareWarning className="size-5 text-warn" aria-hidden />{t("applications.track.noticeTitle")}
            <span className="text-sm font-normal text-muted">{formatDate(notice.receivedAt, locale)}</span></h2>
          <p className="break-words text-sm">{notice.reasonSummary}</p>
          <p className="text-sm font-medium">{notice.deadline ? t("applications.corr.deadline", { date: formatDate(notice.deadline, locale) }) : t("applications.corr.noDeadline")}</p>
          <p className="text-xs text-muted">{t(notice.source === "demo-official" ? "applications.track.noticeDemo" : "applications.track.noticeCitizen")}</p>
          <Button variant={app.status === "correction_requested" ? "primary" : "secondary"} href={ROUTES.applicationCorrection(app.id)} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("applications.track.openCorrection")}</Button>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="space-y-3">
          <h2 className="text-lg font-bold text-forest">{t("applications.track.timeline")}</h2>
          <Timeline app={app} />
        </Card>
        <div className="space-y-5">
          <DemoSimulator app={app} />
          {postSubmit && <CitizenUpdateForm app={app} />}
        </div>
      </div>

      <History app={app} />

      <DelayDiagnosis app={app} scheme={scheme} audit={audit} />
      {BENEFIT_STATUSES.includes(app.status) && <BenefitRecords app={app} />}

      <Card className="no-print space-y-3">
        <h2 className="flex items-center gap-2 text-lg font-bold text-forest"><LifeBuoy className="size-5" aria-hidden />{t("applications.track.moreHelp")}</h2>
        <div className="flex flex-wrap gap-2">
          {preSend && <Button variant="secondary" href={ROUTES.applicationEdit(app.id)}>{t("act.edit")}</Button>}
          <Button variant="secondary" href={ROUTES.applicationPreview(app.id)} icon={<Eye className="size-4" aria-hidden />}>{t("applications.track.viewSummary")}</Button>
          <Button variant="secondary" href={ROUTES.applicationAudit(app.id)} icon={<ClipboardCheck className="size-4" aria-hidden />}>{t("applications.track.viewChecks")}</Button>
          {(app.status === "correction_requested" || notice) && <Button variant="secondary" href={ROUTES.applicationCorrection(app.id)} icon={<FileSearch className="size-4" aria-hidden />}>{t("applications.track.openCorrection")}</Button>}
          {postSubmit && <Button variant="secondary" href={ROUTES.applicationGrievance(app.id)} icon={<TriangleAlert className="size-4" aria-hidden />}>{t("applications.track.grievance")}</Button>}
          {scheme.officialApplyUrl && <Button variant="ghost" href={scheme.officialApplyUrl} external>{t("act.officialSite")}</Button>}
        </div>
        {withdraw !== "no" && (
          <div className="border-t border-line pt-3">
            {withdraw === "yes"
              ? <Button variant="ghost" onClick={() => setConfirmWithdraw(true)}>{t("applications.track.withdraw")}</Button>
              : <p className="text-sm text-muted">{t("applications.track.withdrawOfficial")}</p>}
          </div>
        )}
      </Card>

      <Modal open={confirmWithdraw} onClose={() => setConfirmWithdraw(false)} title={t("applications.track.withdrawTitle")} closeLabel={t("act.close")}
        footer={<><Button variant="secondary" onClick={() => setConfirmWithdraw(false)}>{t("act.cancel")}</Button><Button variant="danger" onClick={doWithdraw}>{t("applications.track.withdrawConfirm")}</Button></>}>
        <p>{t("applications.track.withdrawBody")}</p>
      </Modal>
    </div>
  );
}

