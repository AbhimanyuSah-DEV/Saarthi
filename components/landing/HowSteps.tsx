"use client";
import { ArrowRight, ClipboardList, FileCheck2, ListChecks } from "lucide-react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { Section } from "./Section";

/** 3-step explainer (PRD 4.1). */
export function HowSteps({ showCta = true }: { showCta?: boolean }) {
  const { t } = useT();
  const steps = [
    { icon: ClipboardList, title: t("landing.how.s1.title"), body: t("landing.how.s1.body") },
    { icon: ListChecks, title: t("landing.how.s2.title"), body: t("landing.how.s2.body") },
    { icon: FileCheck2, title: t("landing.how.s3.title"), body: t("landing.how.s3.body") },
  ];
  return (
    <Section id="how" eyebrow={t("landing.how.eyebrow")} title={t("landing.how.title")}>
      <ol className="grid gap-5 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="relative rounded-panel border border-line bg-white p-6 shadow-card">
            <div className="mb-4 flex items-center gap-3">
              <span className="grid size-10 place-items-center rounded-full bg-brand text-lg font-extrabold text-white" aria-hidden>{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-xl bg-peach text-brand-strong"><Icon className="size-6" aria-hidden /></span>
            </div>
            <h3 className="text-xl font-bold">{title}</h3>
            <p className="mt-2 text-muted">{body}</p>
          </li>
        ))}
      </ol>
      {showCta && (
        <div className="mt-8">
          <Button href={ROUTES.howItWorks} variant="secondary" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("landing.how.cta")}</Button>
        </div>
      )}
    </Section>
  );
}
