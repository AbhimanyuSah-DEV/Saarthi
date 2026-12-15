"use client";
import { CircleAlert, CircleCheck, Info, TriangleAlert, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export type Tone = "neutral" | "success" | "warn" | "danger" | "info" | "brand" | "demo";
const TONE: Record<Tone, string> = {
  neutral: "bg-[#F1EFEA] text-ink",
  success: "bg-pale text-forest",
  warn: "bg-warn-soft text-warn",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  brand: "bg-peach text-brand-strong",
  demo: "bg-[#1F2A44] text-white",
};
const ICON = { success: CircleCheck, warn: TriangleAlert, danger: CircleAlert, info: Info } as const;

/** Status pill: ALWAYS text (+ icon), never colour alone (WCAG). */
export function Badge({ tone = "neutral", icon, children, className }: { tone?: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  const I = tone in ICON ? ICON[tone as keyof typeof ICON] : null;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold leading-none whitespace-nowrap", TONE[tone], className)}>
      {icon ?? (I ? <I className="size-3.5 shrink-0" aria-hidden /> : null)}
      {children}
    </span>
  );
}

/** Prominent label for sandbox/demo artefacts (PDF §10, §16). */
export function DemoTag({ children = "DEMO", className }: { children?: ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center rounded-md bg-[#1F2A44] px-2 py-0.5 text-[0.7rem] font-bold tracking-wider text-white", className)}>{children}</span>;
}

export function Banner({ tone = "info", title, children, action, className }: { tone?: Exclude<Tone, "neutral" | "brand" | "demo">; title?: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  const I = ICON[tone];
  return (
    <div role={tone === "danger" || tone === "warn" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-xl p-4", TONE[tone], className)}>
      <I className="mt-0.5 size-5 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && "mt-0.5")}>{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({ value, label, className, tone = "brand" }: { value: number; label: string; className?: string; tone?: "brand" | "green" }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-[#EFE9E1]", className)} role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn("h-full rounded-full transition-[width] duration-500", tone === "green" ? "bg-[#2C9A5B]" : "bg-brand")} style={{ width: `${v}%` }} />
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}
export function PageSkeleton() {
  return (
    <div className="space-y-4" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <Skeleton className="h-10 w-1/2" /><Skeleton className="h-32 w-full" />
      <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-28" /><Skeleton className="h-28" /><Skeleton className="h-28" /></div>
    </div>
  );
}
export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cn("size-5 animate-spin", className)} aria-hidden />;
}

/** Empty screens give exactly ONE next action (PDF §03). */
export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-panel border border-dashed border-line bg-white px-6 py-12 text-center">
      {icon && <div className="grid size-14 place-items-center rounded-full bg-peach text-brand-strong">{icon}</div>}
      <h3 className="text-lg font-semibold">{title}</h3>
      {body && <p className="max-w-md text-muted">{body}</p>}
      {action}
    </div>
  );
}
