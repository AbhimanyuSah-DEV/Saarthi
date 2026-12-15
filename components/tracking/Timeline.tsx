"use client";
import { Check, Circle, CircleDot, Minus } from "lucide-react";
import { SourceTag } from "@/components/applications/badges";
import { Banner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { cn, formatDateTime } from "@/lib/utils";
import type { Application, ApplicationStatus } from "@/lib/types";
import { buildTimeline, type TimelineStage } from "@/services/tracking-core";

const DECISION: ApplicationStatus[] = ["correction_requested", "approved", "rejected"];

function StageIcon({ s }: { s: TimelineStage["state"] }) {
  if (s === "done") return <span className="grid size-7 place-items-center rounded-full bg-forest text-white"><Check className="size-4" aria-hidden /></span>;
  if (s === "current") return <span className="grid size-7 place-items-center rounded-full bg-brand text-white"><CircleDot className="size-4" aria-hidden /></span>;
  if (s === "na") return <span className="grid size-7 place-items-center rounded-full bg-[#E8E5DE] text-muted"><Minus className="size-4" aria-hidden /></span>;
  return <span className="grid size-7 place-items-center rounded-full border-2 border-line bg-white text-muted"><Circle className="size-3" aria-hidden /></span>;
}

/** Status timeline. Each stage is text + icon (never colour alone); stages the application skipped stay quiet. */
export function Timeline({ app }: { app: Application }) {
  const { t, locale } = useT();
  const tl = buildTimeline(app);
  return (
    <div className="space-y-4">
      {tl.terminal === "withdrawn" && <Banner tone="info">{t("applications.track.withdrawnNote")}</Banner>}
      {tl.terminal === "rejected" && <Banner tone="warn">{t("applications.track.rejectedNote")}</Banner>}
      <ol className="space-y-0" aria-label={t("applications.track.timeline")}>
        {tl.stages.map((s, i) => {
          const label = s.id === "decision" && DECISION.includes(app.status) ? t(`status.${app.status}`) : t(`applications.stage.${s.id}`);
          const last = s.events[s.events.length - 1];
          const demoStage = s.id === "submitted" && s.events.some((e) => e.source === "demo");
          return (
            <li key={s.id} className="flex gap-3" aria-current={s.state === "current" ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <StageIcon s={s.state} />
                {i < tl.stages.length - 1 && <span className={cn("my-1 w-0.5 flex-1", s.state === "done" ? "bg-forest" : "bg-line")} aria-hidden />}
              </div>
              <div className="min-w-0 flex-1 pb-4">
                <p className={cn("flex flex-wrap items-center gap-2 font-semibold", s.state === "upcoming" && "text-muted", s.state === "na" && "text-muted line-through")}>
                  {label}
                  {demoStage && <span className="rounded-full bg-[#1F2A44] px-2 py-0.5 text-[11px] font-bold text-white">DEMO</span>}
                  <span className="sr-only">{t(`applications.track.state.${s.state}`)}</span>
                </p>
                {last && (
                  <div className="mt-1 space-y-1 text-sm">
                    <p className="break-words text-muted">{last.rawStatus}</p>
                    <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><SourceTag source={last.source} />{formatDateTime(last.observedAt, locale)}</p>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** Full chronological event history, original agency wording preserved. */
export function History({ app }: { app: Application }) {
  const { t, locale } = useT();
  const tl = buildTimeline(app);
  return (
    <details className="rounded-panel border border-line bg-white p-4">
      <summary className="min-h-[var(--tap)] cursor-pointer font-semibold leading-[var(--tap)]">{t("applications.track.history", { n: tl.history.length })}</summary>
      <ul className="mt-3 space-y-3">
        {[...tl.history].reverse().map((e) => (
          <li key={e.id} className="space-y-1 border-l-2 border-line pl-3 text-sm">
            <p className="break-words">{e.rawStatus}</p>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted"><SourceTag source={e.source} />{t(`status.${e.normalizedStatus}`)} · {formatDateTime(e.observedAt, locale)}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
