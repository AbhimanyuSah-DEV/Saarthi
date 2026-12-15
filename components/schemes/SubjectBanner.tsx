"use client";
import { UserRound } from "lucide-react";
import { Banner } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { Button } from "@/components/ui";
import type { SubjectProfile } from "@/lib/types";

/** Shown when the citizen is working on a family member's profile (results are for that person). */
export function SubjectBanner({ profile }: { profile: SubjectProfile | null }) {
  const { t } = useT();
  if (!profile || profile.relationship === "self") return null;
  return (
    <Banner tone="info" title={t("schemes.subjectBanner", { name: profile.displayName })}
      action={<Button href={ROUTES.family} variant="secondary" size="sm" icon={<UserRound className="size-4" aria-hidden />}>{t("schemes.switchPerson")}</Button>}>
      {t("schemes.subjectBannerBody")}
    </Banner>
  );
}
