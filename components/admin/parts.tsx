"use client";
import type { ReactNode } from "react";
import { CheckCircle2, CircleDashed, Clock, FileWarning, Hourglass, ShieldAlert, XCircle } from "lucide-react";
import { Badge, DemoTag, type Tone } from "@/components/ui/Feedback";
import { Card } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import type { ApplicationStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

export type DatasetMode = "demo" | "observed";

export function PageHeader({ title, subtitle, action, demo }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode; demo?: boolean }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold md:text-3xl">{title}{demo && <DemoTag>DEMO</DemoTag>}</h1>
        {subtitle && <p className="mt-1 max-w-3xl text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

const STATUS_VIEW: Partial<Record<ApplicationStatus, { tone: Tone; icon: ReactNode }>> = {
  draft: { tone: "neutral", icon: <CircleDashed className="size-3.5" aria-hidden /> },
  ready_for_review: { tone: "neutral", icon: <CircleDashed className="size-3.5" aria-hidden /> },
  consent_recorded: { tone: "info", icon: <CheckCircle2 className="size-3.5" aria-hidden /> },
  submitted: { tone: "info", icon: <Clock className="size-3.5" aria-hidden /> },
  verification: { tone: "warn", icon: <Hourglass className="size-3.5" aria-hidden /> },
  department_review: { tone: "info", icon: <Hourglass className="size-3.5" aria-hidden /> },
  correction_requested: { tone: "warn", icon: <FileWarning className="size-3.5" aria-hidden /> },
  approved: { tone: "success", icon: <CheckCircle2 className="size-3.5" aria-hidden /> },
  rejected: { tone: "danger", icon: <XCircle className="size-3.5" aria-hidden /> },
};
/** Status = text + icon, never colour alone. */
export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useT();
  const v = STATUS_VIEW[status] ?? { tone: "neutral" as Tone, icon: <CircleDashed className="size-3.5" aria-hidden /> };
  return <Badge tone={v.tone} icon={v.icon}>{t(`status.${status}`)}</Badge>;
}
export function EscalatedBadge() {
  const { t } = useT();
  return <Badge tone="danger" icon={<ShieldAlert className="size-3.5" aria-hidden />}>{t("admin.escalated")}</Badge>;
}

export function KpiCard({ icon, label, value, hint, tone = "peach" }: { icon: ReactNode; label: string; value: string; hint?: string; tone?: "peach" | "pale" }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-panel border p-4", tone === "peach" ? "border-peach-deep bg-peach" : "border-[#cfe3cb] bg-pale")}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white text-brand-strong" aria-hidden>{icon}</span>
      <div className="min-w-0">
        <p className="text-2xl font-extrabold leading-tight text-ink">{value}</p>
        <p className="text-sm font-medium text-ink">{label}</p>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
    </div>
  );
}

/** Demo dataset / Observed (this device) switch: the two are NEVER mixed. */
export function DatasetToggle({ value, onChange }: { value: DatasetMode; onChange: (v: DatasetMode) => void }) {
  const { t } = useT();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label={t("admin.dataset.label")} className="inline-grid grid-cols-2 gap-1 rounded-xl bg-[#F1EFEA] p-1">
        {(["demo", "observed"] as const).map((m) => (
          <button key={m} type="button" role="radio" aria-checked={value === m} onClick={() => onChange(m)}
            className={cn("min-h-10 rounded-lg px-3 text-sm font-semibold", value === m ? "bg-white text-brand-strong shadow-sm" : "text-muted hover:text-ink")}>
            {t(`admin.dataset.${m}`)}
          </button>
        ))}
      </div>
      <span className="text-xs text-muted">{t(`admin.dataset.${value}Hint`)}</span>
    </div>
  );
}

/** Caption under every chart: source, count and time range (PRD 4.12). */
export function SourceCaption({ source, count, from, to, k, className }: { source: DatasetMode; count: string; from: string | null; to: string | null; k?: number; className?: string }) {
  const { t, locale } = useT();
  const fmt = (iso: string | null) => (iso ? new Intl.DateTimeFormat(locale === "en" ? "en-IN" : locale === "hi" ? "hi-IN" : "mr-IN", { day: "2-digit", month: "short", year: "numeric" }).format(new Date(iso)) : "-");
  return (
    <p className={cn("mt-3 text-xs text-muted", className)}>
      <span className="font-semibold text-ink">{t("admin.cap.source")}:</span> {t(`admin.dataset.${source}Source`)} ·{" "}
      <span className="font-semibold text-ink">{t("admin.cap.count")}:</span> {count} ·{" "}
      <span className="font-semibold text-ink">{t("admin.cap.range")}:</span> {fmt(from)} – {fmt(to)}
      {k !== undefined && <> · {t("admin.cap.suppression", { k })}</>}
    </p>
  );
}

export function Panel({ title, action, children, className }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-4 md:p-5", className)}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </Card>
  );
}
