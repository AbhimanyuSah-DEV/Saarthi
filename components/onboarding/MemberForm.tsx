"use client";
import { useState } from "react";
import { Banner, Button, Checkbox, Field, Input, Modal, Select } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { Relationship, SubjectProfile } from "@/lib/types";
import { addFamilyMember, isMinorDob, updateFamilyMember, type MemberErr } from "@/services/profile";

const RELS: Exclude<Relationship, "self">[] = ["spouse", "child", "parent", "sibling", "other"];
const today = () => new Date().toISOString().slice(0, 10);

/** Add or edit a family member. Adding requires explicit consent; minors show the guardian-authority note. */
export function MemberForm({ open, onClose, ownerId, member, onDone }: { open: boolean; onClose: () => void; ownerId: string; member?: SubjectProfile; onDone: (s: SubjectProfile | null) => void }) {
  const { t } = useT();
  const editing = !!member;
  const [name, setName] = useState(member?.displayName ?? "");
  const [rel, setRel] = useState<string>(member?.relationship && member.relationship !== "self" ? member.relationship : "child");
  const [dob, setDob] = useState(typeof member?.answers.dob?.value === "string" ? member.answers.dob.value : "");
  const [gender, setGender] = useState(typeof member?.answers.gender?.value === "string" ? member.answers.gender.value : "");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<MemberErr, true>>>({});
  const [busy, setBusy] = useState(false);
  const minor = isMinorDob(dob) || rel === "child";

  const submit = async () => {
    setBusy(true);
    if (member) {
      await updateFamilyMember(ownerId, member.id, { name, relationship: rel as Exclude<Relationship, "self">, dob: dob || undefined, gender: gender || undefined });
      setBusy(false); onDone(null); return;
    }
    const r = await addFamilyMember(ownerId, { relationship: rel as Exclude<Relationship, "self">, name, dob, gender, consent });
    setBusy(false);
    if (!r.ok) { setErrors(r.errors); return; }
    onDone(r.subject);
  };

  return (
    <Modal open={open} onClose={onClose} title={editing ? t("onboarding.family.editTitle") : t("onboarding.family.addTitle")} closeLabel={t("act.close")}
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>{t("act.cancel")}</Button><Button onClick={submit} loading={busy}>{editing ? t("act.save") : t("onboarding.family.addAction")}</Button></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <Field label={t("onboarding.family.name")} required error={errors.name ? t("onboarding.err.name") : null}>
          {(a) => <Input id={a.id} value={name} onChange={(e) => { setName(e.target.value); setErrors({}); }} autoComplete="off" aria-invalid={a.invalid || undefined} aria-describedby={a.describedBy} data-autofocus />}
        </Field>
        <Field label={t("onboarding.family.relationship")} required>
          {(a) => <Select id={a.id} value={rel} onChange={(e) => setRel(e.target.value)}>{RELS.map((r) => <option key={r} value={r}>{t(`onboarding.rel.${r}`)}</option>)}</Select>}
        </Field>
        <Field label={t("onboarding.family.dob")} required error={errors.date ? t("onboarding.err.date") : null}>
          {(a) => <Input id={a.id} type="date" max={today()} value={dob} onChange={(e) => { setDob(e.target.value); setErrors({}); }} aria-invalid={a.invalid || undefined} aria-describedby={a.describedBy} />}
        </Field>
        <Field label={t("onboarding.family.gender")} required error={errors.gender ? t("onboarding.err.choice") : null}>
          {(a) => (
            <Select id={a.id} value={gender} onChange={(e) => { setGender(e.target.value); setErrors({}); }} aria-invalid={a.invalid || undefined} aria-describedby={a.describedBy}>
              <option value="">{t("onboarding.input.choose")}</option>
              <option value="female">{t("onboarding.gender.female")}</option>
              <option value="male">{t("onboarding.gender.male")}</option>
              <option value="other">{t("onboarding.gender.other")}</option>
            </Select>
          )}
        </Field>
        {minor && <Banner tone="info">{t("onboarding.family.minorNote")}</Banner>}
        {!editing && (
          <div>
            <Checkbox checked={consent} onChange={(v) => { setConsent(v); setErrors({}); }} label={t("onboarding.family.consent")} />
            {errors.consent && <p role="alert" className="text-sm font-medium text-danger">{t("onboarding.family.consentNeeded")}</p>}
          </div>
        )}
      </form>
    </Modal>
  );
}
