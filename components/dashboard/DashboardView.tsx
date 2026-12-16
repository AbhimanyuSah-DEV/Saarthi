"use client";
import { useEffect, useMemo } from "react";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { useSession } from "@/store/session";
import { useProfile } from "@/store/profile";
import { useApplications } from "@/store/applications";
import { useDocuments } from "@/store/documents";
import { useHydrated } from "@/store/persist";
import { useT } from "@/lib/i18n/useT";
import { getScheme } from "@/data/schemes.seed";
import { bannerKind, computeDashboard, firstName } from "@/services/dashboard";
import { runReminderScan } from "@/services/notifications";
import { Card, Skeleton } from "@/components/ui";
import { ROUTES } from "@/lib/routes";
import { WelcomeBanner } from "./WelcomeBanner";
import { NextTaskCard } from "./NextTaskCard";
import { DocumentsCard, MatchesCard, ProfileCard } from "./Cards";
import { ApplicationTracking, NotificationsPreview, RecommendedSchemes } from "./Sections";
import { ActionTiles } from "./Tiles";
import { SubjectBar } from "./SubjectBar";

export function DashboardSkeleton() {
  const { t } = useT();
  return (
    <div className="space-y-6" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t("dashboard.loading")}</span>
      <Skeleton className="h-52 w-full" />
      <Skeleton className="h-28 w-full" />
      <div className="grid gap-4 md:grid-cols-3"><Skeleton className="h-40" /><Skeleton className="h-40" /><Skeleton className="h-40" /></div>
      <div className="grid gap-4 lg:grid-cols-3"><Skeleton className="h-72 lg:col-span-2" /><Skeleton className="h-72" /></div>
    </div>
  );
}

/** Citizen dashboard (Reference B). Easy mode: one big next-action card + three large tiles. Standard: compact metrics. */
export function DashboardView() {
  const { t, tx } = useT();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const easy = useSession((s) => s.uiMode) === "easy";
  const subjects = useProfile((s) => s.subjects);
  const activeId = useProfile((s) => s.activeSubjectId);
  const apps = useApplications((s) => s.apps);
  const docs = useDocuments((s) => s.docs);

  const active = activeId ? subjects[activeId] : undefined;
  const self = user ? subjects[user.id] : undefined;

  useEffect(() => { if (hydrated && user) void runReminderScan(user.id); }, [hydrated, user]);

  const summary = useMemo(() => {
    if (!active || !user) return null;
    return computeDashboard({ apps: apps.filter((a) => a.ownerId === user.id), answers: active.answers, vault: docs, subjectId: active.id });
  }, [active, user, apps, docs]);

  if (!hydrated || !user || !active || !summary) return <DashboardSkeleton />;

  const draftScheme = summary.draft ? getScheme(summary.draft.schemeId) : undefined;
  const profileUnfinished = !!active.onboarding.currentQuestionId && !active.onboarding.completedAt;
  const showContinue = (summary.draft && summary.next.kind !== "draft") || (profileUnfinished && summary.next.kind !== "profile");

  return (
    <div className="space-y-6">
      <WelcomeBanner name={firstName(user.name)} kind={bannerKind(self?.answers ?? active.answers)} easy={easy} />
      <SubjectBar />
      <NextTaskCard task={summary.next} easy={easy} />

      {showContinue && (
        <Card className="flex flex-wrap items-center gap-3">
          <History className="size-6 text-brand-strong" aria-hidden />
          <div className="min-w-0 flex-1">
            <h2 className="font-bold">{t("dashboard.continue.title")}</h2>
            <p className="text-sm text-muted">{summary.draft && draftScheme ? t("dashboard.continue.draft", { scheme: tx(draftScheme.title) }) : t("dashboard.continue.profile")}</p>
          </div>
          <Link href={summary.draft ? ROUTES.applicationEdit(summary.draft.id) : ROUTES.onboarding} className="inline-flex min-h-[var(--tap)] items-center gap-1.5 rounded-xl bg-peach px-4 font-semibold text-brand-strong hover:bg-peach-deep">{t("act.continue")}<ArrowRight className="size-4" aria-hidden /></Link>
        </Card>
      )}

      {easy ? (
        <ActionTiles easy />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <ProfileCard s={summary} /><DocumentsCard s={summary} /><MatchesCard s={summary} />
          </div>
          <div className="grid gap-6 lg:grid-cols-5">
            <div className="lg:col-span-3"><RecommendedSchemes s={summary} /></div>
            <div className="flex flex-col gap-6 lg:col-span-2"><ApplicationTracking apps={summary.apps} /><NotificationsPreview userId={user.id} /></div>
          </div>
          <ActionTiles easy={false} />
        </>
      )}
    </div>
  );
}
