"use client";
import { CircleCheck, Sparkles, TriangleAlert, CircleAlert } from "lucide-react";
import { Badge, Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { DocIssue } from "@/lib/types";
import type { ReactNode } from "react";

/**
 * One document check. Shows the issue, a scripted "Demo AI (offline)" explanation, and the citizen's choices.
 * Saarthi never decides which value is right: the citizen does.
 */
export function IssueCard({ issue, explanation, canFixProfile, profileFixLabel, onFixProfile, onKeep, onReviewed, extraActions, replace }: {
  issue: DocIssue;
  explanation: string;
  canFixProfile: boolean;
  profileFixLabel?: string;
  onFixProfile?: () => void;
  onKeep?: () => void;
  onReviewed: () => void;
  extraActions?: ReactNode;
  /** the re-upload control */
  replace: ReactNode;
}) {
  const { t, tx } = useT();
  const blocking = issue.severity === "blocking";
  if (issue.resolved) {
    return (
      <li className="flex items-start gap-2 rounded-xl border border-line bg-pale p-3 text-sm text-forest">
        <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1"><span className="font-semibold">{t("documents.issue.resolved")}</span> · {tx(issue.message)}</span>
      </li>
    );
  }
  const Icon = blocking ? CircleAlert : TriangleAlert;
  return (
    <li className={`rounded-xl border p-4 ${blocking ? "border-[#e8b4ae] bg-danger-soft/40" : "border-[#ecd49a] bg-warn-soft/60"}`}>
      <div className="flex flex-wrap items-start gap-2">
        <Icon className={`mt-0.5 size-5 shrink-0 ${blocking ? "text-danger" : "text-warn"}`} aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 font-semibold">
            {t(`documents.issue.title.${issue.code}`)}
            <Badge tone={blocking ? "danger" : "warn"}>{blocking ? t("documents.issue.mustCheck") : t("documents.issue.pleaseCheck")}</Badge>
          </p>
          <p className="mt-1">{tx(issue.message)}</p>
        </div>
      </div>

      <div className="mt-3 rounded-lg bg-white p-3 text-sm">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-forest"><Sparkles className="size-4" aria-hidden />{t("demo.ai")}</p>
        <p className="mt-1 text-ink">{explanation}</p>
        <p className="mt-1 text-xs text-muted">{t("demo.aiNotOfficial")}</p>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {canFixProfile && onFixProfile && <Button size="sm" variant="soft" onClick={onFixProfile}>{profileFixLabel}</Button>}
        {canFixProfile && onKeep && <Button size="sm" variant="secondary" onClick={onKeep}>{t("documents.issue.keep")}</Button>}
        {replace}
        {extraActions}
        <Button size="sm" variant="ghost" onClick={onReviewed}>{t("documents.issue.markReviewed")}</Button>
      </div>
    </li>
  );
}
