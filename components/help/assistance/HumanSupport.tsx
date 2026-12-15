"use client";
import { Bot, UserRoundCheck } from "lucide-react";
import { Banner, Button, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { trackBarrier } from "@/store/analytics";
import { useAssistant } from "@/store/ui";

/** Honest human-support section: no live human channel exists in this demo. */
export function HumanSupport() {
  const { t, locale } = useT();
  const openAssistant = useAssistant((s) => s.openAssistant);
  return (
    <section aria-labelledby="human-title" className="space-y-3">
      <h2 id="human-title" className="text-xl font-bold">{t("help.assist.humanTitle")}</h2>
      <Banner tone="info" title={t("help.assist.humanNoLive")}>{t("help.assist.humanNoLiveBody")}</Banner>
      <div className="grid gap-4 md:grid-cols-2">
        <Card tone="peach" className="space-y-3">
          <div className="flex items-center gap-3"><UserRoundCheck className="size-6 text-brand-strong" aria-hidden /><h3 className="text-lg font-bold">{t("help.assist.operatorTitle")}</h3></div>
          <p className="text-sm">{t("help.assist.operatorBody")}</p>
          <Button href={ROUTES.access} onClick={() => trackBarrier({ stage: "matching", reason: "assistance_requested", detail: "help_operator_session", language: locale })}>{t("help.assist.operatorBtn")}</Button>
        </Card>
        <Card className="space-y-3">
          <div className="flex items-center gap-3"><Bot className="size-6 text-brand-strong" aria-hidden /><h3 className="text-lg font-bold">{t("help.assist.aiTitle")}</h3></div>
          <p className="text-sm">{t("help.assist.aiBody")}</p>
          <Button variant="secondary" onClick={() => openAssistant()}>{t("help.assist.aiBtn")}</Button>
        </Card>
      </div>
    </section>
  );
}
