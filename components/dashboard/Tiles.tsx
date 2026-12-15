"use client";
import Link from "next/link";
import { ChartNoAxesColumn, FolderOpen, Mic, Upload } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n/useT";
import { useAssistant } from "@/store/ui";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

interface Tile { key: string; icon: ReactNode; href?: string; tone: string }

/** Bottom action tiles (Reference B). Easy mode: three large tiles only. */
export function ActionTiles({ easy }: { easy: boolean }) {
  const { t } = useT();
  const open = useAssistant((s) => s.openAssistant);
  const size = easy ? "size-10" : "size-6";
  const all: Tile[] = [
    { key: "talk", icon: <Mic className={size} aria-hidden />, tone: "bg-peach" },
    { key: "upload", icon: <Upload className={size} aria-hidden />, href: "/documents/upload", tone: "bg-pale" },
    { key: "vault", icon: <FolderOpen className={size} aria-hidden />, href: ROUTES.documents, tone: "bg-peach" },
    { key: "track", icon: <ChartNoAxesColumn className={size} aria-hidden />, href: ROUTES.applications, tone: "bg-pale" },
  ];
  const tiles = easy ? all.filter((x) => x.key !== "vault") : all;
  const cls = (tone: string) => cn("flex w-full items-center gap-4 rounded-card border border-line p-4 text-left shadow-card transition-shadow hover:shadow-pop", tone, easy && "min-h-36 flex-col justify-center gap-3 p-6 text-center");
  const inner = (x: Tile) => (
    <>
      <span className={cn("grid shrink-0 place-items-center rounded-full bg-white text-brand-strong", easy ? "size-20" : "size-12")}>{x.icon}</span>
      <span className="min-w-0">
        <span className={cn("block font-bold", easy ? "text-2xl" : "text-base")}>{t(`dashboard.tile.${x.key}.title`)}</span>
        <span className={cn("block text-muted", easy ? "text-lg" : "text-sm")}>{t(`dashboard.tile.${x.key}.body`)}</span>
      </span>
    </>
  );
  return (
    <nav aria-label={t("dashboard.page")} className={cn("grid gap-4", easy ? "sm:grid-cols-3" : "sm:grid-cols-2 lg:grid-cols-4")}>
      {tiles.map((x) => x.href
        ? <Link key={x.key} href={x.href} className={cls(x.tone)}>{inner(x)}</Link>
        : <button key={x.key} type="button" onClick={() => open({ voice: true })} className={cls(x.tone)}>{inner(x)}</button>)}
    </nav>
  );
}
