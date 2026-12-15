"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, ListChecks, Route as RouteIcon } from "lucide-react";
import { Banner, Button, EmptyState, SectionTitle, Tabs } from "@/components/ui";
import { SCHEMES } from "@/data/schemes.seed";
import { isRecommendable } from "@/lib/eligibility/engine";
import { fieldLabel } from "@/lib/profile-fields";
import { registerPageHelp } from "@/lib/ai/page-help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { EligibilityResult, Scheme } from "@/lib/types";
import { useSavedIds } from "@/store/bookmarks";
import { CompareTray } from "./CompareTray";
import { answerHref } from "./ConditionRow";
import { SchemeCard } from "./SchemeCard";
import { SubjectBanner } from "./SubjectBanner";
import { MY_SCHEMES_PAGE_HELP } from "./pageHelp";
import { trackUnknowns } from "./track";
import { useMatches } from "./useMatches";

type TabId = "qualify" | "info" | "saved" | "not";

export function MySchemes() {
  const { t, locale } = useT();
  const ctx = useMatches();
  const saved = useSavedIds(ctx.user?.id);
  const [tab, setTab] = useState<TabId>("qualify");
  useEffect(() => { registerPageHelp({ routePrefix: ROUTES.mySchemes, suggestions: MY_SCHEMES_PAGE_HELP }); }, []);

  const groups = useMemo(() => {
    const r = ctx.results;
    const now = new Date();
    const open = SCHEMES.filter((s) => isRecommendable(s, now));
    return {
      qualify: r ? open.filter((s) => r[s.id].overall === "APPEARS_TO_MATCH") : [],
      info: r ? open.filter((s) => r[s.id].overall === "NEEDS_INFO") : [],
      saved: SCHEMES.filter((s) => saved.includes(s.id)),
      not: r ? SCHEMES.filter((s) => r[s.id].overall === "DOES_NOT_MATCH" || !isRecommendable(s, now)) : [],
    };
  }, [ctx.results, saved]);

  useEffect(() => {
    if (tab !== "info" || !ctx.results) return;
    groups.info.forEach((s) => trackUnknowns(ctx.results![s.id], locale));
  }, [tab, groups.info, ctx.results, locale]);

  const answerTo = answerHref(!!ctx.profile?.onboarding.completedAt);
  const who = ctx.profile?.displayName ?? "";

  if (!ctx.hasProfile || !ctx.results) {
    return (
      <div className="mx-auto w-full max-w-6xl space-y-5 p-4 md:p-8">
        <SectionTitle as="h1">{t("schemes.myTitle")}</SectionTitle>
        <SubjectBanner profile={ctx.profile} />
        <EmptyState icon={<ListChecks className="size-6" aria-hidden />} title={t("schemes.myEmptyTitle")} body={t("schemes.myEmptyBody")}
          action={<Button href={answerTo}>{t("schemes.answerQuestions")}</Button>} />
        {groups.saved.length > 0 && (
          <><h2 className="text-lg font-bold">{t("schemes.tabSaved")}</h2><Grid items={groups.saved} results={null} /></>
        )}
        <CompareTray />
      </div>
    );
  }

  const results = ctx.results;
  const list = groups[tab];
  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 p-4 pb-32 md:p-8 md:pb-32">
      <SectionTitle as="h1" action={
        <div className="flex flex-wrap gap-2">
          <Button href={ROUTES.benefits} variant="secondary" size="sm" icon={<Calculator className="size-4" aria-hidden />}>{t("schemes.benefitsLink")}</Button>
          <Button href={ROUTES.roadmap} variant="secondary" size="sm" icon={<RouteIcon className="size-4" aria-hidden />}>{t("schemes.roadmapLink")}</Button>
        </div>}>
        {ctx.isDependent ? t("schemes.myTitleFor", { name: who }) : t("schemes.myTitle")}
      </SectionTitle>
      <SubjectBanner profile={ctx.profile} />
      <p className="-mt-2 text-muted">{t("match.provisional")}</p>
      <Tabs label={t("schemes.myTabs")} value={tab} onChange={(v) => setTab(v as TabId)} tabs={[
        { id: "qualify", label: t("match.appears"), count: groups.qualify.length },
        { id: "info", label: t("match.needsInfo"), count: groups.info.length },
        { id: "saved", label: t("schemes.tabSaved"), count: groups.saved.length },
        { id: "not", label: t("match.doesNot"), count: groups.not.length },
      ]} />
      <div role="tabpanel" aria-label={t("schemes.myTabs")}>
        {tab === "info" && groups.info.length > 0 && (
          <Banner tone="info" className="mb-4" action={<Button href={answerTo} size="sm">{t("schemes.answerQuestions")}</Button>}>{t("schemes.infoTabHint")}</Banner>
        )}
        {list.length === 0 ? (
          <EmptyState title={t(`schemes.empty.${tab}`)} body={t(`schemes.emptyBody.${tab}`)}
            action={tab === "info" || tab === "qualify" ? <Button href={answerTo}>{t("schemes.answerQuestions")}</Button> : <Button href={ROUTES.schemes}>{t("schemes.browseAll")}</Button>} />
        ) : (
          <Grid items={list} results={results} tab={tab} answerTo={answerTo} />
        )}
      </div>
      <CompareTray />
    </div>
  );
}

function Grid({ items, results, tab, answerTo }: { items: Scheme[]; results: Record<string, EligibilityResult> | null; tab?: TabId; answerTo?: string }) {
  const { t, tx: text } = useT();
  return (
    <ul className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((s) => {
        const r = results?.[s.id];
        let extra: React.ReactNode = null;
        if (r && tab === "info" && r.unknownMandatory.length) {
          extra = (
            <div className="rounded-lg bg-warn-soft p-3 text-sm">
              <p className="font-semibold text-warn">{t("schemes.missingTitle")}</p>
              <ul className="mt-1 list-disc pl-5">{r.unknownMandatory.map((e) => <li key={e.conditionId}>{text(fieldLabel(e.field === "age" ? "dob" : e.field))}</li>)}</ul>
              {answerTo && <Link href={answerTo} className="mt-2 inline-flex min-h-[var(--tap)] items-center font-semibold text-brand-strong underline">{t("schemes.answerMissing")}</Link>}
            </div>
          );
        } else if (r && tab === "not") {
          extra = (
            <div className="rounded-lg bg-[#F1EFEA] p-3 text-sm">
              <p className="font-semibold">{t("schemes.whyNotTitle")}</p>
              {r.unmetMandatory.length > 0
                ? <ul className="mt-1 list-disc pl-5">{r.unmetMandatory.map((e) => <li key={e.conditionId}>{text(e.ruleText)}{e.observedLabel ? ` (${t("schemes.observed", { value: e.observedLabel === "yes" ? t("act.yes") : e.observedLabel === "no" ? t("act.no") : e.observedLabel })})` : ""}</li>)}</ul>
                : <p className="mt-1">{t("schemes.closedReason")}</p>}
              <Link href={`${ROUTES.roadmap}?scheme=${s.id}`} className="mt-2 inline-flex min-h-[var(--tap)] items-center font-semibold text-brand-strong underline">{t("schemes.seeRoadmap")}</Link>
            </div>
          );
        }
        return <li key={s.id}><SchemeCard scheme={s} match={r?.overall ?? null} extra={extra} /></li>;
      })}
    </ul>
  );
}
