"use client";
import { useState } from "react";
import Link from "next/link";
import { Download, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Banner, Button, Card, Modal, PageSkeleton, ProgressBar } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { profileCompletion } from "@/lib/profile-fields";
import { formatDateTime } from "@/lib/utils";
import { exportProfile, requestDeletion, setProcessingConsent } from "@/services/profile";
import { ActiveSubjectBanner } from "./ActiveSubjectBanner";
import { LifeEvents } from "./LifeEvents";
import { ProfileSummary } from "./ProfileSummary";
import { SubjectSwitcher } from "./SubjectSwitcher";
import { useActiveSubject } from "./useSubject";

/** /profile: editable summary with provenance, completion, consent, export, deletion request and life events. */
export function ProfilePage() {
  const { t, locale } = useT();
  const { user, subject, isSelf, ready } = useActiveSubject();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!ready || !user || !subject) return <PageSkeleton />;
  const c = profileCompletion(subject.answers);
  const hasData = Object.keys(subject.answers).length > 0;

  const download = async () => {
    const { filename, json } = await exportProfile(user.id, subject.id);
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
    toast({ tone: "success", text: t("onboarding.profile.exported") });
  };
  const remove = async () => {
    setBusy(true);
    await requestDeletion(user.id, subject.id);
    setBusy(false); setConfirmDelete(false);
    toast({ tone: "info", text: t("onboarding.profile.deleted") });
  };
  const toggleConsent = async () => {
    await setProcessingConsent(user.id, subject.id, !subject.consentToProcess);
    toast({ tone: "info", text: t(subject.consentToProcess ? "onboarding.consent.withdrawnToast" : "onboarding.consent.givenToast") });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold md:text-4xl">{t("onboarding.profile.title")}</h1>
          <p className="mt-1 text-muted">{t("onboarding.profile.intro")}</p>
        </div>
        <SubjectSwitcher />
      </div>
      <ActiveSubjectBanner subject={subject} isSelf={isSelf} />

      <Card className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-baseline justify-between"><p className="font-semibold">{t("onboarding.completion")}</p><p className="text-xl font-bold text-forest">{c.pct}%</p></div>
          <ProgressBar value={c.pct} label={t("onboarding.completion")} tone="green" />
          <p className="text-sm text-muted">{t("onboarding.completionDetail", { done: c.done, total: c.total })}</p>
          {c.pct < 100 && <Button href={ROUTES.onboarding} variant="secondary" size="sm">{t("onboarding.profile.continue")}</Button>}
        </div>
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5 text-forest" aria-hidden />{t("onboarding.consent.title")}</p>
          <p className="flex flex-wrap items-center gap-2 text-sm">
            <Badge tone={subject.consentToProcess ? "success" : "warn"}>{subject.consentToProcess ? t("onboarding.consent.given") : t("onboarding.consent.notGiven")}</Badge>
            {subject.consentAt && <span className="text-muted">{formatDateTime(subject.consentAt, locale)}</span>}
          </p>
          <Button variant="secondary" size="sm" onClick={toggleConsent}>{subject.consentToProcess ? t("onboarding.consent.withdraw") : t("onboarding.consent.give")}</Button>
          <p className="text-xs text-muted">{t("onboarding.profile.updatedAt", { date: formatDateTime(subject.updatedAt, locale) })}</p>
        </div>
      </Card>

      {hasData ? <ProfileSummary subject={subject} /> : (
        <Banner tone="info" title={t("onboarding.profile.emptyTitle")} action={<Button href={ROUTES.onboarding} size="sm">{t("onboarding.profile.start")}</Button>}>{t("onboarding.profile.emptyBody")}</Banner>
      )}

      <LifeEvents subject={subject} actorId={user.id} />

      <Card className="space-y-3">
        <h2 className="text-xl font-bold">{t("onboarding.profile.dataTitle")}</h2>
        <p className="text-sm text-muted">{t("onboarding.profile.dataBody")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={download} icon={<Download className="size-5" aria-hidden />}>{t("onboarding.profile.export")}</Button>
          <Button variant="danger" onClick={() => setConfirmDelete(true)} icon={<Trash2 className="size-5" aria-hidden />}>{t("onboarding.profile.requestDelete")}</Button>
        </div>
        <p className="text-sm"><Link href={ROUTES.family} className="font-semibold text-brand-strong underline">{t("nav.family")}</Link></p>
      </Card>

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t("onboarding.profile.deleteTitle")} closeLabel={t("act.close")}
        footer={<><Button variant="secondary" onClick={() => setConfirmDelete(false)} disabled={busy}>{t("act.cancel")}</Button><Button variant="danger" onClick={remove} loading={busy}>{t("onboarding.profile.deleteConfirm")}</Button></>}>
        <p>{t("onboarding.profile.deleteBody")}</p>
        <p className="mt-2 text-sm text-muted">{t("onboarding.profile.deleteNote")}</p>
      </Modal>
    </div>
  );
}
