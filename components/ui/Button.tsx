"use client";
import Link from "next/link";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "ghost" | "soft" | "danger" | "green";
type Size = "md" | "lg" | "sm";

const VARIANT: Record<Variant, string> = {
  primary: "bg-brand text-white hover:bg-brand-strong shadow-sm",
  secondary: "bg-white text-brand-strong border border-brand hover:bg-peach",
  ghost: "bg-transparent text-ink hover:bg-peach",
  soft: "bg-peach text-brand-strong hover:bg-peach-deep",
  green: "bg-forest text-white hover:bg-[#0f4429]",
  danger: "bg-danger text-white hover:bg-[#8c241d]",
};
const SIZE: Record<Size, string> = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-[var(--tap)] px-5 text-base",
  lg: "min-h-14 px-7 text-lg",
};

interface Common {
  variant?: Variant; size?: Size; loading?: boolean; icon?: ReactNode; iconRight?: ReactNode; full?: boolean; className?: string; children?: ReactNode;
}
export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined };
export type LinkButtonProps = Common & { href: string; external?: boolean; onClick?: () => void; "aria-label"?: string; target?: string };

export function Button(props: ButtonProps | LinkButtonProps) {
  const { variant = "primary", size = "md", loading, icon, iconRight, full, className, children } = props;
  const cls = cn(
    "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors select-none",
    "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
    VARIANT[variant], SIZE[size], full && "w-full", className,
  );
  const inner = (
    <>
      {loading ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : icon}
      <span>{children}</span>
      {!loading && iconRight}
    </>
  );
  if ("href" in props && props.href) {
    const { href, external, onClick } = props as LinkButtonProps;
    if (external) return <a href={href} target="_blank" rel="noopener noreferrer" className={cls} onClick={onClick} aria-label={(props as LinkButtonProps)["aria-label"]}>{inner}</a>;
    return <Link href={href} className={cls} onClick={onClick} aria-label={(props as LinkButtonProps)["aria-label"]}>{inner}</Link>;
  }
  const { variant: _v, size: _s, loading: _l, icon: _i, iconRight: _ir, full: _f, className: _c, children: _ch, href: _h, ...rest } = props as ButtonProps;
  void _v; void _s; void _l; void _i; void _ir; void _f; void _c; void _ch; void _h;
  return (
    <button type="button" {...rest} disabled={rest.disabled || loading} aria-busy={loading || undefined} className={cls}>{inner}</button>
  );
}
