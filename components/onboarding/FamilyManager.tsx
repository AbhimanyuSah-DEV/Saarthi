"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Banner, Button, EmptyState, Modal, PageSkeleton } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { useProfile } from "@/store/profile";
import type { Scheme, SubjectProfile } from "@/lib/types";
import { removeFamilyMember } from "@/services/profile";
import { ActiveSubjectBanner } from "./ActiveSubjectBanner";
import { ConfirmSubjectModal, needsSubjectConfirm } from "./SubjectSwitcher";
import { MemberCard } from "./MemberCard";
import { MemberForm } from "./MemberForm";
import { useActiveSubject, useOwnedSubjects } from "./useSubject";

/** /family: people, per-person recommendations, switching, add / edit / delete, guarded application start. */
export function FamilyManager() {
  const { t } = useT();
  const router = useRouter();
  const { user, subject, isSelf, ready } = useActiveSubject();
  const people = useOwnedSubjects();
  const setActive = useProfile((s) => s.setActive);
  const [form, setForm] = useState<{ member?: SubjectProfile } | null>(null);
  const [del, setDel] = useState<SubjectProfile | null>(null);
  const [start, setStart] = useState<{ person: SubjectProfile; scheme: Scheme } | null>(null);
  if (!ready || !user || !subject) return <PageSkeleton />;

  const go = (person: SubjectProfile, scheme: Scheme) => { setActive(person.id); router.push(`${ROUTES.apply}?scheme=${scheme.id}`); };
  const hasFamily = people.some((p) => p.relationship !== "self");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold md:text-4xl">{t("onboarding.family.title")}</h1>
          <p className="mt-1 max-w-2xl text-muted">{t("onboarding.family.intro")}</p>
        </div>
        <Button onClick={() => setForm({})} icon={<Plus className="size-5" aria-hidden />}>{t("onboarding.family.add")}</Button>
      </div>
      <ActiveSubjectBanner subject={subject} isSelf={isSelf} />
      <Banner tone="info">{t("onboarding.family.minorNote")}</Banner>
      {!hasFamily && (
        <EmptyState title={t("onboarding.family.emptyTitle")} body={t("onboarding.family.emptyBody")} action={<Button onClick={() => setForm({})}>{t("onboarding.family.add")}</Button>} />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {people.map((p) => (
          <MemberCard
            key={p.id} person={p} active={p.id === subject.id}
            onActivate={() => setActive(p.id)}
            onFill={() => { setActive(p.id); router.push(ROUTES.onboarding); }}
            onEdit={p.relationship === "self" ? undefined : () => setForm({ member: p })}
            onDelete={p.relationship === "self" ? undefined : () => setDel(p)}
            onStart={(scheme) => (needsSubjectConfirm(p) ? setStart({ person: p, scheme }) : go(p, scheme))}
          />
        ))}
      </div>

      {form && (
        <MemberForm open key={form.member?.id ?? "new"} ownerId={user.id} member={form.member} onClose={() => setForm(null)}
          onDone={(s) => { setForm(null); toast({ tone: "success", text: t(s ? "onboarding.family.added" : "onboarding.family.updated") }); }} />
      )}
      <ConfirmSubjectModal open={!!start} subject={start?.person ?? null} onCancel={() => setStart(null)} onConfirm={() => { if (start) go(start.person, start.scheme); setStart(null); }} />
      <Modal open={!!del} onClose={() => setDel(null)} title={t("onboarding.family.deleteTitle")} closeLabel={t("act.close")}
        footer={<><Button variant="secondary" onClick={() => setDel(null)}>{t("act.cancel")}</Button>
          <Button variant="danger" onClick={async () => { if (del) { await removeFamilyMember(user.id, del.id); toast({ tone: "info", text: t("onboarding.family.deleted") }); } setDel(null); }}>{t("act.delete")}</Button></>}>
        <p>{t("onboarding.family.deleteBody", { name: del?.displayName ?? "" })}</p>
      </Modal>
    </div>
  );
}
