"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface NavItem { href: string; label: string; icon: ReactNode; badge?: number | string; match?: "exact" | "prefix"; exclude?: string[] }

export function isActive(pathname: string, item: NavItem) {
  if (item.exclude?.some((p) => pathname === p || pathname.startsWith(p + "/"))) return false;
  return item.match === "exact" ? pathname === item.href : pathname === item.href || pathname.startsWith(item.href + "/");
}

/** Generic vertical nav (citizen / admin / operator). Active item = orange highlight, text + icon. */
export function SidebarNav({ items, brand, footer, label, className }: { items: NavItem[]; brand: ReactNode; footer?: ReactNode; label: string; className?: string }) {
  const pathname = usePathname();
  return (
    <aside className={cn("no-print hidden w-60 shrink-0 flex-col border-r border-line bg-white/70 p-4 lg:flex", className)}>
      <div className="px-2 pb-6 pt-2">{brand}</div>
      <nav aria-label={label} className="flex-1 space-y-1">
        {items.map((it) => {
          const active = isActive(pathname, it);
          return (
            <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
              className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 text-[0.95rem] font-medium transition-colors", active ? "bg-peach text-brand-strong font-semibold" : "text-ink hover:bg-peach/60")}>
              <span className={cn("shrink-0", active ? "text-brand" : "text-muted")} aria-hidden>{it.icon}</span>
              <span className="flex-1">{it.label}</span>
              {it.badge !== undefined && it.badge !== 0 && <span className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white">{it.badge}</span>}
            </Link>
          );
        })}
      </nav>
      {footer && <div className="mt-4">{footer}</div>}
    </aside>
  );
}

/** Mobile bottom navigation (PDF §02): up to 5 slots; a centre slot can host the voice button. */
export function BottomNav({ items, centre, label }: { items: NavItem[]; centre?: ReactNode; label: string }) {
  const pathname = usePathname();
  const half = Math.ceil(items.length / 2);
  const render = (it: NavItem) => {
    const active = isActive(pathname, it);
    return (
      <Link key={it.href} href={it.href} aria-current={active ? "page" : undefined}
        className={cn("flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[0.7rem] font-semibold", active ? "text-brand-strong" : "text-muted")}>
        <span className="relative" aria-hidden>{it.icon}{it.badge ? <span className="absolute -right-2 -top-1 size-2 rounded-full bg-brand" /> : null}</span>
        <span>{it.label}</span>
      </Link>
    );
  };
  return (
    <nav aria-label={label} className="no-print fixed inset-x-0 bottom-0 z-40 flex items-end border-t border-line bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_16px_rgba(24,37,31,0.06)] lg:hidden">
      {items.slice(0, half).map(render)}
      {centre && <div className="flex flex-1 justify-center">{centre}</div>}
      {items.slice(half).map(render)}
    </nav>
  );
}
