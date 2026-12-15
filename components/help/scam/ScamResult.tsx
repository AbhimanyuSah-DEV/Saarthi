"use client";
import { CircleAlert, ExternalLink, Phone, ShieldAlert, ShieldQuestion, TriangleAlert } from "lucide-react";
import { Badge, Banner, Button, Card } from "@/components/ui";
import { SCHEMES } from "@/data/schemes.seed";
import { useT } from "@/lib/i18n/useT";
import type { ScamAnalysis, ScamLevel } from "@/lib/scam-heuristics";
import { cn } from "@/lib/utils";
import { PlainUrl } from "../PlainUrl";

export const CYBERCRIME_URL = "https://cybercrime.gov.in/";
export const CYBERCRIME_HELPLINE = "1930";

const LEVEL_STYLE: Record<ScamLevel, { tone: string; icon: typeof ShieldAlert }> = {
  few: { tone: "bg-info-soft text-info border-info/30", icon: ShieldQuestion },
  some: { tone: "bg-warn-soft text-warn border-warn/30", icon: TriangleAlert },
  strong: { tone: "bg-danger-soft text-danger border-danger/30", icon: CircleAlert },
};

export function ScamResult({ analysis }: { analysis: ScamAnalysis }) {
  const { t, tx } = useT();
  const { level, signals, urls, schemes, actions } = analysis;
  const L = LEVEL_STYLE[level];
  const Icon = L.icon;
  return (
    <div className="space-y-5">
      <section className={cn("rounded-panel border-2 p-5 md:p-6", L.tone)} aria-labelledby="scam-level">
        <div className="flex items-start gap-3">
          <Icon className="mt-1 size-7 shrink-0" aria-hidden />
          <div className="min-w-0">
            <p className="text-sm font-semibold uppercase tracking-wide">{t("help.scam.resultLabel")}</p>
            <h2 id="scam-level" className="text-2xl font-bold !text-current">{t(`help.scam.level.${level}.title`)}</h2>
            <p className="mt-1 text-base">{t(`help.scam.level.${level}.body`)}</p>
          </div>
        </div>
        <p className="mt-4 rounded-xl bg-white/70 p-3 text-sm font-medium text-ink">{t("help.scam.notVerdict")}</p>
      </section>

      <Card className="space-y-3">
        <h3 className="text-lg font-semibold">{t("help.scam.reasonsTitle")}</h3>
        {signals.length === 0 ? (
          <p className="text-muted">{t("help.scam.noReasons")}</p>
        ) : (
          <ul className="space-y-3">
            {signals.map((s) => (
              <li key={s.code} className="flex gap-3 rounded-xl bg-[#faf7f2] p-3">
                <TriangleAlert className={cn("mt-0.5 size-5 shrink-0", s.critical ? "text-danger" : "text-warn")} aria-hidden />
                <div className="min-w-0">
                  <p className="font-semibold">{t(`help.scam.sig.${s.code}`)} {s.critical && <Badge tone="danger" className="ml-1 align-middle">{t("help.scam.serious")}</Badge>}</p>
                  <p className="text-sm text-muted">{t(`help.scam.sigx.${s.code}`)}</p>
                  {s.evidence && <p className="mt-1 break-words text-sm">{t("help.scam.found")} <q className="font-mono">{s.evidence}</q></p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {urls.length > 0 && (
        <Card className="space-y-3">
          <h3 className="text-lg font-semibold">{t("help.scam.linksTitle")}</h3>
          <Banner tone="warn">{t("help.scam.linksNote")}</Banner>
          <ul className="space-y-3">
            {urls.map((u) => (
              <li key={u.raw} className="space-y-2">
                <PlainUrl url={u.raw} />
                <div className="flex flex-wrap gap-1.5">
                  <Badge tone={u.official ? "info" : "warn"}>{u.official ? t("help.scam.domainOfficialLook") : t("help.scam.domainNotOfficial")}</Badge>
                  {u.flags.map((f) => <Badge key={f} tone="neutral">{t(`help.scam.sig.${f}`)}</Badge>)}
                </div>
              </li>
            ))}
          </ul>
          {urls.some((u) => u.official) && <p className="text-sm text-muted">{t("help.scam.officialLookNote")}</p>}
        </Card>
      )}

      {schemes.length > 0 && (
        <Card tone="peach" className="space-y-3">
          <h3 className="text-lg font-semibold">{t("help.scam.schemeTitle")}</h3>
          <p className="text-sm">{t("help.scam.schemeBody")}</p>
          <ul className="space-y-3">
            {schemes.map((sc) => {
              const scheme = SCHEMES.find((x) => x.id === sc.schemeId);
              if (!scheme) return null;
              return (
                <li key={sc.schemeId} className="space-y-2 rounded-xl bg-white p-3">
                  <p className="font-semibold">{tx(scheme.title)}</p>
                  <p className="text-sm text-muted">{t(`help.scam.linkStatus.${sc.linkStatus}`)}</p>
                  <Button href={sc.officialUrl} external variant="secondary" size="sm" iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("help.scam.openOfficial")}</Button>
                  <p className="break-all text-xs text-muted">{sc.officialUrl} · {t("demo.unverified")}</p>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card className="space-y-3">
        <h3 className="text-lg font-semibold">{t("help.scam.nextTitle")}</h3>
        <ol className="list-decimal space-y-2 pl-5">{actions.map((a) => <li key={a}>{t(`help.scam.act.${a}`)}</li>)}</ol>
      </Card>

      <Card tone="pale" className="space-y-3">
        <h3 className="text-lg font-semibold">{t("help.scam.reportTitle")}</h3>
        <p>{t("help.scam.reportBody")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button href={CYBERCRIME_URL} external variant="green" iconRight={<ExternalLink className="size-4" aria-hidden />}>{t("help.scam.reportPortal")}</Button>
          <span className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 font-semibold"><Phone className="size-5 text-forest" aria-hidden />{t("help.scam.helpline", { number: CYBERCRIME_HELPLINE })}</span>
        </div>
        <p className="text-sm text-muted">{t("help.scam.confirmOfficial")}</p>
      </Card>
    </div>
  );
}
