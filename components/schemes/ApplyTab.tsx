"use client";
import { ExternalLink, ArrowRight, Info } from "lucide-react";
import { Banner, Button, DemoTag } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { Scheme } from "@/lib/types";
import { seedText } from "./seedText";

export const applyHref = (id: string) => `/apply?scheme=${encodeURIComponent(id)}`;

export function ApplyTab({ scheme }: { scheme: Scheme }) {
  const { t, locale } = useT();
  const cap = scheme.capability;
  return (
    <div className="space-y-5">
      <ol className="space-y-3">
        {scheme.howToApply.map((s, i) => (
          <li key={i} className="flex items-start gap-3 rounded-xl border border-line bg-white p-4">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-peach font-bold text-brand-strong" aria-hidden>{i + 1}</span>
            <p className="pt-0.5"><span className="sr-only">{t("schemes.step", { n: i + 1 })}: </span>{seedText(s, locale)}</p>
          </li>
        ))}
      </ol>
      <Banner tone={cap === "live" ? "success" : "info"} title={<span className="inline-flex flex-wrap items-center gap-2">{t(`mode.${cap}`)}{cap === "sandbox" && <DemoTag />}</span>}>
        {t(`schemes.cap.${cap}`)}
      </Banner>
      <div className="flex flex-wrap gap-3">
        <Button href={applyHref(scheme.id)} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("schemes.startApplication")}</Button>
        <Button href={scheme.officialApplyUrl} external variant="secondary" size="lg" iconRight={<ExternalLink className="size-4" aria-hidden />}>
          {t("act.officialSite")}<span className="sr-only"> {t("schemes.opensNewTab")}</span>
        </Button>
      </div>
      <p className="flex items-start gap-2 text-sm text-muted"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />{t("schemes.applyNote")}</p>
    </div>
  );
}
