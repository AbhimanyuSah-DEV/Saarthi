"use client";
import { ArrowRight, CircleCheck, Pencil, Trash2, UserCheck } from "lucide-react";
import { Badge, Button, Card, ProgressBar } from "@/components/ui";
import { Avatar } from "@/components/layout/Avatar";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { profileCompletion } from "@/lib/profile-fields";
import type { Scheme, SubjectProfile } from "@/lib/types";
import { computeMatches } from "@/services/profile";

/** One person: completion, consent, per-person recommendations summary and actions. Only this person's own answers are used. */
export function MemberCard({ person, active, onActivate, onFill, onEdit, onDelete, onStart }: {
  person: SubjectProfile; active: boolean; onActivate: () => void; onFill: () => void; onEdit?: () => void; onDelete?: () => void; onStart: (scheme: Scheme) => void;
}) {
  const { t, tx } = useT();
  const c = profileCompletion(person.answers);
  const m = computeMatches(person.answers);
  const top = m.mayQualify.slice(0, 3);
  return (
    <Card className={active ? "border-2 border-brand" : undefined} aria-label={person.displayName}>
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={person.displayName} size={48} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-lg font-bold">{person.displayName}</h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{t(`onboarding.rel.${person.relationship}`)}</Badge>
            {active && <Badge tone="brand" icon={<UserCheck className="size-3.5" aria-hidden />}>{t("onboarding.family.active")}</Badge>}
            <Badge tone={person.consentToProcess ? "success" : "warn"}>{person.consentToProcess ? t("onboarding.consent.given") : t("onboarding.consent.notGiven")}</Badge>
          </div>
        </div>
      </div>
      <div className="mt-4 space-y-1">
        <div className="flex justify-between text-sm"><span className="font-semibold">{t("onboarding.completion")}</span><span>{c.pct}%</span></div>
        <ProgressBar value={c.pct} label={`${t("onboarding.completion")}: ${person.displayName}`} tone="green" />
      </div>
      <div className="mt-4 space-y-2">
        <p className="text-sm font-semibold">{t("onboarding.family.recs")}</p>
        <p className="text-sm text-muted">{t("onboarding.family.recsCount", { a: m.mayQualify.length, b: m.needsInfo.length })}</p>
        {top.length > 0 && (
          <ul className="space-y-2">
            {top.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-pale p-3">
                <span className="flex min-w-0 items-center gap-2 font-semibold"><CircleCheck className="size-4 shrink-0 text-forest" aria-hidden /><span className="min-w-0">{tx(s.title)}</span></span>
                <span className="flex gap-2">
                  <Button href={ROUTES.scheme(s.id)} size="sm" variant="ghost" className="min-h-[var(--tap)]">{t("act.view")}</Button>
                  <Button size="sm" variant="secondary" className="min-h-[var(--tap)]" onClick={() => onStart(s)}>{t("onboarding.family.startApp")}</Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">{t("match.provisional")}</p>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        {active ? <Button size="sm" variant="soft" disabled>{t("onboarding.family.currentlyWorking")}</Button> : <Button size="sm" onClick={onActivate}>{t("onboarding.family.switchTo")}</Button>}
        <Button size="sm" variant="secondary" onClick={onFill} iconRight={<ArrowRight className="size-4" aria-hidden />}>{t("onboarding.family.fill")}</Button>
        {onEdit && <Button size="sm" variant="ghost" onClick={onEdit} icon={<Pencil className="size-4" aria-hidden />}>{t("act.edit")}</Button>}
        {onDelete && <Button size="sm" variant="ghost" onClick={onDelete} icon={<Trash2 className="size-4" aria-hidden />}>{t("act.delete")}</Button>}
      </div>
    </Card>
  );
}
