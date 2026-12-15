"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Banner, PageSkeleton } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useProfile } from "@/store/profile";
import { trackBarrier } from "@/store/analytics";
import {
  QUESTION_BY_ID, REVIEW_ID, firstQuestionId, nextQuestionId, prevQuestionId, questionForField, sectionProgress, visibleQuestions,
  type SectionId,
} from "@/data/questions";
import { setPointer } from "@/services/profile";
import { ActiveSubjectBanner } from "./ActiveSubjectBanner";
import { MobileProgress, Stepper } from "./Stepper";
import { QuestionScreen, type Mode } from "./QuestionScreen";
import { ReviewStep } from "./ReviewStep";
import { useActiveSubject } from "./useSubject";

/**
 * Adaptive onboarding wizard. The resume pointer, mode and every answer live in the profile store, so a refresh
 * lands on the exact question, language / mode switches never lose data, and each person (self / family) has their own state.
 */
export function OnboardingWizard() {
  const { subject, user, isSelf, ready } = useActiveSubject();
  if (!ready || !subject || !user) return <PageSkeleton />;
  return <Wizard key={subject.id} subjectId={subject.id} actorId={user.id} isSelf={isSelf} />;
}

function Wizard({ subjectId, actorId, isSelf }: { subjectId: string; actorId: string; isSelf: boolean }) {
  const { t } = useT();
  const subject = useProfile((s) => s.subjects[subjectId]);
  const setSessionMode = useSession((s) => s.setOnboardingMode);
  const locale = useSession((s) => s.locale);
  const [currentId, setCurrentId] = useState<string>(() => {
    const p = subject.onboarding.currentQuestionId;
    if (p === REVIEW_ID || (!p && subject.onboarding.completedAt)) return REVIEW_ID;
    if (p && QUESTION_BY_ID[p]) {
      const visible = visibleQuestions(subject.answers).some((x) => x.id === p);
      return visible ? p : nextQuestionId(subject.answers, p);
    }
    return firstQuestionId(subject.answers);
  });
  const [mode, setMode] = useState<Mode>(subject.onboarding.mode);
  const touched = useRef(false);
  const currentRef = useRef(currentId);
  useEffect(() => { currentRef.current = currentId; }, [currentId]);

  useEffect(() => { setPointer(subjectId, currentId); }, [subjectId, currentId]);

  // abandonment: only when the user actually did something this session and has not finished
  useEffect(() => {
    const onHide = () => {
      const s = useProfile.getState().subjects[subjectId];
      if (touched.current && s && !s.onboarding.completedAt && currentRef.current !== REVIEW_ID) {
        trackBarrier({ stage: "onboarding", reason: "onboarding_abandoned", detail: `at_${currentRef.current}`, language: locale });
        touched.current = false;
      }
    };
    window.addEventListener("pagehide", onHide);
    return () => { window.removeEventListener("pagehide", onHide); onHide(); };
  }, [subjectId, locale]);

  const answers = subject.answers;
  const visible = visibleQuestions(answers);
  const q = currentId === REVIEW_ID ? null : QUESTION_BY_ID[currentId];
  const index = q ? Math.max(1, visible.findIndex((x) => x.id === q.id) + 1) : visible.length;
  const section: SectionId = q ? q.section : "review";

  const freshAnswers = () => useProfile.getState().subjects[subjectId]?.answers ?? {};
  const go = useCallback((id: string) => { touched.current = true; setCurrentId(id); window.scrollTo({ top: 0 }); }, []);
  const changeMode = (m: Mode) => {
    setMode(m); setSessionMode(m); setPointer(subjectId, currentRef.current, m);
  };
  const jump = (s: SectionId) => {
    const first = visibleQuestions(freshAnswers()).find((x) => x.section === s);
    if (first) go(first.id);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-10">
      <aside aria-label={t("onboarding.stepper")} className="space-y-4">
        <Stepper current={section} progress={sectionProgress(answers)} onJump={jump} />
        <MobileProgress current={section} index={index} total={visible.length} />
      </aside>
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <ActiveSubjectBanner subject={subject} isSelf={isSelf} />
        <p className="sr-only" role="status" aria-live="polite">{q ? t("onboarding.q.counter", { n: index, m: visible.length }) : t("onboarding.review.title")}</p>
        {!isSelf && <Banner tone="info">{t("onboarding.subject.guardianNote")}</Banner>}
        {q ? (
          <QuestionScreen
            key={q.id} q={q} subjectId={subjectId} answers={answers} mode={mode} onModeChange={changeMode} index={index} total={visible.length}
            onAdvance={() => go(nextQuestionId(freshAnswers(), q.id))}
            onBack={prevQuestionId(answers, q.id) ? () => go(prevQuestionId(freshAnswers(), q.id) as string) : null}
          />
        ) : (
          <ReviewStep subject={subject} actorId={actorId} onBack={prevQuestionId(answers, REVIEW_ID) ? () => go(prevQuestionId(freshAnswers(), REVIEW_ID) as string) : null}
            onAnswerMissing={(id) => go(questionForField(id)?.id ?? id)} />
        )}
      </div>
    </div>
  );
}
