"use client";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useBookmarks, useSavedIds } from "@/store/bookmarks";
import { toast } from "@/store/ui";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";

/** Toggle button for saving a scheme. Saving needs an account; anonymous visitors are offered login (with return). */
export function BookmarkButton({ schemeId, className, compact }: { schemeId: string; className?: string; compact?: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const user = useSession((s) => s.user);
  const saved = useSavedIds(user?.id).includes(schemeId);
  const toggle = useBookmarks((s) => s.toggleSaved);
  const onClick = () => {
    if (!user) {
      toast({ tone: "info", text: t("schemes.saveNeedsLogin") });
      const next = typeof window !== "undefined" ? window.location.pathname + window.location.search : ROUTES.schemes;
      router.push(`${ROUTES.login}?next=${encodeURIComponent(next)}`);
      return;
    }
    const now = toggle(user.id, schemeId);
    toast({ tone: "success", text: t(now ? "schemes.saved" : "schemes.unsaved") });
  };
  const Icon = saved ? BookmarkCheck : Bookmark;
  return (
    <button type="button" onClick={onClick} aria-pressed={saved}
      className={cn("inline-flex min-h-[var(--tap)] items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold",
        saved ? "border-brand bg-peach text-brand-strong" : "border-line bg-white text-ink hover:bg-peach", className)}>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className={cn(compact && "sr-only")}>{saved ? t("schemes.savedState") : t("schemes.save")}</span>
    </button>
  );
}
