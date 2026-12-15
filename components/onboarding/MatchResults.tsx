"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Circle, LoaderCircle, Sparkles } from "lucide-react";
import { Banner, Button, Card, EmptyState, PageSkeleton, ProgressBar } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { matchSummary, notifyMatches, type MatchSummary } from "@/services/profile";
import { ActiveSubjectBanner } from "./ActiveSubjectBanner";
import { SchemeMatchCard } from "./SchemeMatchCard";
import { useActiveSubject } from "./useSubject";

const STAGES = ["read", "extract", "match", "check"] as const;

/** "Verifying your details..." (short; honours reduced motion; skippable) then "We found N schemes that may suit you". */
export function MatchResults() {
  const { subject, user, isSelf, ready } = useActiveSubject();
  if (!ready || !subject || !user) return <PageSkeleton />;
  return <Results key={subject.id} subjectId={subject.id} userId={user.id} isSelf={isSelf} />;
}

function Results({ subjectId, userId, isSelf }: { subjectId: string; userId: string; isSelf: boolean }) {
  const { t } = useT();
  const subject = useActiveSubject().subject!;
  const [stage, setStage] = useState(0);
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [failed, setFailed] = useState(false);
  const [skip, setSkip] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const notified = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const step = reduced ? 120 : 650;
    const timers = [1, 2, 3, 4].map((n) => setTimeout(() => { if (alive) setStage(n); }, n * step));
    matchSummary(subjectId).then((s) => { if (alive) { setSummary(s); setFailed(false); } }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; timers.forEach(clearTimeout); };
  }, [subjectId, attempt]);

  const done = !!summary && (skip || stage >= 4);
  useEffect(() => {
    if (done && summary && notified.current !== subjectId) { notified.current = subjectId; notifyMatches(userId, subjectId, summary, isSelf); }
  }, [done, summary, subjectId, userId, isSelf]);

  if (failed) {
    return <Banner tone="danger" title={t("state.error")} action={<Button size="sm" onClick={() => { setStage(0); setAttempt((a) => a + 1); }}>{t("act.retry")}</Button>}>{t("onboarding.results.errorFix")}</Banner>;
  }

  if (!done) {
    const pct = Math.min(stage, 4) * 25;
    return (
      <Card className="mx-auto max-w-xl space-y-6 p-6 text-center md:p-10">
        <div className="mx-auto grid size-20 place-items-center rounded-full bg-peach text-brand"><Sparkles className="size-9" aria-hidden /></div>
        <h1 className="text-2xl font-bold md:text-3xl">{t("onboarding.verify.title")}</h1>
        <div>
          <ProgressBar value={pct} label={t("onboarding.verify.title")} />
          <p className="mt-2 text-lg font-bold text-brand-strong" aria-live="polite">{pct}%</p>
        </div>
        <ol className="mx-auto max-w-xs space-y-3 text-left">
          {STAGES.map((s, i) => {
            const state = i < stage ? "done" : i === stage ? "now" : "todo";
            return (
              <li key={s} className={cn("flex items-center gap-3", state === "todo" && "text-muted")}>
                {state === "done" ? <Check className="size-5 text-forest" aria-hidden /> : state === "now" ? <LoaderCircle className="size-5 animate-spin text-brand" aria-hidden /> : <Circle className="size-5" aria-hidden />}
                <span className="font-medium">{t(`onboarding.verify.${s}`)}</span>
                <span className="sr-only">{state === "done" ? t("onboarding.step.done") : state === "now" ? t("onboarding.step.current") : t("onboarding.step.todo")}</span>
              </li>
            );
          })}
        </ol>
        <Button variant="ghost" onClick={() => setSkip(true)}>{t("onboarding.verify.skip")}</Button>
      </Card>
    );
  }

  const s = summary!;
  const title = s.total === 0 ? t("onboarding.results.none") : s.total === 1 ? t("onboarding.results.title1") : t("onboarding.results.title", { n: s.total });
  return (
    <div className="space-y-6">
      <ActiveSubjectBanner subject={subject} isSelf={isSelf} />
      <div className="space-y-1">
        <h1 className="text-3xl font-bold md:text-4xl" tabIndex={-1}>{title}</h1>
        <p className="text-muted">{t("onboarding.results.subtitle")}</p>
      </div>
      {s.provisional && (
        <Banner tone="info" title={t("match.provisional")}
          action={<Button size="sm" variant="secondary" href={ROUTES.onboarding}>{t("onboarding.results.answerMore")}</Button>}>
          {t("onboarding.results.provisionalNote", { pct: s.completionPct })}
        </Banner>
      )}
      {s.total === 0 ? (
        <EmptyState title={t("onboarding.results.none")} body={t("onboarding.results.noneBody")} action={<Button href={ROUTES.onboarding}>{t("onboarding.results.answerMore")}</Button>} />
      ) : (
        <>
          {([["appears", s.mayQualify, "match.appears"], ["needs", s.needsInfo, "match.needsInfo"]] as const).map(([k, list, label]) =>
            list.length === 0 ? null : (
              <section key={k} aria-labelledby={`grp-${k}`} className="space-y-3">
                <h2 id={`grp-${k}`} className="text-xl font-bold">{t(label)} <span className="text-muted">({list.length})</span></h2>
                <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {list.map((sch) => <SchemeMatchCard key={sch.id} scheme={sch} result={s.results[sch.id]} />)}
                </ul>
              </section>
            ))}
        </>
      )}
      <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
      <Card tone="peach" className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold">{t("onboarding.results.nextTitle")}</h2>
          <p className="text-muted">{t("onboarding.results.nextBody")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button href={ROUTES.documents + "/upload"} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("onboarding.results.upload")}</Button>
          <Button href={ROUTES.dashboard} variant="ghost" size="lg">{t("act.skip")}</Button>
        </div>
      </Card>
    </div>
  );
}
