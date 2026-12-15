"use client";
import { Globe } from "lucide-react";
import { useSession } from "@/store/session";
import { useT } from "@/lib/i18n/useT";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

const LOCALES: Locale[] = ["en", "hi", "mr"];

/** Compact language dropdown. Switching never touches user data (acceptance test: no data loss). */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useT();
  const setLocale = useSession((s) => s.setLocale);
  return (
    <label className={cn("relative inline-flex items-center", className)}>
      <span className="sr-only">{t("lang.choose")}</span>
      <Globe className="pointer-events-none absolute left-3 size-4 text-muted" aria-hidden />
      <select value={locale} onChange={(e) => setLocale(e.target.value as Locale)} className="min-h-10 appearance-none rounded-xl border border-line bg-white pl-9 pr-8 text-sm font-medium focus:border-brand">
        {LOCALES.map((l) => <option key={l} value={l} lang={l}>{t(`lang.${l}`)}</option>)}
      </select>
    </label>
  );
}
