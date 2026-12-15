"use client";
import { FlaskConical } from "lucide-react";
import { Badge } from "@/components/ui";
import { PageHeader } from "@/components/landing/PageHeader";
import { Section } from "@/components/landing/Section";
import { ImpactLive } from "@/components/landing/ImpactLive";
import { useT } from "@/lib/i18n/useT";

export default function ImpactPage() {
  const { t } = useT();
  return (
    <>
      <PageHeader title={t("landing.impact.title")} sub={t("landing.impact.sub")} />
      <Section id="measures" title={t("landing.impact.measures")}>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <li key={n} className="rounded-panel border border-line bg-white p-5 shadow-card">
              <h3 className="text-lg font-bold">{t(`landing.impact.m${n}`)}</h3>
              <p className="mt-2 text-muted">{t(`landing.impact.m${n}d`)}</p>
            </li>
          ))}
        </ul>
        <p className="mt-5 max-w-3xl text-sm text-muted">{t("landing.impact.m.note")}</p>
      </Section>

      <Section id="hypothesis" tone="peach">
        <div className="max-w-3xl rounded-panel border-2 border-dashed border-brand/40 bg-white p-6 md:p-8">
          <Badge tone="warn" icon={<FlaskConical className="size-3.5" aria-hidden />}>{t("landing.impact.hyp.badge")}</Badge>
          <h2 className="mt-3 text-2xl font-bold">{t("landing.impact.hyp.title")}</h2>
          <p className="mt-3 text-lg">{t("landing.impact.hyp.body")}</p>
        </div>
      </Section>

      <Section id="live"><ImpactLive /></Section>
    </>
  );
}
