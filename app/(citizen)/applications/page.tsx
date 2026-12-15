"use client";
import { useEffect, useMemo, useState } from "react";
import { FilePlus2 } from "lucide-react";
import { Button, EmptyState, Select, SectionTitle } from "@/components/ui";
import { ApplicationCard } from "@/components/applications/ApplicationCard";
import { registerApplicationHelp } from "@/components/applications/help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import type { ApplicationStatus } from "@/lib/types";

const STATUSES: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded", "handoff_pending", "submission_pending", "submitted", "verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending", "benefit_received", "closed", "withdrawn"];

export default function ApplicationsPage() {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const apps = useApplications((s) => s.apps);
  const subjects = useProfile((s) => s.subjects);
  const [filter, setFilter] = useState<"all" | ApplicationStatus>("all");
  useEffect(() => { registerApplicationHelp(); }, []);

  const mine = useMemo(() => apps.filter((a) => a.ownerId === user?.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [apps, user]);
  const present = useMemo(() => STATUSES.filter((s) => mine.some((a) => a.status === s)), [mine]);
  const shown = filter === "all" ? mine : mine.filter((a) => a.status === filter);

  if (mine.length === 0) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <SectionTitle as="h1">{t("applications.title")}</SectionTitle>
        <EmptyState icon={<FilePlus2 className="size-6" aria-hidden />} title={t("applications.list.empty")} body={t("applications.list.emptyBody")} action={<Button href={ROUTES.apply}>{t("applications.list.start")}</Button>} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <SectionTitle as="h1" action={<Button href={ROUTES.apply} icon={<FilePlus2 className="size-4" aria-hidden />}>{t("applications.list.new")}</Button>}>{t("applications.title")}</SectionTitle>
      <div className="max-w-xs">
        <label htmlFor="status-filter" className="mb-1 block text-sm font-semibold">{t("applications.list.filter")}</label>
        <Select id="status-filter" value={filter} onChange={(e) => setFilter(e.target.value as "all" | ApplicationStatus)}>
          <option value="all">{t("applications.list.all")} ({mine.length})</option>
          {present.map((s) => <option key={s} value={s}>{t(`status.${s}`)} ({mine.filter((a) => a.status === s).length})</option>)}
        </Select>
      </div>
      {shown.length === 0
        ? <EmptyState title={t("applications.list.noneForFilter")} action={<Button variant="secondary" onClick={() => setFilter("all")}>{t("applications.list.all")}</Button>} />
        : <ul className="space-y-4" aria-live="polite">{shown.map((a) => <li key={a.id}><ApplicationCard app={a} subjectName={subjects[a.subjectId]?.relationship !== "self" ? subjects[a.subjectId]?.displayName : undefined} /></li>)}</ul>}
    </div>
  );
}
