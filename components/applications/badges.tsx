"use client";
import { BadgeCheck, CircleDashed, Clock, FileEdit, FileSearch, FileText, Hourglass, Landmark, PackageCheck, RotateCcw, ShieldCheck, ThumbsDown, User, XCircle, Wallet, FlaskConical } from "lucide-react";
import type { ReactNode } from "react";
import { Badge, type Tone } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { ApplicationStatus, StatusSource } from "@/lib/types";

const TONE: Record<ApplicationStatus, { tone: Tone; icon: ReactNode }> = {
  draft: { tone: "neutral", icon: <FileEdit className="size-3.5" aria-hidden /> },
  ready_for_review: { tone: "info", icon: <FileSearch className="size-3.5" aria-hidden /> },
  consent_recorded: { tone: "info", icon: <ShieldCheck className="size-3.5" aria-hidden /> },
  handoff_pending: { tone: "warn", icon: <Hourglass className="size-3.5" aria-hidden /> },
  submission_pending: { tone: "warn", icon: <Clock className="size-3.5" aria-hidden /> },
  submitted: { tone: "info", icon: <FileText className="size-3.5" aria-hidden /> },
  verification: { tone: "info", icon: <FileSearch className="size-3.5" aria-hidden /> },
  department_review: { tone: "info", icon: <Landmark className="size-3.5" aria-hidden /> },
  correction_requested: { tone: "warn", icon: <RotateCcw className="size-3.5" aria-hidden /> },
  approved: { tone: "success", icon: <BadgeCheck className="size-3.5" aria-hidden /> },
  rejected: { tone: "danger", icon: <ThumbsDown className="size-3.5" aria-hidden /> },
  disbursement_pending: { tone: "info", icon: <Wallet className="size-3.5" aria-hidden /> },
  benefit_received: { tone: "success", icon: <PackageCheck className="size-3.5" aria-hidden /> },
  closed: { tone: "neutral", icon: <CircleDashed className="size-3.5" aria-hidden /> },
  withdrawn: { tone: "neutral", icon: <XCircle className="size-3.5" aria-hidden /> },
};

/** Status = text + icon, never colour alone. */
export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useT();
  const m = TONE[status];
  return <Badge tone={m.tone} icon={m.icon}>{t(`status.${status}`)}</Badge>;
}

/** Where a status came from: official / citizen-reported / demo. Never implies verification. */
export function SourceTag({ source }: { source: StatusSource }) {
  const { t } = useT();
  if (source === "demo") return <Badge tone="demo" icon={<FlaskConical className="size-3.5" aria-hidden />}>{t("source.demo")}</Badge>;
  if (source === "official") return <Badge tone="success" icon={<ShieldCheck className="size-3.5" aria-hidden />}>{t("source.official")}</Badge>;
  return <Badge tone="neutral" icon={<User className="size-3.5" aria-hidden />}>{t("source.citizen")}</Badge>;
}
