"use client";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

/**
 * Welcome banner (Reference B). Photo choice (set by `bannerKind`): the wide portrait for male / unknown gender,
 * otherwise a peach gradient with the family photo. Decorative images (alt="").
 */
export function WelcomeBanner({ name, kind, easy }: { name: string; kind: "ramesh" | "family"; easy: boolean }) {
  const { t } = useT();
  const src = kind === "ramesh" ? "/images/banner-ramesh.jpg" : "/images/hero-family.jpg";
  return (
    <section aria-labelledby="dash-welcome" className={cn("relative isolate overflow-hidden rounded-panel border border-peach-deep bg-gradient-to-r from-peach via-peach to-[#ffd9bd]", easy ? "min-h-52" : "min-h-44 md:min-h-52")}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" loading="eager" className="absolute inset-y-0 right-0 -z-10 h-full w-full object-cover opacity-25 [mask-image:linear-gradient(to_right,transparent,black_45%)] md:w-3/5 md:opacity-100" />
      <div className="relative max-w-xl space-y-2 p-6 md:p-10">
        <h1 id="dash-welcome" className={cn("font-bold text-forest", easy ? "text-4xl" : "text-3xl md:text-4xl")}>
          {name ? t("dashboard.namaste", { name }) : t("dashboard.namasteAnon")} <span aria-hidden>👋</span>
        </h1>
        <p className={cn("text-ink", easy ? "text-xl" : "text-base md:text-lg")}>{t("dashboard.tagline")}</p>
      </div>
    </section>
  );
}
