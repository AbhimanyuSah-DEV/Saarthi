"use client";
import { Suspense, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, CalendarClock, ExternalLink, ListChecks, ShieldCheck } from "lucide-react";
import { Badge, Banner, Button, EmptyState, PageSkeleton, SectionTitle, Select } from "@/components/ui";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { isRecommendable } from "@/lib/eligibility/engine";
import { fieldLabel } from "@/lib/profile-fields";
import { buildRoadmap, type Roadmap, type RoadmapStep } from "@/lib/roadmap";
import { registerPageHelp } from "@/lib/ai/page-help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { Scheme } from "@/lib/types";
import { formatDate } from "@/lib/utils";
import { useDocuments } from "@/store/documents";
import { applyHref } from "./ApplyTab";
import { answerHref } from "./ConditionRow";
import { MatchBadge } from "./MatchBadge";
import { SubjectBanner } from "./SubjectBanner";
import { ROADMAP_PAGE_HELP } from "./pageHelp";
import { trackUnknowns } from "./track";
import { useMatches } from "./useMatches";

export function RoadmapView() {
  return <Suspense fallback={<div className="mx-auto max-w-4xl p-6"><PageSkeleton /></div>}><Inner /></Suspense>;
}

function Inner() {
  const { t, tx, locale } = useT();
  const router = useRouter();
  const params = useSearchParams();
  const ctx = useMatches();
  const vaultAll = useDocuments((s) => s.docs);
  const schemeId = params.get("scheme") ?? "";
  const scheme = getScheme(schemeId);
  useEffect(() => { registerPageHelp({ routePrefix: ROUTES.roadmap, suggestions: ROADMAP_PAGE_HELP }); }, []);

  const vault = useMemo(() => vaultAll.filter((d) => d.ownerId === ctx.profile?.id), [vaultAll, ctx.profile?.id]);
  const plans = useMemo(() => {
    if (!ctx.results) return {} as Record<string, Roadmap>;
    return Object.fromEntries(SCHEMES.filter((s) => isRecommendable(s)).map((s) => [s.id, buildRoadmap(s, ctx.results![s.id], ctx.answers, vault)]));
  }, [ctx.results, ctx.answers, vault]);
  const plan = scheme ? plans[scheme.id] : undefined;
  useEffect(() => { if (scheme && ctx.results) trackUnknowns(ctx.results[scheme.id], locale); }, [scheme, ctx.results, locale]);

  const answerTo = answerHref(!!ctx.profile?.onboarding.completedAt);
  const go = (id: string) => router.replace(id ? `${ROUTES.roadmap}?scheme=${id}` : ROUTES.roadmap, { scroll: false });

  if (!ctx.hasProfile || !ctx.results) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-8">
        <SectionTitle as="h1">{t("schemes.roadmapTitle")}</SectionTitle>
        <SubjectBanner profile={ctx.profile} />
        <EmptyState icon={<ListChecks className="size-6" aria-hidden />} title={t("schemes.roadmapEmptyTitle")} body={t("schemes.roadmapEmptyBody")} action={<Button href={answerTo}>{t("schemes.answerQuestions")}</Button>} />
      </div>
    );
  }

  const near = SCHEMES.filter((s) => plans[s.id] && ctx.results![s.id].overall !== "APPEARS_TO_MATCH" && plans[s.id].achievable);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-5 p-4 pb-16 md:p-8">
      <SectionTitle as="h1">{t("schemes.roadmapTitle")}</SectionTitle>
      <SubjectBanner profile={ctx.profile} />
      <Banner tone="info" title={<span className="inline-flex items-center gap-1.5"><ShieldCheck className="size-4" aria-hidden />{t("schemes.trueInfoTitle")}</span>}>{t("schemes.trueInfoBody")}</Banner>

      <label className="block space-y-1.5">
        <span className="block text-sm font-semibold">{t("schemes.roadmapPick")}</span>
        <Select value={schemeId} onChange={(e) => go(e.target.value)}>
          <option value="">{t("schemes.roadmapNear")}</option>
          {SCHEMES.map((s) => <option key={s.id} value={s.id}>{tx(s.title)}</option>)}
        </Select>
      </label>

      {!scheme || !plan ? (
        near.length === 0 ? (
          <EmptyState title={t("schemes.roadmapNoneTitle")} body={t("schemes.roadmapNoneBody")} action={<Button href={ROUTES.schemes}>{t("schemes.browseAll")}</Button>} />
        ) : (
          <section className="space-y-3">
            <p className="text-sm text-muted">{t("schemes.roadmapNearBody")}</p>
            <ul className="grid gap-3 sm:grid-cols-2">
              {near.map((s) => {
                const p = plans[s.id];
                return (
                  <li key={s.id} className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4">
                    <MatchBadge overall={ctx.results![s.id].overall} className="self-start" />
                    <p className="font-bold text-forest">{tx(s.title)}</p>
                    <p className="text-sm text-muted">{t("schemes.stepsCount", { n: p.steps.filter((x) => x.kind !== "apply").length })}</p>
                    <Button href={`${ROUTES.roadmap}?scheme=${s.id}`} variant="secondary" size="sm" iconRight={<ArrowRight className="size-4" aria-hidden />} className="mt-auto self-start">{t("schemes.openRoadmap")}</Button>
                  </li>
                );
              })}
            </ul>
          </section>
        )
      ) : (
        <PlanView scheme={scheme} plan={plan} answerTo={answerTo} overall={ctx.results[scheme.id].overall} />
      )}
    </div>
  );
}

function PlanView({ scheme, plan, answerTo, overall }: { scheme: Scheme; plan: Roadmap; answerTo: string; overall: "APPEARS_TO_MATCH" | "NEEDS_INFO" | "DOES_NOT_MATCH" }) {
  const { t, tx } = useT();
  return (
    <section className="space-y-4" aria-labelledby="plan-h">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="plan-h" className="text-xl font-bold">{tx(scheme.title)}</h2>
        <MatchBadge overall={overall} />
        <Link href={ROUTES.scheme(scheme.id)} className="text-sm font-semibold text-brand-strong underline">{t("act.viewDetails")}</Link>
      </div>
      {!plan.achievable && (
        <Banner tone="warn" title={t("schemes.notAchievableTitle")}>{t("schemes.notAchievableBody", { n: plan.blockers })}</Banner>
      )}
      {plan.readyToApply && <Banner tone="success" title={t("schemes.readyTitle")}>{t("schemes.readyBody")}</Banner>}
      <p className="text-sm text-muted">{t("schemes.orderNote")}</p>
      <ol className="space-y-3">
        {plan.steps.map((s, i) => <StepCard key={s.id} step={s} index={i + 1} plan={plan} scheme={scheme} answerTo={answerTo} />)}
      </ol>
    </section>
  );
}

function StepCard({ step, index, plan, scheme, answerTo }: { step: RoadmapStep; index: number; plan: Roadmap; scheme: Scheme; answerTo: string }) {
  const { t, tx, locale } = useT();
  const doc = step.docType ? DOC_CATALOG[step.docType] : null;
  const after = step.dependsOn.filter((d) => d.startsWith("doc:")).map((d) => DOC_CATALOG[d.slice(4) as keyof typeof DOC_CATALOG]).filter(Boolean);
  let title = "";
  let body: React.ReactNode = null;
  switch (step.kind) {
    case "answer":
      title = t("schemes.stepAnswer", { field: tx(fieldLabel(step.field ?? "")) });
      body = <><p className="text-sm text-muted">{t("schemes.stepAnswerBody")} {step.ruleText ? `(${tx(step.ruleText)})` : ""}</p>
        <Button href={answerTo} variant="soft" size="sm" className="mt-2">{t("schemes.answerThis", { field: tx(fieldLabel(step.field ?? "")) })}</Button></>;
      break;
    case "wait":
      title = step.date ? t("schemes.stepWaitDate", { date: formatDate(step.date, locale) }) : t("schemes.stepWaitYears", { n: step.yearsAway ?? 0 });
      body = <p className="text-sm text-muted"><CalendarClock className="mr-1 inline size-4" aria-hidden />{step.ruleText ? tx(step.ruleText) : ""} · {t("schemes.stepWaitBody")}</p>;
      break;
    case "unmet":
      title = t("schemes.stepUnmet", { rule: step.ruleText ? tx(step.ruleText) : "" });
      body = <><p className="text-sm text-muted">{t("schemes.stepUnmetBody")}</p>
        <Button href={ROUTES.helpAssistance} variant="soft" size="sm" className="mt-2">{t("schemes.findHelp")}</Button></>;
      break;
    case "document":
      title = t("schemes.stepDoc", { doc: doc ? tx(doc.label) : "" });
      body = doc && (
        <div className="space-y-1.5 text-sm">
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={step.docNecessity === "required" ? "brand" : "info"}>{t(`state.${step.docNecessity}`)}</Badge>
            <Badge tone={step.docState === "expired" ? "danger" : "neutral"}>{t(`doc.${step.docState}`)}</Badge>
          </div>
          <p>{tx(doc.howToGet)}</p>
          {step.alternatives && step.alternatives.length > 0 && <p className="text-muted">{t("schemes.alternatives")}: {step.alternatives.map((a) => tx(DOC_CATALOG[a].label)).join(", ")}</p>}
          {after.length > 0 && <p className="text-muted">{t("schemes.afterDocs", { docs: after.map((d) => tx(d.label)).join(", ") })}</p>}
          <div className="flex flex-wrap gap-2 pt-1">
            {doc.officialUrl && <a href={doc.officialUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[var(--tap)] items-center gap-1 font-semibold text-info underline">{t("act.officialSite")}<ExternalLink className="size-3.5" aria-hidden /><span className="sr-only">{t("schemes.opensNewTab")}</span></a>}
            <Link href={ROUTES.documents} className="inline-flex min-h-[var(--tap)] items-center font-semibold text-brand-strong underline">{t("schemes.addToVault")}</Link>
          </div>
        </div>
      );
      break;
    case "apply":
      title = t("schemes.stepApply");
      body = <><p className="text-sm text-muted">{t("schemes.stepApplyBody")}</p>
        <Button href={applyHref(scheme.id)} size="sm" className="mt-2" iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("schemes.startApplication")}</Button></>;
      break;
  }
  void plan;
  return (
    <li className="flex items-start gap-3 rounded-xl border border-line bg-white p-4">
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-peach font-bold text-brand-strong" aria-hidden>{index}</span>
      <div className="min-w-0 flex-1">
        <h3 className="font-bold text-forest"><span className="sr-only">{t("schemes.step", { n: index })}: </span>{title}</h3>
        {body}
      </div>
    </li>
  );
}
