"use client";
import { ClipboardCheck, FileStack, Languages, Mic, Route, ShieldCheck } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { Section } from "./Section";

export function Highlights() {
  const { t } = useT();
  const items = [
    { icon: Mic, k: "voice" }, { icon: Languages, k: "multi" }, { icon: ShieldCheck, k: "match" },
    { icon: FileStack, k: "docs" }, { icon: ClipboardCheck, k: "check" }, { icon: Route, k: "track" },
  ] as const;
  return (
    <Section id="features" tone="white" eyebrow={t("landing.feat.eyebrow")} title={t("landing.feat.title")}>
      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {items.map(({ icon: Icon, k }) => (
          <li key={k} className="rounded-panel border border-line bg-canvas p-6">
            <span className="mb-4 grid size-12 place-items-center rounded-xl bg-peach text-brand-strong"><Icon className="size-6" aria-hidden /></span>
            <h3 className="text-lg font-bold">{t(`landing.feat.${k}.title`)}</h3>
            <p className="mt-2 text-muted">{t(`landing.feat.${k}.body`)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
