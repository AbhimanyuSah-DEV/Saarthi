"use client";
import { Accessibility, Check, ShieldCheck } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { Section } from "./Section";

export function Trust() {
  const { t } = useT();
  const cols = [
    { icon: Accessibility, title: t("landing.trust.a.title"), keys: [1, 2, 3, 4, 5].map((n) => `landing.trust.a.${n}`) },
    { icon: ShieldCheck, title: t("landing.trust.p.title"), keys: [1, 2, 3, 4, 5].map((n) => `landing.trust.p.${n}`) },
  ];
  return (
    <Section id="trust" tone="pale" eyebrow={t("landing.trust.eyebrow")} title={t("landing.trust.title")}>
      <div className="grid gap-6 md:grid-cols-2">
        {cols.map(({ icon: Icon, title, keys }) => (
          <div key={title} className="rounded-panel border border-[#cfe3cb] bg-white p-6 shadow-card">
            <h3 className="mb-4 flex items-center gap-3 text-xl font-bold">
              <span className="grid size-11 place-items-center rounded-xl bg-pale text-forest"><Icon className="size-6" aria-hidden /></span>{title}
            </h3>
            <ul className="space-y-3">
              {keys.map((k) => (
                <li key={k} className="flex items-start gap-3">
                  <Check className="mt-1 size-5 shrink-0 text-forest" aria-hidden /><span>{t(k)}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}
