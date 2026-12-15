"use client";
import Link from "next/link";
import { useMemo } from "react";
import { Accessibility, ArrowRight, Baby, GraduationCap, HeartHandshake, Hammer, Wheat, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui";
import { SCHEMES } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatNumber } from "@/lib/utils";
import { Section } from "./Section";
import { populationGroups, type PopulationGroup } from "./populationGroups";

const ICON: Record<PopulationGroup["id"], LucideIcon> = {
  seniors: HeartHandshake, farmers: Wheat, students: GraduationCap, women: Baby, disability: Accessibility, workers: Hammer,
};

/** Population categories with real counts computed from SCHEMES. */
export function Populations() {
  const { t, locale } = useT();
  const groups = useMemo(() => populationGroups(), []);
  return (
    <Section id="who" eyebrow={t("landing.pop.eyebrow")} title={t("landing.pop.title")}>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {groups.map((g) => {
          const Icon = ICON[g.id];
          return (
            <li key={g.id}>
              <Link href={ROUTES.schemes} className="group flex h-full items-center gap-4 rounded-panel border border-line bg-white p-5 shadow-card transition-shadow hover:shadow-pop">
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-peach text-brand-strong"><Icon className="size-7" aria-hidden /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-lg font-bold text-forest">{t(g.labelKey)}</span>
                  <span className="block text-sm text-muted">{t("landing.pop.count", { n: formatNumber(g.count, locale) })}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-brand-strong transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="mt-5 max-w-3xl text-sm text-muted">{t("landing.pop.note", { total: formatNumber(SCHEMES.length, locale) })}</p>
      <div className="mt-6"><Button href={ROUTES.schemes} variant="secondary">{t("landing.pop.browse")}</Button></div>
    </Section>
  );
}
