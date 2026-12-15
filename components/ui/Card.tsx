import { cn } from "@/lib/utils";
import type { HTMLAttributes, ReactNode } from "react";

type Tone = "white" | "peach" | "pale" | "plain";
const TONE: Record<Tone, string> = {
  white: "bg-white border border-line shadow-card",
  peach: "bg-peach border border-peach-deep",
  pale: "bg-pale border border-[#cfe3cb]",
  plain: "bg-transparent",
};
export function Card({ tone = "white", className, children, ...rest }: { tone?: Tone; children?: ReactNode } & HTMLAttributes<HTMLDivElement>) {
  return <div {...rest} className={cn("rounded-panel p-5 md:p-6", TONE[tone], className)}>{children}</div>;
}
export function SectionTitle({ children, action, className, as: As = "h2" }: { children: ReactNode; action?: ReactNode; className?: string; as?: "h1" | "h2" | "h3" }) {
  return (
    <div className={cn("mb-4 flex items-center justify-between gap-3", className)}>
      <As className={cn(As === "h1" ? "text-3xl font-bold md:text-4xl" : As === "h2" ? "text-xl font-bold md:text-2xl" : "text-lg font-semibold")}>{children}</As>
      {action}
    </div>
  );
}
