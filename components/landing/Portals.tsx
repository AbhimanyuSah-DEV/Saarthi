"use client";
import { ExternalLink } from "lucide-react";
import { useT } from "@/lib/i18n/useT";

/** Official portals only (no phone numbers: they change and we cannot verify them here). */
export const OFFICIAL_PORTALS: { key: string; url: string }[] = [
  { key: "landing.portal.myscheme", url: "https://www.myscheme.gov.in/" },
  { key: "landing.portal.umang", url: "https://web.umang.gov.in/" },
  { key: "landing.portal.serviceonline", url: "https://serviceonline.gov.in/" },
  { key: "landing.portal.digilocker", url: "https://www.digilocker.gov.in/" },
  { key: "landing.portal.nsap", url: "https://nsap.nic.in/" },
  { key: "landing.portal.pmkisan", url: "https://pmkisan.gov.in/" },
  { key: "landing.portal.india", url: "https://www.india.gov.in/" },
];
export const CYBERCRIME_URL = "https://cybercrime.gov.in/";

export function PortalList() {
  const { t } = useT();
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {[...OFFICIAL_PORTALS, { key: "landing.portal.cyber", url: CYBERCRIME_URL }].map((p) => (
        <li key={p.url}>
          <a href={p.url} target="_blank" rel="noopener noreferrer" className="flex min-h-[var(--tap)] items-center justify-between gap-3 rounded-card border border-line bg-white px-4 py-3 font-medium hover:border-brand hover:bg-peach/50">
            <span>{t(p.key)}</span>
            <ExternalLink className="size-4 shrink-0 text-brand-strong" aria-hidden />
            <span className="sr-only">{t("landing.portal.opens")}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}
