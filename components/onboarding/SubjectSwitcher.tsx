"use client";
import { useId } from "react";
import { Button, Modal, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useProfile } from "@/store/profile";
import type { SubjectProfile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useActiveSubject, useOwnedSubjects } from "./useSubject";

export { ActiveSubjectBanner } from "./ActiveSubjectBanner";
export { useActiveSubject, useOwnedSubjects } from "./useSubject";

/** True when an action (e.g. starting an application) is for someone other than the account holder: confirm first. */
export const needsSubjectConfirm = (subject: SubjectProfile | null | undefined): boolean => !!subject && subject.relationship !== "self";

/**
 * Switch the active person (self / family). Reusable on any page: it only lists people owned by the logged-in user.
 * Renders nothing when the user has no family members.
 */
export function SubjectSwitcher({ className, label = true }: { className?: string; label?: boolean }) {
  const { t } = useT();
  const id = useId();
  const subjects = useOwnedSubjects();
  const { subject } = useActiveSubject();
  const setActive = useProfile((s) => s.setActive);
  if (subjects.length < 2 || !subject) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {label && <label htmlFor={id} className="text-sm font-semibold">{t("onboarding.switcher.label")}</label>}
      <Select id={id} value={subject.id} onChange={(e) => setActive(e.target.value)} className="max-w-xs" aria-label={t("onboarding.switcher.label")}>
        {subjects.map((s) => <option key={s.id} value={s.id}>{s.displayName} ({t(`onboarding.rel.${s.relationship}`)})</option>)}
      </Select>
    </div>
  );
}

/** "Are you sure?" before starting an application for a non-self subject. Other areas (apply flow) can reuse this. */
export function ConfirmSubjectModal({ open, subject, onConfirm, onCancel }: { open: boolean; subject: SubjectProfile | null; onConfirm: () => void; onCancel: () => void }) {
  const { t } = useT();
  if (!subject) return null;
  return (
    <Modal open={open} onClose={onCancel} title={t("onboarding.confirmSubject.title")} closeLabel={t("act.close")}
      footer={<><Button variant="secondary" onClick={onCancel}>{t("act.cancel")}</Button><Button onClick={onConfirm} data-autofocus>{t("onboarding.confirmSubject.yes", { name: subject.displayName })}</Button></>}>
      <p className="font-semibold">{t("onboarding.confirmSubject.body", { name: subject.displayName, relation: t(`onboarding.rel.${subject.relationship}`) })}</p>
      <p className="mt-2 text-sm text-muted">{t("onboarding.subject.guardianNote")}</p>
    </Modal>
  );
}
