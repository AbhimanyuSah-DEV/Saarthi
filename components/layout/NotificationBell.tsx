"use client";
import Link from "next/link";
import { Bell } from "lucide-react";
import { useUnreadCount } from "@/store/notifications";
import { useUser } from "@/store/session";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

export function NotificationBell() {
  const { t } = useT();
  const user = useUser();
  const n = useUnreadCount(user?.id);
  return (
    <Link href={ROUTES.notifications} aria-label={`${t("nav.notifications")}${n ? ` (${n})` : ""}`} className="relative grid size-11 place-items-center rounded-full hover:bg-peach">
      <Bell className="size-5" aria-hidden />
      {n > 0 && <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[0.65rem] font-bold leading-4 text-white">{n > 9 ? "9+" : n}</span>}
    </Link>
  );
}
