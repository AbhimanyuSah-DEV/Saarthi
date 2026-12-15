"use client";
import { ArrowRight, Check, ChevronLeft } from "lucide-react";
import Link from "next/link";
import { AuthCard, AuthHeading } from "@/components/auth/AuthParts";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { homePathFor } from "@/services/auth";
import type { Locale } from "@/lib/types";

const OPTIONS: { locale: Locale; glyph: string; name: string }[] = [
  { locale: "en", glyph: "Aa", name: "English" },
  { locale: "hi", glyph: "आ", name: "हिन्दी" },
  { locale: "mr", glyph: "अ", name: "मराठी" },
];

export default function LanguagePage() {
  const { t, locale } = useT();
  const setLocale = useSession((s) => s.setLocale);
  const user = useSession((s) => s.user);
  const hydrated = useHydrated();
  const continueHref = hydrated && user ? homePathFor(user) : ROUTES.signup;

  return (
    <div className="pt-2 md:pt-6">
      <AuthCard size="md" className="relative">
        <Link href={ROUTES.home} aria-label={t("act.goHome")} className="absolute left-4 top-4 grid size-11 place-items-center rounded-full text-ink hover:bg-peach">
          <ChevronLeft className="size-6" aria-hidden />
        </Link>
        <div className="pt-6"><AuthHeading title={t("auth.lang.title")} sub={t("auth.lang.sub")} /></div>
        <div role="radiogroup" aria-label={t("auth.lang.group")} className="grid grid-cols-3 gap-3 md:gap-5">
          {OPTIONS.map((o) => {
            const sel = locale === o.locale;
            return (
              <button key={o.locale} type="button" role="radio" aria-checked={sel} lang={o.locale} onClick={() => setLocale(o.locale)}
                className={cn("relative flex min-h-32 flex-col items-center justify-center gap-2 rounded-card border-2 bg-white px-2 py-5 text-center transition-all md:min-h-36",
                  sel ? "border-brand bg-peach shadow-card ring-4 ring-brand/15" : "border-line hover:border-[#d9c7b8] hover:bg-canvas")}>
                <span className={cn("text-3xl font-semibold md:text-4xl", sel ? "text-brand-strong" : "text-brand")} aria-hidden>{o.glyph}</span>
                <span className="text-base font-bold md:text-lg">{o.name}</span>
                {sel && (
                  <span className="absolute right-2 top-2 grid size-6 place-items-center rounded-full bg-brand text-white">
                    <Check className="size-4" strokeWidth={3} aria-hidden /><span className="sr-only">{t("lang.selected")}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-5 text-center text-sm text-muted" aria-live="polite">{t("auth.lang.current", { lang: t(`lang.${locale}`) })}</p>
        <div className="mt-6 flex justify-center">
          <Button href={continueHref} size="lg" iconRight={<ArrowRight className="size-5" aria-hidden />} className="w-full sm:w-72">{t("act.continue")}</Button>
        </div>
        <ol className="mt-6 flex items-center justify-center gap-2" aria-label={t("auth.step", { n: 1, total: 3 })}>
          {[0, 1, 2].map((i) => (
            <li key={i} aria-current={i === 0 ? "step" : undefined} className={cn("h-2 rounded-full transition-all", i === 0 ? "w-6 bg-brand" : "w-2 bg-[#e5ded4]")}>
              <span className="sr-only">{t("auth.step", { n: i + 1, total: 3 })}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-center text-sm text-muted">{t("auth.lang.note")}</p>
      </AuthCard>
    </div>
  );
}
