"use client";
import { ArrowRight, Ban } from "lucide-react";
import { Button } from "@/components/ui";
import { PageHeader } from "@/components/landing/PageHeader";
import { Section } from "@/components/landing/Section";
import { HowSteps } from "@/components/landing/HowSteps";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

export default function HowItWorksPage() {
  const { t } = useT();
  const stages = [1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <>
      <PageHeader title={t("landing.page.how.title")} sub={t("landing.page.how.sub")} />
      <HowSteps showCta={false} />
      <Section id="stages" tone="white" title={t("landing.page.how.stages")}>
        <ol className="relative max-w-3xl space-y-0">
          {stages.map((n) => (
            <li key={n} className="relative flex gap-4 pb-8 last:pb-0">
              {n < stages.length && <span aria-hidden className="absolute left-[1.15rem] top-10 h-[calc(100%-2.5rem)] w-0.5 bg-peach-deep" />}
              <span className="z-10 grid size-10 shrink-0 place-items-center rounded-full bg-brand font-bold text-white" aria-hidden>{n}</span>
              <div>
                <h3 className="text-lg font-bold">{t(`landing.page.how.stage${n}`)}</h3>
                <p className="mt-1 text-muted">{t(`landing.page.how.d${n}`)}</p>
              </div>
            </li>
          ))}
        </ol>
      </Section>
      <Section id="limits" title={t("landing.page.how.limits.title")}>
        <ul className="grid max-w-4xl gap-3">
          {[1, 2, 3, 4].map((n) => (
            <li key={n} className="flex items-start gap-3 rounded-card border border-line bg-white p-4">
              <Ban className="mt-0.5 size-5 shrink-0 text-danger" aria-hidden /><span>{t(`landing.page.how.l${n}`)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-3xl text-sm text-muted">{t("disclaimer.eligibility")}</p>
        <div className="mt-8"><Button href={ROUTES.language} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("landing.page.how.cta")}</Button></div>
      </Section>
    </>
  );
}
