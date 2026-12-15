"use client";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, ClipboardList, FileText, History, LayoutDashboard, Menu, Search, ShieldCheck, Layers, UserCog, X } from "lucide-react";
import { BottomNav, SidebarNav, isActive, type NavItem } from "@/components/layout/SidebarNav";
import { Logo } from "@/components/layout/Logo";
import { StaffAccount } from "./StaffAccount";
import { DemoTag } from "@/components/ui/Feedback";
import { PageSkeleton } from "@/components/ui/Feedback";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { cn } from "@/lib/utils";

const ADMIN_ONLY_PREFIXES = ["/admin/schemes", "/admin/templates", "/admin/audit", "/admin/roles", "/admin/verification", "/admin/analytics"];

/** Officers only get the sandbox Demo Officer Workspace; everything else needs the admin role. */
export function officerCanOpen(pathname: string): boolean {
  return !(pathname === "/admin" || ADMIN_ONLY_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/")));
}

/** Route restriction inside the admin layout (the layout's AuthGuard already limits roles to admin | officer). */
export function AdminGate({ children }: { children: ReactNode }) {
  const role = useSession((s) => s.user?.role);
  const pathname = usePathname();
  const router = useRouter();
  const blocked = role === "officer" && !officerCanOpen(pathname);
  useEffect(() => { if (blocked) router.replace("/admin/applications"); }, [blocked, router]);
  if (blocked) return <PageSkeleton />;
  return <>{children}</>;
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const isOfficer = user?.role === "officer";
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const nav = useMemo<NavItem[]>(() => {
    const all: NavItem[] = [
      { href: "/admin", label: t("admin.nav.dashboard"), icon: <LayoutDashboard className="size-5" />, match: "exact" },
      { href: "/admin/applications", label: t("admin.nav.applications"), icon: <ClipboardList className="size-5" /> },
      { href: "/admin/verification", label: t("admin.nav.verification"), icon: <ShieldCheck className="size-5" /> },
      { href: "/admin/schemes", label: t("admin.nav.schemes"), icon: <Layers className="size-5" /> },
      { href: "/admin/templates", label: t("admin.nav.templates"), icon: <FileText className="size-5" /> },
      { href: "/admin/analytics", label: t("admin.nav.analytics"), icon: <BarChart3 className="size-5" /> },
      { href: "/admin/audit", label: t("admin.nav.audit"), icon: <History className="size-5" /> },
      { href: "/admin/roles", label: t("admin.nav.roles"), icon: <UserCog className="size-5" /> },
    ];
    return isOfficer ? all.filter((n) => officerCanOpen(n.href)) : all;
  }, [t, isOfficer]);
  const mobile = isOfficer ? nav : nav.filter((n) => ["/admin", "/admin/applications", "/admin/schemes", "/admin/analytics", "/admin/audit"].includes(n.href));

  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the mobile menu on navigation
  useEffect(() => setMenu(false), [pathname]);
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(false); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [menu]);

  const brand = (
    <div className="space-y-2">
      <Logo href="/admin" showTagline={false} />
      <p className="px-0.5 text-[0.95rem] font-bold leading-tight text-forest">{t("admin.brand")}</p>
      <span className="inline-block rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">{t("admin.workspace")}</span>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas">
      <a href="#main" className="skip-link">{t("brand.skip")}</a>
      <SidebarNav
        label={t("admin.brand")}
        items={nav}
        brand={brand}
        footer={
          <div className="rounded-xl bg-pale p-3 text-xs leading-relaxed text-forest">
            <p className="mb-1 flex items-center gap-1.5 font-bold"><DemoTag>DEMO</DemoTag>{t("admin.sandboxTitle")}</p>
            <p>{t("admin.sandboxBody")}</p>
          </div>
        }
      />
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line/70 bg-canvas/90 px-3 py-2.5 backdrop-blur md:gap-3 md:px-6">
          <div className="lg:hidden"><Logo href="/admin" showTagline={false} size="sm" /></div>
          <form role="search" className="relative ml-auto hidden max-w-xl flex-1 md:block" onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); router.push(`/admin/applications?q=${encodeURIComponent(String(q ?? ""))}`); }}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input name="q" aria-label={t("admin.search")} placeholder={t("admin.search")} className="min-h-11 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm focus:border-brand" />
          </form>
          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <div ref={menuRef} className="relative lg:hidden">
              <button type="button" aria-expanded={menu} aria-label={t("nav.menu")} onClick={() => setMenu((m) => !m)} className="grid size-11 place-items-center rounded-full hover:bg-peach">
                {menu ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
              </button>
              {menu && (
                <nav aria-label={t("admin.brand")} className="absolute right-0 z-50 mt-2 w-64 rounded-panel border border-line bg-white p-2 shadow-pop">
                  {nav.map((it) => (
                    <Link key={it.href} href={it.href} aria-current={isActive(pathname, it) ? "page" : undefined} className={cn("flex min-h-11 items-center gap-3 rounded-xl px-3 font-medium hover:bg-peach", isActive(pathname, it) && "bg-peach font-semibold text-brand-strong")}>
                      <span aria-hidden>{it.icon}</span>{it.label}
                    </Link>
                  ))}
                </nav>
              )}
            </div>
            <StaffAccount />
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8">
          <AdminGate>{children}</AdminGate>
        </main>
      </div>
      <BottomNav items={mobile} label="Mobile" />
    </div>
  );
}
