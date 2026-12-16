"use client";
import { useEffect, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Bell, ClipboardList, FileStack, FolderOpen, Headset, Home, Layers, MapPin, PenSquare, Search, ShieldCheck, UserRound, Users } from "lucide-react";
import { SidebarNav, BottomNav, type NavItem } from "./SidebarNav";
import { Logo } from "./Logo";
import { AccountMenu } from "./AccountMenu";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { NotificationBell } from "./NotificationBell";
import { TalkButton } from "./TalkButton";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useProfile } from "@/store/profile";
import { useUnreadCount } from "@/store/notifications";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useAssistant } from "@/store/ui";

/**
 * Citizen portal shell (PDF §02, Reference B).
 * Standard mode: 240px sidebar + compact top bar. Easy mode: no sidebar, large top actions, minimal navigation.
 * Mobile (both): bottom nav (Home, Schemes, Applications, Help) + prominent voice button.
 */
export function CitizenShell({ children }: { children: ReactNode }) {
  const { t } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.uiMode);
  const ensureSelf = useProfile((s) => s.ensureSelf);
  const unread = useUnreadCount(user?.id);
  const open = useAssistant((s) => s.openAssistant);

  useEffect(() => { if (user) ensureSelf(user); }, [user, ensureSelf]);

  const nav: NavItem[] = [
    { href: ROUTES.dashboard, label: t("nav.dashboard"), icon: <Home className="size-5" />, match: "exact" },
    { href: ROUTES.mySchemes, label: t("nav.mySchemes"), icon: <Layers className="size-5" /> },
    { href: ROUTES.apply, label: t("nav.apply"), icon: <PenSquare className="size-5" /> },
    { href: ROUTES.applications, label: t("nav.applications"), icon: <ClipboardList className="size-5" /> },
    { href: ROUTES.documents, label: t("nav.documents"), icon: <FolderOpen className="size-5" /> },
    { href: ROUTES.profile, label: t("nav.profile"), icon: <UserRound className="size-5" /> },
    { href: ROUTES.family, label: t("nav.family"), icon: <Users className="size-5" /> },
    { href: ROUTES.access, label: t("nav.access"), icon: <ShieldCheck className="size-5" /> },
    { href: ROUTES.helpAssistance, label: t("nav.nearbyCentres"), icon: <MapPin className="size-5" /> },
    { href: ROUTES.notifications, label: t("nav.notifications"), icon: <Bell className="size-5" />, badge: unread },
    { href: ROUTES.help, label: t("nav.help"), icon: <Headset className="size-5" />, exclude: [ROUTES.helpAssistance] },
  ];
  const mobile: NavItem[] = [
    { href: ROUTES.dashboard, label: t("nav.home"), icon: <Home className="size-5" />, match: "exact" },
    { href: ROUTES.schemes, label: t("nav.schemes"), icon: <Layers className="size-5" /> },
    { href: ROUTES.applications, label: t("nav.applications"), icon: <FileStack className="size-5" /> },
    { href: ROUTES.help, label: t("nav.help"), icon: <Headset className="size-5" /> },
  ];
  const easy = mode === "easy";
  const showBack = pathname !== ROUTES.dashboard;

  return (
    <div className="flex min-h-screen bg-canvas">
      <a href="#main" className="skip-link">{t("brand.skip")}</a>
      {!easy && (
        <SidebarNav
          label="Citizen"
          items={nav}
          brand={<Logo href={ROUTES.dashboard} />}
          footer={
            <button type="button" onClick={() => open({ voice: true })} className="flex w-full items-center gap-3 rounded-xl bg-peach p-3 text-left hover:bg-peach-deep">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white"><Image src="/images/saarthi-mark.png" alt="" width={36} height={36} aria-hidden className="size-9 object-contain" /></span>
              <span className="text-sm"><span className="block font-bold">{t("nav.needHelp")}</span><span className="text-muted">{t("nav.talk")} →</span></span>
            </button>
          }
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col pb-24 lg:pb-0">
        <header className="no-print sticky top-0 z-30 flex items-center gap-2 border-b border-line/70 bg-canvas/90 px-3 py-2.5 backdrop-blur md:gap-3 md:px-6">
          {(easy || true) && <div className={cn(easy ? "block" : "lg:hidden")}><Logo href={ROUTES.dashboard} showTagline={false} size="sm" /></div>}
          {showBack && (
            <button type="button" onClick={() => router.back()} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-peach">
              <ArrowLeft className="size-4" aria-hidden /><span className="hidden sm:inline">{t("act.back")}</span>
            </button>
          )}
          {easy && <Link href={ROUTES.dashboard} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold hover:bg-peach"><Home className="size-4" aria-hidden /><span className="hidden sm:inline">{t("nav.home")}</span></Link>}
          <form role="search" className={cn("relative ml-auto hidden max-w-xl flex-1 md:block", easy && "md:hidden")} onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); router.push(`${ROUTES.schemes}?q=${encodeURIComponent(String(q ?? ""))}`); }}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input name="q" aria-label={t("nav.search")} placeholder={t("nav.search")} className="min-h-11 w-full rounded-full border border-line bg-white pl-10 pr-4 text-sm focus:border-brand" />
          </form>
          <div className="ml-auto flex items-center gap-1.5 md:ml-0">
            <TalkButton className="hidden md:inline-flex" />
            <LanguageSwitcher className="[&>svg]:left-2.5 [&>select]:pl-8 [&>select]:pr-6 [&>select]:text-xs sm:[&>svg]:left-3 sm:[&>select]:pl-9 sm:[&>select]:pr-8 sm:[&>select]:text-sm" />
            <NotificationBell />
            <AccountMenu />
          </div>
        </header>
        <main id="main" tabIndex={-1} className={cn("mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 md:px-8 md:py-8", easy && "max-w-5xl")}>{children}</main>
      </div>
      <BottomNav items={mobile} label="Mobile" centre={<TalkButton variant="fab" />} />
    </div>
  );
}
