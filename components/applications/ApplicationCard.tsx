"use client";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button, Card, DemoTag } from "@/components/ui";
import { SourceTag, StatusBadge } from "./badges";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatDateTime } from "@/lib/utils";
import { getScheme } from "@/data/schemes.seed";
import type { Application } from "@/lib/types";
import { currentSource, nextAction, staleness } from "@/services/tracking-core";

export function ApplicationCard({ app, subjectName }: { app: Application; subjectName?: string }) {
  const { t, tx, locale } = useT();
  const scheme = getScheme(app.schemeId);
  const next = nextAction(app);
  const src = currentSource(app);
  const st = staleness(app);
  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold"><Link href={ROUTES.application(app.id)} className="hover:underline">{scheme ? tx(scheme.title) : app.schemeId}</Link></h2>
          <p className="break-all text-xs text-muted">{app.id}{subjectName ? ` · ${subjectName}` : ""}</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge status={app.status} />
          {src && <SourceTag source={src} />}
          {app.isDemo && <DemoTag />}
        </div>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline text-muted">{t("applications.list.updated")}: </dt><dd className="inline">{formatDateTime(app.updatedAt, locale)}{st.stale && <span className="ml-1 text-warn">({t("applications.track.stale")})</span>}</dd></div>
        <div><dt className="inline text-muted">{t("applications.list.next")}: </dt><dd className="inline font-medium">{t(next.key)}</dd></div>
      </dl>
      <div className="flex flex-wrap gap-2">
        <Button href={next.href ?? ROUTES.application(app.id)} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("act.continue")}</Button>
        <Button variant="secondary" href={ROUTES.application(app.id)}>{t("act.viewDetails")}</Button>
      </div>
    </Card>
  );
}
