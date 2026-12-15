"use client";
import Link from "next/link";
import { ActiveSubjectBanner, SubjectSwitcher, useActiveSubject, useOwnedSubjects } from "@/components/onboarding/SubjectSwitcher";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";

/** Active-subject banner + switcher for family profiles (reuses the onboarding components). Hidden with no family members. */
export function SubjectBar() {
  const { t } = useT();
  const owned = useOwnedSubjects();
  const { subject, isSelf } = useActiveSubject();
  if (owned.length < 2 || !subject) return null;
  return (
    <section aria-label={t("dashboard.subject.label")} className="space-y-3">
      {!isSelf && <ActiveSubjectBanner subject={subject} isSelf={isSelf} />}
      <div className="flex flex-wrap items-center gap-3 rounded-card border border-line bg-white p-3">
        <SubjectSwitcher />
        <Link href={ROUTES.family} className="ml-auto inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-brand-strong hover:bg-peach">{t("dashboard.subject.manage")}</Link>
      </div>
    </section>
  );
}
