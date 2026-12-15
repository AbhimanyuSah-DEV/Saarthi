"use client";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui";
import { TalkButton } from "@/components/layout/TalkButton";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

export function FinalCta() {
  const { t } = useT();
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-[1280px] px-4 pb-4 pt-4 md:px-8">
      <div className="rounded-[2rem] bg-[radial-gradient(ellipse_at_top_right,#FDE2CC,#FFF0E4_60%)] px-6 py-12 text-center md:px-12 md:py-16">
        <h2 id="cta-title" className="text-3xl font-extrabold md:text-4xl">{t("landing.cta.title")}</h2>
        <p className="mx-auto mt-3 max-w-xl text-lg text-muted">{t("landing.cta.sub")}</p>
        <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button href={ROUTES.language} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />}>{t("nav.getStarted")}</Button>
          <TalkButton variant="pill" className="min-h-14! border-2 border-brand text-lg" />
        </div>
      </div>
    </section>
  );
}
