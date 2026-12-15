"use client";
import Link from "next/link";
import { LogIn, ListChecks } from "lucide-react";
import { Banner, Button, Card } from "@/components/ui";
import { fieldLabel } from "@/lib/profile-fields";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { EligibilityResult, Scheme } from "@/lib/types";
import { EvidenceRow, RuleRow, answerHref } from "./ConditionRow";
import { MatchBadge } from "./MatchBadge";
import { flattenConditions } from "./helpers";
import type { MatchContext } from "./useMatches";

export function EligibilityTab({ scheme, result, ctx }: { scheme: Scheme; result: EligibilityResult | null; ctx: MatchContext }) {
  const { t, tx } = useT();
  const loggedIn = ctx.hydrated && !!ctx.user;
  const answerTo = answerHref(!!ctx.profile?.onboarding.completedAt);
  const source = { url: scheme.sourceUrl, checkedAt: scheme.checkedAt, sourceDate: scheme.sourceDate };

  if (!ctx.hasProfile || !result) {
    const rules = flattenConditions(scheme.rules);
    return (
      <div className="space-y-4">
        <Banner tone="info" title={loggedIn ? t("schemes.noProfileTitle") : t("schemes.anonTitle")}
          action={loggedIn
            ? <Button href={answerTo} size="sm" icon={<ListChecks className="size-4" aria-hidden />}>{t("schemes.answerQuestions")}</Button>
            : <Button href={`${ROUTES.login}?next=${encodeURIComponent(ROUTES.scheme(scheme.id))}`} size="sm" icon={<LogIn className="size-4" aria-hidden />}>{t("nav.login")}</Button>}>
          {loggedIn ? t("schemes.noProfileBody") : t("schemes.anonBody")}
        </Banner>
        <h3 className="text-lg font-bold">{t("schemes.rulesTitle")}</h3>
        <p className="text-sm text-muted">{t("schemes.rulesIntro")}</p>
        <ul className="space-y-3">{rules.map((r) => <RuleRow key={r.cond.id} cond={r.cond} inOrGroup={r.inOrGroup} source={source} />)}</ul>
        <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
      </div>
    );
  }

  const unknown = result.evidence.filter((e) => e.result === "UNKNOWN");
  const missing = unknown.filter((e) => e.mandatory);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <MatchBadge overall={result.overall} className="text-sm" />
        {ctx.isDependent && ctx.profile && <span className="text-sm text-muted">{t("schemes.matchFor", { name: ctx.profile.displayName })}</span>}
      </div>
      {result.provisional && <Banner tone="warn" title={t("match.provisional")}>{t("schemes.provisionalBody")}</Banner>}
      {missing.length > 0 && (
        <Card tone="peach">
          <h3 className="text-lg font-bold">{t("schemes.missingTitle")}</h3>
          <p className="mt-1 text-sm text-muted">{t("schemes.missingBody")}</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm font-semibold">
            {missing.map((e) => <li key={e.conditionId}>{tx(fieldLabel(e.field === "age" ? "dob" : e.field))}</li>)}
          </ul>
          <div className="mt-4"><Button href={answerTo} icon={<ListChecks className="size-4" aria-hidden />}>{t("schemes.answerMissing")}</Button></div>
        </Card>
      )}
      <p className="text-sm text-muted">{t("schemes.mandatoryExplain")}</p>
      <ul className="space-y-3">{result.evidence.map((ev) => <EvidenceRow key={ev.conditionId} ev={ev} answerTo={answerTo} />)}</ul>
      {result.overall === "DOES_NOT_MATCH" && (
        <p className="text-sm text-muted">{t("schemes.unmetHint")} <Link href={`${ROUTES.roadmap}?scheme=${scheme.id}`} className="font-semibold text-brand-strong underline">{t("schemes.seeRoadmap")}</Link></p>
      )}
      <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
    </div>
  );
}
