"use client";
import Link from "next/link";
import { ArrowLeft, FileSearch, MapPin, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { LowDataToggle } from "./LowDataToggle";
import { OfflinePill } from "./OfflinePill";
import "./page-help";

type ToolId = "scam" | "notice" | "assistance";
const TOOLS: { id: ToolId; href: string; icon: ReactNode }[] = [
  { id: "scam", href: ROUTES.helpScam, icon: <ShieldAlert className="size-5" aria-hidden /> },
  { id: "notice", href: ROUTES.helpNotice, icon: <FileSearch className="size-5" aria-hidden /> },
  { id: "assistance", href: ROUTES.helpAssistance, icon: <MapPin className="size-5" aria-hidden /> },
];

/** Common frame for the three help tools: back link, title, honesty badge, connection state, other tools, low-data switch. */
export function HelpToolShell({ tool, icon, title, intro, aiLabel, children }: { tool: ToolId; icon: ReactNode; title: string; intro: string; aiLabel?: boolean; children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 pb-8">
      <Link href={ROUTES.help} className="inline-flex min-h-[var(--tap)] items-center gap-2 font-semibold text-brand-strong hover:underline">
        <ArrowLeft className="size-4" aria-hidden />{t("help.back")}
      </Link>
      <header className="flex flex-col gap-4 rounded-panel border border-peach-deep bg-peach p-5 md:flex-row md:items-center md:p-7">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-brand shadow-card" aria-hidden>{icon}</span>
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
          <p className="mt-1 max-w-3xl text-ink/80">{intro}</p>
        </div>
        <div className="flex flex-col items-start gap-2 md:items-end">
          {aiLabel && <Badge tone="demo">{t("demo.ai")}</Badge>}
          <OfflinePill />
        </div>
      </header>
      {children}
      <section aria-labelledby="help-more" className="space-y-3 pt-2">
        <h2 id="help-more" className="text-lg font-semibold">{t("help.more")}</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {TOOLS.filter((x) => x.id !== tool).map((x) => (
            <Link key={x.id} href={x.href} className={cn("flex min-h-[var(--tap)] items-center gap-3 rounded-panel border border-line bg-white p-4 hover:bg-peach/60")}>
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peach text-brand-strong">{x.icon}</span>
              <span className="min-w-0"><span className="block font-semibold">{t(`help.tool.${x.id}.title`)}</span><span className="block text-sm text-muted">{t(`help.tool.${x.id}.short`)}</span></span>
            </Link>
          ))}
          <LowDataToggle />
        </div>
      </section>
    </div>
  );
}
