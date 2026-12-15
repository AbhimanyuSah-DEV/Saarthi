"use client";
import type { ReactNode } from "react";
import { KeyRound, LayoutDashboard } from "lucide-react";
import { BottomNav, SidebarNav, type NavItem } from "@/components/layout/SidebarNav";
import { Logo } from "@/components/layout/Logo";
import { StaffAccount } from "@/components/admin/StaffAccount";
import { DemoTag } from "@/components/ui/Feedback";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

export function OperatorShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const nav: NavItem[] = [
    { href: ROUTES.operator, label: t("operator.nav.dashboard"), icon: <LayoutDashboard className="size-5" />, match: "exact" },
    { href: `${ROUTES.operator}/start`, label: t("operator.nav.start"), icon: <KeyRound className="size-5" /> },
  ];
  const brand = (
    <div className="space-y-2">
      <Logo href={ROUTES.operator} showTagline={false} />
      <p className="px-0.5 text-[0.95rem] font-bold leading-tight text-forest">{t("operator.brand")}</p>
    </div>
  );
  return (
    <div className="flex min-h-screen bg-canvas">
      <a href="#main" className="skip-link">{t("brand.skip")}</a>
      <SidebarNav label={t("operator.brand")} items={nav} brand={brand}
        footer={<div className="rounded-xl bg-pale p-3 text-xs leading-relaxed text-forest"><p className="mb-1 flex items-center gap-1.5 font-bold"><DemoTag>DEMO</DemoTag>{t("operator.sandboxTitle")}</p><p>{t("operator.sandboxBody")}</p></div>} />
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-2 border-b border-line/70 bg-canvas/90 px-3 py-2.5 backdrop-blur md:px-6">
          <div className="flex items-center gap-2"><div className="lg:hidden"><Logo href={ROUTES.operator} showTagline={false} size="sm" /></div><DemoTag>DEMO</DemoTag></div>
          <StaffAccount />
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </div>
      <BottomNav items={nav} label={t("operator.brand")} />
    </div>
  );
}
