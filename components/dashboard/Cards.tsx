"use client";
import Link from "next/link";
import { ChevronRight, FileCheck2, FolderOpen, Layers, UserRound } from "lucide-react";
import type { DashboardSummary } from "@/services/dashboard";
import { useT } from "@/lib/i18n/useT";
import { formatNumber } from "@/lib/utils";
import { Badge, Button, Card, ProgressBar } from "@/components/ui";
import { ROUTES } from "@/lib/routes";

const Icon = ({ children, tone = "pale" }: { children: React.ReactNode; tone?: "pale" | "white" }) => (
  <span className={`grid size-12 shrink-0 place-items-center rounded-full ${tone === "pale" ? "bg-pale text-forest" : "bg-white text-brand-strong"}`}>{children}</span>
);

export function ProfileCard({ s }: { s: DashboardSummary }) {
  const { t } = useT();
  const pct = s.completion.pct;
  return (
    <Card className="flex flex-col gap-3">
      <Link href={ROUTES.profile} className="flex items-center gap-3 rounded-xl">
        <Icon><UserRound className="size-6" aria-hidden /></Icon>
        <span className="min-w-0 flex-1">
          <span className="block text-lg font-bold">{t("dashboard.profile.title")}</span>
          <span className="block text-sm text-muted">{t("dashboard.profile.body", { pct })}</span>
        </span>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </Link>
      <ProgressBar value={pct} label={t("dashboard.profile.bar")} tone="green" />
      {pct < 100 ? <Button href={ROUTES.profile} variant="secondary" size="md" full>{t("dashboard.profile.cta")}</Button> : <Badge tone="success">{t("dashboard.profile.done")}</Badge>}
    </Card>
  );
}

export function DocumentsCard({ s }: { s: DashboardSummary }) {
  const { t } = useT();
  const { docs } = s;
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <Icon><FolderOpen className="size-6" aria-hidden /></Icon>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold">{t("dashboard.docs.title")}</h3>
          <p className="text-sm text-muted">{docs.hasScope ? t("dashboard.docs.body", { n: docs.ready, m: docs.required }) : t("dashboard.docs.none")}</p>
        </div>
        <span title={t("demo.aiNotOfficial")} className="inline-flex items-center gap-1 rounded-xl bg-pale px-2 py-1 text-xs font-semibold text-forest">
          <FileCheck2 className="size-4" aria-hidden />{t("dashboard.docs.chip")}<span className="sr-only">. {t("demo.aiNotOfficial")}</span>
        </span>
      </div>
      {docs.hasScope && docs.required > 0 && <ProgressBar value={(docs.ready / docs.required) * 100} label={t("dashboard.docs.title")} tone="green" />}
      {docs.hasScope && <p className="text-xs text-muted">{t("dashboard.docs.scope")}</p>}
      <Button href={ROUTES.documents} variant="secondary" full>{t("dashboard.docs.manage")}</Button>
    </Card>
  );
}

export function MatchesCard({ s }: { s: DashboardSummary }) {
  const { t, locale } = useT();
  const n = s.potentialCount;
  return (
    <Card tone="peach" className="flex flex-col gap-2">
      <Link href={ROUTES.mySchemes} className="flex items-center gap-3 rounded-xl">
        <Icon tone="white"><Layers className="size-6" aria-hidden /></Icon>
        <span className="min-w-0 flex-1 text-lg font-bold">{t("dashboard.matches.title")}</span>
        <ChevronRight className="size-5 text-muted" aria-hidden />
      </Link>
      {n > 0 ? (
        <>
          <p className="flex items-baseline gap-2"><span className="text-5xl font-bold text-brand-strong">{formatNumber(n, locale)}</span><span className="font-semibold">{t("dashboard.matches.unit")}</span></p>
          <p className="text-sm">{t("dashboard.matches.detail", { a: s.matching.appears.length, b: s.matching.needsInfo.length })}</p>
          <p className="text-xs text-muted">{t("dashboard.matches.note")}</p>
        </>
      ) : <p className="text-sm">{t("dashboard.matches.none")}</p>}
    </Card>
  );
}
