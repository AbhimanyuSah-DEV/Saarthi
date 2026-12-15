"use client";
import { UserRound, Users } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import type { SubjectProfile } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Unmistakable "You are working on X's profile" banner. Shown for family members; a quiet note for self. */
export function ActiveSubjectBanner({ subject, isSelf, className }: { subject: SubjectProfile; isSelf: boolean; className?: string }) {
  const { t } = useT();
  if (isSelf) {
    return (
      <p className={cn("flex items-center gap-2 text-sm text-muted", className)}>
        <UserRound className="size-4" aria-hidden />{t("onboarding.subject.self")}
      </p>
    );
  }
  return (
    <div role="status" className={cn("flex items-start gap-3 rounded-xl border-2 border-info bg-info-soft p-4 text-info", className)}>
      <Users className="mt-0.5 size-6 shrink-0" aria-hidden />
      <div>
        <p className="text-base font-bold">{t("onboarding.subject.workingOn", { name: subject.displayName })}</p>
        <p className="text-sm">{t("onboarding.subject.workingHint", { relation: t(`onboarding.rel.${subject.relationship}`) })}</p>
      </div>
    </div>
  );
}
