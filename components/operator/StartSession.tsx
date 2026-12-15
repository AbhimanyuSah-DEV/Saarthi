"use client";
import { useRouter } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Banner, DemoTag } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Card";
import { ClaimForm } from "@/components/access/ClaimForm";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

/** The operator enters the reference code the citizen gave them. No code, no data. */
export function StartSession() {
  const { t } = useT();
  const router = useRouter();
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold md:text-3xl">{t("operator.start.title")}<DemoTag>DEMO</DemoTag></h1>
        <p className="mt-1 text-muted">{t("operator.start.subtitle")}</p>
      </header>
      <Banner tone="info" title={t("operator.start.rulesTitle")}>
        <ul className="list-disc space-y-1 pl-5">
          <li>{t("operator.start.rule1")}</li><li>{t("operator.start.rule2")}</li><li>{t("operator.start.rule3")}</li>
        </ul>
      </Banner>
      <Card className="p-4 md:p-6">
        <ClaimForm title={t("operator.start.formTitle")} hint={t("operator.start.formHint")} onClaimed={(g) => router.push(`${ROUTES.operator}/session/${g.id}`)} />
      </Card>
      <p className="flex items-start gap-2 text-sm text-muted"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{t("operator.start.demoHow")}</p>
    </div>
  );
}
