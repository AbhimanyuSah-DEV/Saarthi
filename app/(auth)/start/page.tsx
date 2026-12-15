"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { ArrowRight, Check, Keyboard, Mic } from "lucide-react";
import { Badge, Banner, Button, Skeleton } from "@/components/ui";
import { AuthCard, AuthHeading } from "@/components/auth/AuthParts";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { isRecognitionSupported } from "@/lib/voice/speech";
import { useSession } from "@/store/session";
import { useProfile } from "@/store/profile";
import { useHydrated } from "@/store/persist";
import { homePathFor } from "@/services/auth";

type Mode = "manual" | "voice";
const noopSub = () => () => {};

export default function StartPage() {
  const { t } = useT();
  const router = useRouter();
  const user = useSession((s) => s.user);
  const savedMode = useSession((s) => s.onboardingMode);
  const setOnboardingMode = useSession((s) => s.setOnboardingMode);
  const hydrated = useHydrated();
  const voiceOk = useSyncExternalStore(noopSub, isRecognitionSupported, () => true);
  const [picked, setPicked] = useState<Mode | null>(null);
  const mode: Mode = picked ?? savedMode;

  useEffect(() => {
    if (!hydrated) return;
    if (!user) router.replace(`${ROUTES.login}?next=${encodeURIComponent(ROUTES.start)}`);
    else if (user.role !== "citizen") router.replace(homePathFor(user));
  }, [hydrated, user, router]);

  if (!hydrated || !user || user.role !== "citizen") {
    return <AuthCard size="md"><div className="space-y-4" role="status"><span className="sr-only">{t("auth.start.loading")}</span><Skeleton className="mx-auto h-8 w-2/3" /><Skeleton className="h-40 w-full" /></div></AuthCard>;
  }

  const begin = () => {
    setOnboardingMode(mode);
    useProfile.getState().setOnboarding(user.id, { mode });
    router.push(ROUTES.onboarding);
  };

  const cards: { id: Mode; icon: typeof Mic; title: string; desc: string; badge?: string }[] = [
    { id: "manual", icon: Keyboard, title: t("auth.start.manual"), desc: t("auth.start.manualDesc") },
    { id: "voice", icon: Mic, title: t("auth.start.voice"), desc: t("auth.start.voiceDesc"), badge: t("auth.start.recommended") },
  ];

  return (
    <div className="pt-2 md:pt-6">
      <AuthCard size="md">
        <AuthHeading title={t("auth.start.title")} sub={t("auth.start.sub")} />
        <p className="mb-4 text-center font-semibold text-forest">{t("auth.start.hello", { name: user.name })}</p>
        <div role="radiogroup" aria-label={t("auth.start.title")} className="grid gap-4 sm:grid-cols-2">
          {cards.map(({ id, icon: Icon, title, desc, badge }) => {
            const sel = mode === id;
            return (
              <button key={id} type="button" role="radio" aria-checked={sel} onClick={() => setPicked(id)}
                className={cn("relative flex min-h-44 flex-col items-start gap-3 rounded-card border-2 p-5 text-left transition-all",
                  sel ? "border-brand bg-peach ring-4 ring-brand/15" : "border-line bg-white hover:border-[#d9c7b8]")}>
                <span className={cn("grid size-12 place-items-center rounded-full", sel ? "bg-brand text-white" : "bg-peach text-brand-strong")}><Icon className="size-6" aria-hidden /></span>
                <span className="flex flex-wrap items-center gap-2 text-xl font-bold text-forest">{title}{badge && <Badge tone="brand">{badge}</Badge>}</span>
                <span className="text-muted">{desc}</span>
                {sel && <span className="absolute right-3 top-3 grid size-6 place-items-center rounded-full bg-brand text-white"><Check className="size-4" strokeWidth={3} aria-hidden /><span className="sr-only">{t("lang.selected")}</span></span>}
              </button>
            );
          })}
        </div>
        {mode === "voice" && !voiceOk && <Banner tone="warn" className="mt-4">{t("auth.start.voiceNo")}</Banner>}
        <Button full size="lg" className="mt-6" onClick={begin} iconRight={<ArrowRight className="size-5" aria-hidden />}>
          {t("auth.start.begin", { mode: t(mode === "voice" ? "auth.start.voice" : "auth.start.manual") })}
        </Button>
        <p className="mt-4 text-center text-sm text-muted">{t("auth.start.privacy")}</p>
      </AuthCard>
    </div>
  );
}
