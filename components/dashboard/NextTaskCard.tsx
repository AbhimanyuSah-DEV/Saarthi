"use client";
import { CircleCheck, FileUp, MessageSquareWarning, PenLine, UserRound, Layers } from "lucide-react";
import type { NextTask } from "@/services/dashboard";
import { useT } from "@/lib/i18n/useT";
import { Button, Card } from "@/components/ui";
import { cn } from "@/lib/utils";

const ICON = { correction: MessageSquareWarning, draft: PenLine, documents: FileUp, profile: UserRound, explore: Layers } as const;

/** One prominent next action (correction → draft → missing documents → profile → explore). */
export function NextTaskCard({ task, easy }: { task: NextTask; easy: boolean }) {
  const { t } = useT();
  const Icon = ICON[task.kind] ?? CircleCheck;
  const k = `dashboard.next.${task.kind}`;
  return (
    <Card tone="peach" aria-labelledby="dash-next" className={cn("border-brand/30", easy && "p-6 md:p-8")}>
      <div className={cn("flex flex-col gap-4 md:flex-row md:items-center", easy && "gap-6")}>
        <span className={cn("grid shrink-0 place-items-center rounded-full bg-white text-brand-strong", easy ? "size-20" : "size-14")}><Icon className={easy ? "size-10" : "size-7"} aria-hidden /></span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold uppercase tracking-wide text-brand-strong">{t("dashboard.next.label")}</p>
          <h2 id="dash-next" className={cn("font-bold", easy ? "text-3xl" : "text-xl md:text-2xl")}>{t(`${k}.title`)}</h2>
          <p className={cn("text-ink", easy ? "text-xl" : "text-base")}>{t(`${k}.body`, { n: task.count ?? 0 })}</p>
        </div>
        <Button href={task.href} size="lg" className={cn(easy ? "w-full md:w-auto" : "w-full md:w-auto")}>{t(`${k}.cta`)}</Button>
      </div>
    </Card>
  );
}
