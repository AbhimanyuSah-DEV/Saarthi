"use client";
import { ArrowRight, Languages, Lock, Mic, UserRound } from "lucide-react";
import { Button } from "@/components/ui";
import { TalkButton } from "@/components/layout/TalkButton";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

/** Photo-led hero (Reference A): huge Saarthi, Hindi tagline, headline, primary + voice CTA, then the feature strip. */
export function Hero() {
  const { t } = useT();
  const strip = [
    { icon: Mic, title: t("landing.strip.voice"), sub: t("landing.strip.voiceSub") },
    { icon: Languages, title: t("landing.strip.multi"), sub: t("landing.strip.multiSub") },
    { icon: UserRound, title: t("landing.strip.personal"), sub: t("landing.strip.personalSub") },
    { icon: Lock, title: t("landing.strip.secure"), sub: t("landing.strip.secureSub") },
  ];
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden bg-[linear-gradient(100deg,#FFF3E8_0%,#FFF8F1_55%,#FFFCF8_100%)]">
      {/* Photo bleeds off the right edge; its left side fades into the page so the peach swoosh in the artwork flows into the background. */}
      <div className="pointer-events-none relative mx-auto -mb-2 mt-6 w-full max-w-xl px-4 lg:absolute lg:inset-y-0 lg:right-0 lg:mt-0 lg:mb-0 lg:w-[54%] lg:max-w-none lg:px-0 lg:order-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/hero-trio.jpg" alt={t("landing.hero.photoAlt")} width={1422} height={1168} fetchPriority="high"
          className="h-full w-full rounded-3xl object-cover object-[60%_40%] lg:rounded-none lg:[mask-image:linear-gradient(to_right,transparent_0%,#000_22%)]" />
      </div>

      <div className="relative mx-auto grid max-w-[1280px] px-4 pb-4 pt-6 md:px-8 md:pt-10 lg:min-h-[34rem] lg:grid-cols-[1fr_1fr]">
        <div className="max-w-xl self-center py-4 lg:py-8">
          <h1 id="hero-title" className="text-ink">
            <span className="block text-6xl font-extrabold leading-none tracking-tight text-brand sm:text-7xl">Saarthi</span>
            <span lang="hi" className="mt-2 block text-2xl font-semibold text-brand-strong md:text-3xl">{t("brand.tagline")}</span>
            <span className="mt-5 block text-3xl font-extrabold leading-[1.1] text-ink md:text-5xl">{t("landing.hero.title")}</span>
          </h1>
          <p className="mt-4 max-w-md text-lg text-ink/80">{t("landing.hero.sub")}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Button href={ROUTES.language} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("nav.getStarted")}</Button>
            <TalkButton variant="pill" className="min-h-14! border-2 border-brand text-lg" />
          </div>
          <p className="mt-3 text-sm text-muted">{t("landing.hero.independent")}</p>
        </div>
      </div>

      <div className="relative mx-auto max-w-[1280px] px-4 pb-8 pt-2 md:px-8">
        <ul className="grid grid-cols-2 gap-4 rounded-panel border border-line/60 bg-white/95 p-4 shadow-card backdrop-blur md:p-5 lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-line">
          {strip.map(({ icon: Icon, title, sub }) => (
            <li key={title} className="flex items-center gap-3 lg:px-6 lg:first:pl-2">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-peach text-brand-strong"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0"><span className="block font-bold leading-tight">{title}</span><span className="block text-sm text-muted">{sub}</span></span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
