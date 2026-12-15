"use client";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { TalkButton } from "./TalkButton";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: ROUTES.home, key: "nav.home" }, { href: ROUTES.schemes, key: "nav.schemes" }, { href: ROUTES.howItWorks, key: "nav.howItWorks" },
  { href: ROUTES.impact, key: "nav.impact" }, { href: ROUTES.support, key: "nav.support" },
];

export function PublicHeader() {
  const { t } = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const user = useSession((s) => s.user);
  const hydrated = useHydrated();
  const loggedIn = hydrated && !!user;
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line/70 bg-canvas/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] items-center gap-4 px-4 py-3 md:px-8">
        <Logo />
        <nav aria-label="Primary" className="mx-auto hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined} className={cn("rounded-lg px-3 py-2 text-sm font-medium", active ? "text-brand-strong" : "text-ink hover:text-brand-strong")}>{t(l.key)}</Link>;
          })}
        </nav>
        <div className="ml-auto hidden items-center gap-3 lg:flex">
          <LanguageSwitcher />
          {loggedIn ? <Button href={ROUTES.dashboard} size="md">{t("nav.dashboard")}</Button> : (<>
            <Link href={ROUTES.login} className="rounded-lg px-3 py-2 text-sm font-semibold hover:text-brand-strong">{t("nav.login")}</Link>
            <Button href={ROUTES.language}>{t("nav.getStarted")}</Button>
          </>)}
        </div>
        <button type="button" className="ml-auto grid size-11 place-items-center rounded-lg border border-line bg-white lg:hidden" aria-expanded={open} aria-controls="mobile-menu" aria-label={t("nav.menu")} onClick={() => setOpen((o) => !o)}>
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="mobile-menu" className="space-y-1 border-t border-line bg-canvas px-4 pb-4 pt-2 lg:hidden">
          {LINKS.map((l) => <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="flex min-h-12 items-center rounded-lg px-3 font-medium hover:bg-peach">{t(l.key)}</Link>)}
          <div className="flex flex-wrap items-center gap-3 pt-3">
            <LanguageSwitcher />
            {loggedIn ? <Button href={ROUTES.dashboard}>{t("nav.dashboard")}</Button> : (<><Button href={ROUTES.login} variant="secondary">{t("nav.login")}</Button><Button href={ROUTES.language}>{t("nav.getStarted")}</Button></>)}
          </div>
          <TalkButton variant="block" className="mt-2" />
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  const { t } = useT();
  return (
    <footer className="no-print mt-20 border-t border-line bg-white">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-4 py-10 md:grid-cols-4 md:px-8">
        <div className="space-y-3 md:col-span-2">
          <Logo />
          <p className="max-w-lg text-sm text-muted">{t("brand.independent")}</p>
          <p className="max-w-lg text-sm text-muted">{t("disclaimer.eligibility")}</p>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-bold text-forest">{t("nav.schemes")}</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-brand-strong" href={ROUTES.schemes}>{t("nav.schemes")}</Link></li>
            <li><Link className="hover:text-brand-strong" href={ROUTES.howItWorks}>{t("nav.howItWorks")}</Link></li>
            <li><Link className="hover:text-brand-strong" href={ROUTES.impact}>{t("nav.impact")}</Link></li>
            <li><Link className="hover:text-brand-strong" href={ROUTES.support}>{t("nav.support")}</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 text-sm font-bold text-forest">Official sources</h2>
          <ul className="space-y-2 text-sm">
            {[["myScheme", "https://www.myscheme.gov.in/"], ["Service Online", "https://serviceonline.gov.in/"], ["API Setu", "https://apisetu.gov.in/"], ["DigiLocker", "https://www.digilocker.gov.in/"], ["UMANG", "https://web.umang.gov.in/"]].map(([n, u]) => (
              <li key={u}><a className="hover:text-brand-strong" href={u} target="_blank" rel="noopener noreferrer">{n} ↗</a></li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line px-4 py-4 text-center text-xs text-muted">© 2026 Saarthi · Root Probe Hackathon prototype · {t("demo.banner")}</div>
    </footer>
  );
}

export function PublicShell({ children }: { children: ReactNode }) {
  return (<><PublicHeader /><main id="main" tabIndex={-1}>{children}</main><PublicFooter /></>);
}
