"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Calculator, ListChecks } from "lucide-react";
import { Banner, Button, Card, EmptyState, SectionTitle } from "@/components/ui";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { PERIODS, calculateBenefits, paymentsIn, type BenefitLine, type ExclusiveGroup, type PeriodMonths } from "@/lib/benefits";
import { registerPageHelp } from "@/lib/ai/page-help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn, formatINR } from "@/lib/utils";
import { answerHref } from "./ConditionRow";
import { benefitAmountText } from "./OverviewTab";
import { BENEFITS_PAGE_HELP } from "./pageHelp";
import { SubjectBanner } from "./SubjectBanner";
import { UnverifiedFlag } from "./UnverifiedFlag";
import { useMatches } from "./useMatches";

export function BenefitsView() {
  const { t, tx, locale } = useT();
  const ctx = useMatches();
  const [months, setMonths] = useState<PeriodMonths>(12);
  const [choices, setChoices] = useState<Record<string, string>>({});
  useEffect(() => { registerPageHelp({ routePrefix: ROUTES.benefits, suggestions: BENEFITS_PAGE_HELP }); }, []);

  const calc = useMemo(() => (ctx.results ? calculateBenefits(SCHEMES, ctx.results, { months, choices }) : null), [ctx.results, months, choices]);
  const name = (id: string) => tx(getScheme(id)?.title);
  const periodLabel = (m: number) => t("schemes.months", { n: m });
  const answerTo = answerHref(!!ctx.profile?.onboarding.completedAt);

  if (!ctx.hasProfile || !calc) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-5 p-4 md:p-8">
        <SectionTitle as="h1">{t("schemes.benefitsTitle")}</SectionTitle>
        <SubjectBanner profile={ctx.profile} />
        <EmptyState icon={<Calculator className="size-6" aria-hidden />} title={t("schemes.benefitsEmptyTitle")} body={t("schemes.benefitsEmptyBody")} action={<Button href={answerTo}>{t("schemes.answerQuestions")}</Button>} />
      </div>
    );
  }

  // Unverified indication: recurring cash amounts we could not confirm. Shown separately, never merged into the certain total.
  const indicative = calc.uncertain.flatMap((l) => {
    const b = getScheme(l.schemeId)?.benefit;
    if (!b || b.type !== "cash" || b.amount == null) return [];
    const n = paymentsIn(b.frequency, months);
    return n > 0 ? [{ id: l.schemeId, amount: b.amount, frequency: b.frequency, payments: n, total: b.amount * n }] : [];
  });
  const indicativeTotal = indicative.reduce((a, x) => a + x.total, 0);

  const lineCalc = (l: BenefitLine) => {
    const per = l.frequency === "monthly" ? t("unit.perMonth") : l.frequency === "quarterly" ? t("schemes.perQuarter") : t("unit.perYear");
    return t("schemes.calcLine", { amount: formatINR(l.amount, locale), per, n: l.payments, total: formatINR(l.total, locale) });
  };

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-8">
      <SectionTitle as="h1">{t("schemes.benefitsTitle")}</SectionTitle>
      <SubjectBanner profile={ctx.profile} />

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("schemes.periodLabel")}</legend>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t("schemes.periodLabel")}>
          {PERIODS.map((m) => (
            <label key={m} className={cn("flex min-h-[var(--tap)] cursor-pointer items-center rounded-xl border-2 px-4 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-info",
              months === m ? "border-brand bg-peach text-brand-strong" : "border-line bg-white")}>
              <input type="radio" name="period" className="sr-only" checked={months === m} onChange={() => setMonths(m)} />
              {periodLabel(m)}
            </label>
          ))}
        </div>
      </fieldset>

      <Card tone="pale" aria-live="polite">
        <p className="text-sm font-semibold text-forest">{t("schemes.headline", { months: periodLabel(months) })}</p>
        {calc.summable.length > 0 ? (
          <>
            <p className="mt-1 text-4xl font-bold text-forest md:text-5xl">{formatINR(calc.recurringTotal, locale)}</p>
            <p className="mt-1 text-sm font-medium text-forest">{t("schemes.estimateNote")}</p>
          </>
        ) : (
          <>
            <p className="mt-1 text-2xl font-bold text-forest">{t("schemes.noTotalTitle")}</p>
            <p className="mt-1 text-sm text-ink">{t("schemes.noTotalBody")}</p>
          </>
        )}
        <p className="mt-3 text-sm text-muted">{t("schemes.countedFrom", { n: calc.consideredIds.length })}</p>
      </Card>

      {calc.summable.length === 0 && indicative.length > 0 && (
        <Section title={t("schemes.indicativeTitle")} hint={t("schemes.indicativeHint")}>
          {indicative.map((x) => {
            const per = x.frequency === "monthly" ? t("unit.perMonth") : x.frequency === "quarterly" ? t("schemes.perQuarter") : t("unit.perYear");
            return <Item key={x.id} id={x.id} sub={`${t("schemes.calcLine", { amount: formatINR(x.amount, locale), per, n: x.payments, total: formatINR(x.total, locale) })} · ${t("schemes.amountUnconfirmed")}`} muted />;
          })}
          <li className="flex items-center justify-between gap-3 rounded-xl bg-[#F1EFEA] p-3 font-bold"><span>{t("schemes.indicativeTotal", { months: periodLabel(months) })}</span><span>{formatINR(indicativeTotal, locale)}</span></li>
        </Section>
      )}

      {calc.consideredIds.length === 0 && (
        <EmptyState icon={<ListChecks className="size-6" aria-hidden />} title={t("schemes.noMatchesTitle")} body={t("schemes.noMatchesBody")} action={<Button href={ROUTES.mySchemes}>{t("nav.mySchemes")}</Button>} />
      )}

      {calc.groups.length > 0 && (
        <section aria-labelledby="excl-h" className="space-y-3">
          <h2 id="excl-h" className="text-xl font-bold">{t("schemes.exclusiveTitle")}</h2>
          <p className="text-sm text-muted">{t("schemes.exclusiveBody")}</p>
          {calc.groups.map((g) => <ExclusiveChoice key={g.key} group={g} onChoose={(id) => setChoices((c) => ({ ...c, [g.key]: id }))} name={name} />)}
          <ul className="space-y-1 text-sm">
            {calc.excluded.map((e) => (
              <li key={e.schemeId} className="rounded-lg bg-[#F1EFEA] px-3 py-2">{t("schemes.excludedLine", { name: name(e.schemeId), kept: name(e.keptSchemeId) })}</li>
            ))}
          </ul>
        </section>
      )}

      {calc.summable.length > 0 && (
        <Section title={t("schemes.sumTitle")} hint={t("schemes.sumHint")}>
          {calc.summable.map((l) => <Item key={l.schemeId} id={l.schemeId} sub={lineCalc(l)} />)}
          <li className="flex items-center justify-between gap-3 rounded-xl bg-pale p-3 font-bold text-forest"><span>{t("schemes.totalLabel", { months: periodLabel(months) })}</span><span>{formatINR(calc.recurringTotal, locale)}</span></li>
        </Section>
      )}

      {calc.oneTime.length > 0 && (
        <Section title={t("schemes.oneTimeTitle")} hint={t("schemes.oneTimeHint")}>
          {calc.oneTime.map((l) => <Item key={l.schemeId} id={l.schemeId} sub={`${formatINR(l.amount, locale)} · ${t("unit.oneTime")}`} />)}
        </Section>
      )}
      {calc.coverage.length > 0 && (
        <Section title={t("schemes.coverageTitle")} hint={t("schemes.coverageHint")}>
          {calc.coverage.map((l) => { const s = getScheme(l.schemeId); return <Item key={l.schemeId} id={l.schemeId} sub={s ? tx(s.benefit.description) : ""} />; })}
        </Section>
      )}
      {calc.uncertain.length > 0 && (
        <Section title={t("schemes.uncertainTitle")} hint={t("schemes.uncertainHint")}>
          {calc.uncertain.map((l) => { const s = getScheme(l.schemeId); const txt = s ? benefitAmountText(s, t, locale) : null; return <Item key={l.schemeId} id={l.schemeId} sub={`${s ? tx(s.benefit.description) : ""}${txt ? ` · ${txt}` : ""}`} muted />; })}
        </Section>
      )}
      {calc.notCounted.length > 0 && (
        <Banner tone="info" action={<Button href={`${ROUTES.mySchemes}`} size="sm">{t("schemes.tabInfoShort")}</Button>}>{t("schemes.notCounted", { n: calc.notCounted.length })}</Banner>
      )}

      <Card>
        <h2 className="text-lg font-bold">{t("schemes.assumptionsTitle")}</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm">
          {["a1", "a2", "a3", "a4", "a5"].map((k) => <li key={k}>{t(`schemes.assume.${k}`, { months: periodLabel(months) })}</li>)}
        </ul>
        <UnverifiedFlag className="mt-3" />
      </Card>
      <p className="text-sm text-muted">{t("disclaimer.eligibility")}</p>
    </div>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="text-sm text-muted">{hint}</p>
      <ul className="space-y-2">{children}</ul>
    </section>
  );
}
function Item({ id, sub, muted }: { id: string; sub: string; muted?: boolean }) {
  const { tx } = useT();
  const s = getScheme(id);
  return (
    <li className={cn("rounded-xl border border-line bg-white p-3", muted && "bg-[#FAF8F4]")}>
      <Link href={ROUTES.scheme(id)} className="font-semibold text-forest hover:underline">{tx(s?.title)}</Link>
      <p className="text-sm text-muted">{sub}</p>
    </li>
  );
}
function ExclusiveChoice({ group, onChoose, name }: { group: ExclusiveGroup; onChoose: (id: string) => void; name: (id: string) => string }) {
  const { t, locale } = useT();
  return (
    <fieldset className="rounded-xl border border-line bg-white p-3">
      <legend className="px-1 text-sm font-semibold">{t("schemes.chooseOne")}</legend>
      <div className="space-y-1">
        {group.members.map((m) => {
          const s = getScheme(m);
          
          return (
            <label key={m} className="flex min-h-[var(--tap)] cursor-pointer items-center gap-3 rounded-lg px-2 hover:bg-peach">
              <input type="radio" name={`ex-${group.key}`} className="size-5 accent-[var(--color-brand)]" checked={group.chosen === m} onChange={() => onChoose(m)} />
              <span className="flex-1"><span className="font-semibold">{name(m)}</span>
                <span className="block text-sm text-muted">{s ? (benefitAmountText(s, t, locale) ?? t("schemes.amountNotFixed")) : ""}{s && !s.benefit.certain ? ` · ${t("schemes.amountUnconfirmed")}` : ""}{m === group.defaultChosen ? ` · ${t("schemes.defaultHighest")}` : ""}</span></span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
