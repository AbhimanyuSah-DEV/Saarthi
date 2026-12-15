"use client";
import { ArrowRight, CircleCheck, CircleHelp } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { EligibilityResult, Scheme } from "@/lib/types";

/** Scheme card for matches. Wording is always "may qualify" / "more information needed", never "eligible". */
export function SchemeMatchCard({ scheme, result }: { scheme: Scheme; result: EligibilityResult }) {
  const { t, tx } = useT();
  const appears = result.overall === "APPEARS_TO_MATCH";
  const missing = result.unknownMandatory.slice(0, 2);
  return (
    <li className="flex flex-col overflow-hidden rounded-card border border-line bg-white shadow-card">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={scheme.image} alt="" className="h-32 w-full object-cover" loading="lazy" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <Badge tone={appears ? "success" : "warn"} icon={appears ? <CircleCheck className="size-3.5" aria-hidden /> : <CircleHelp className="size-3.5" aria-hidden />} className="self-start">
          {appears ? t("match.appears") : t("match.needsInfo")}
        </Badge>
        <h3 className="text-lg font-bold leading-snug text-forest">{tx(scheme.title)}</h3>
        <p className="text-sm text-muted">{tx(scheme.benefit.description)}</p>
        {!appears && missing.length > 0 && (
          <p className="text-sm"><span className="font-semibold">{t("onboarding.results.needs")}</span> {missing.map((m) => tx(m.ruleText)).join("; ")}</p>
        )}
        <p className="text-xs text-muted">{t("demo.unverified")}</p>
        <Button href={ROUTES.scheme(scheme.id)} variant="secondary" size="sm" className="mt-auto min-h-[var(--tap)] self-start" iconRight={<ArrowRight className="size-4" aria-hidden />}>
          {t("act.viewDetails")}<span className="sr-only">: {tx(scheme.title)}</span>
        </Button>
      </div>
    </li>
  );
}
