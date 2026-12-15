"use client";
import Link from "next/link";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useActiveProfile } from "@/store/profile";
import { ROUTES } from "@/lib/routes";

/** Whose vault this is. Documents are private to the active person (self or a family member). */
export function SubjectBanner() {
  const { t } = useT();
  const subject = useActiveProfile();
  if (!subject || subject.relationship === "self") return null;
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl bg-info-soft p-3 text-sm text-info" role="status">
      <Users className="size-4 shrink-0" aria-hidden />
      <span>{t("documents.subject.banner", { name: subject.displayName })}</span>
      <Badge tone="neutral">{t(`documents.rel.${subject.relationship}`)}</Badge>
      <Link href={ROUTES.family} className="font-semibold underline">{t("documents.subject.switch")}</Link>
    </div>
  );
}
