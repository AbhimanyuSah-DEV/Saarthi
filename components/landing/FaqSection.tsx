"use client";
import { useT } from "@/lib/i18n/useT";
import { Section } from "./Section";
import { FaqList } from "./Faq";

export function FaqSection() {
  const { t } = useT();
  return (
    <Section id="faq" eyebrow={t("landing.faq.eyebrow")} title={t("landing.faq.title")}>
      <FaqList className="max-w-4xl" />
    </Section>
  );
}
