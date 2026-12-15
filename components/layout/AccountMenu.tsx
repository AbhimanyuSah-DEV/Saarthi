"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, UserRound } from "lucide-react";
import { Avatar } from "./Avatar";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ModeToggle, TextSizeControl } from "./DisplayControls";
import { useSession } from "@/store/session";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import Link from "next/link";

export function AccountMenu({ avatarSrc }: { avatarSrc?: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const logout = useSession((s) => s.logout);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const click = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", click); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", click); document.removeEventListener("keydown", key); };
  }, [open]);
  if (!user) return null;
  return (
    <div ref={ref} className="relative">
      <button type="button" aria-haspopup="true" aria-expanded={open} aria-label={t("nav.account")} onClick={() => setOpen((o) => !o)} className="flex min-h-11 items-center gap-1 rounded-full pr-2 hover:bg-peach">
        <Avatar name={user.name} src={avatarSrc} size={36} /><ChevronDown className="size-4 text-muted" aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[92vw] space-y-4 rounded-panel border border-line bg-white p-4 shadow-pop">
          <div className="flex items-center gap-3"><Avatar name={user.name} src={avatarSrc} size={44} /><div className="min-w-0"><p className="truncate font-semibold">{user.name}</p><p className="truncate text-sm text-muted">{user.mobile ?? user.email}</p></div></div>
          <ModeToggle /><TextSizeControl /><LanguageSwitcher className="w-full [&>select]:w-full" />
          <Link href={ROUTES.profile} onClick={() => setOpen(false)} className="flex min-h-11 items-center gap-2 rounded-lg px-2 font-medium hover:bg-peach"><UserRound className="size-4" aria-hidden />{t("nav.profile")}</Link>
          <button type="button" onClick={() => { logout(); setOpen(false); router.replace(ROUTES.home); }} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 font-medium text-danger hover:bg-danger-soft"><LogOut className="size-4" aria-hidden />{t("nav.logout")}</button>
        </div>
      )}
    </div>
  );
}
