"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ShieldCheck } from "lucide-react";
import { Banner, Button, Card, Checkbox, ProgressBar } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { profileCompletion } from "@/lib/profile-fields";
import { ROUTES } from "@/lib/routes";
import type { SubjectProfile } from "@/lib/types";
import { questionForField } from "@/data/questions";
import { completeOnboarding, setProcessingConsent } from "@/services/profile";
import { ProfileSummary } from "./ProfileSummary";

/** Final step: editable summary, explicit consent to process, completion %, and "Continue with incomplete profile". */
export function ReviewStep({ subject, actorId, onBack, onAnswerMissing }: { subject: SubjectProfile; actorId: string; onBack: (() => void) | null; onAnswerMissing: (questionId: string) => void }) {
  const { t } = useT();
  const router = useRouter();
  const [consent, setConsent] = useState(subject.consentToProcess);
  const [busy, setBusy] = useState(false);
  const c = profileCompletion(subject.answers);
  const incomplete = c.pct < 100;
  const firstMissing = c.missing.map((k) => questionForField(k)).find(Boolean);

  const finish = async () => {
    setBusy(true);
    if (!subject.consentToProcess) await setProcessingConsent(actorId, subject.id, true);
    completeOnboarding(subject.id);
    router.push(ROUTES.onboardingResults);
  };

  return (
    <div className="space-y-5">
      <Card className="space-y-3 p-5 md:p-8">
        <h1 className="text-2xl font-bold md:text-3xl">{t("onboarding.review.title")}</h1>
        <p className="text-muted">{t("onboarding.review.intro")}</p>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-semibold">{t("onboarding.completion")}</p>
            <p className="text-lg font-bold text-forest">{c.pct}%</p>
          </div>
          <ProgressBar value={c.pct} label={t("onboarding.completion")} tone="green" />
          <p className="text-sm text-muted">{t("onboarding.completionDetail", { done: c.done, total: c.total })}</p>
        </div>
        {incomplete && (
          <Banner tone="warn" title={t("onboarding.review.incompleteTitle")}
            action={firstMissing ? <Button size="sm" variant="secondary" onClick={() => onAnswerMissing(firstMissing.id)}>{t("onboarding.review.answerRest")}</Button> : undefined}>
            {t("onboarding.review.incompleteBody")}
          </Banner>
        )}
      </Card>

      <ProfileSummary subject={subject} />

      <Card tone="peach" className="space-y-3 p-5 md:p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold"><ShieldCheck className="size-5 text-forest" aria-hidden />{t("onboarding.consent.title")}</h2>
        <p className="text-sm">{t("onboarding.consent.body")}</p>
        <Checkbox checked={consent} onChange={setConsent} label={t("onboarding.consent.label")} />
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" onClick={() => onBack?.()} disabled={!onBack || busy} icon={<ArrowLeft className="size-5" aria-hidden />}>{t("act.back")}</Button>
        <Button className="ml-auto" size="lg" onClick={finish} disabled={!consent} loading={busy} iconRight={<ArrowRight className="size-5" aria-hidden />}>
          {incomplete ? t("onboarding.review.continueIncomplete") : t("onboarding.review.seeMatches")}
        </Button>
      </div>
      {!consent && <p className="text-right text-sm text-muted">{t("onboarding.consent.needed")}</p>}
    </div>
  );
}
