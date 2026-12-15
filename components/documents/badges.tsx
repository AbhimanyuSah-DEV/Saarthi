"use client";
import { CircleDashed, ClockAlert, FileCheck2, FileClock, FileWarning } from "lucide-react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { DocRequirement, DocStatus } from "@/lib/types";
import type { ChecklistItem } from "@/lib/eligibility/documents";

/** Status = text + icon, never colour alone. */
export function DocStatusBadge({ status }: { status: DocStatus }) {
  const { t } = useT();
  const map = {
    uploaded: { tone: "info", icon: <FileClock className="size-3.5" aria-hidden /> },
    reviewed: { tone: "success", icon: <FileCheck2 className="size-3.5" aria-hidden /> },
    needs_attention: { tone: "warn", icon: <FileWarning className="size-3.5" aria-hidden /> },
    expired: { tone: "danger", icon: <ClockAlert className="size-3.5" aria-hidden /> },
    missing: { tone: "neutral", icon: <CircleDashed className="size-3.5" aria-hidden /> },
  } as const;
  const m = map[status];
  return <Badge tone={m.tone} icon={m.icon}>{t(`doc.${status}`)}</Badge>;
}

export function NecessityBadge({ necessity }: { necessity: DocRequirement["necessity"] }) {
  const { t } = useT();
  return <Badge tone={necessity === "required" ? "brand" : "neutral"}>{t(`state.${necessity}`)}</Badge>;
}

/** Checklist state: in vault / needs attention / expired / missing. */
export function ChecklistStateBadge({ state }: { state: ChecklistItem["state"] }) {
  const { t } = useT();
  if (state === "present") return <Badge tone="success" icon={<FileCheck2 className="size-3.5" aria-hidden />}>{t("documents.state.present")}</Badge>;
  return <DocStatusBadge status={state === "needs_attention" ? "needs_attention" : state === "expired" ? "expired" : "missing"} />;
}
