"use client";
import { useMemo, useState } from "react";
import { Copy, ShieldCheck } from "lucide-react";
import { Banner } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Checkbox, Field, Input, RadioCards, Select, Textarea } from "@/components/ui/Form";
import { useT } from "@/lib/i18n/useT";
import { DURATION_OPTIONS, GRANT_SCOPES, maskContact, normalizeContact } from "@/lib/access-core";
import { createGrant, type CreateGrantResult } from "@/services/access";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";
import type { AccessGrant, GrantScope } from "@/lib/types";

type Kind = "family" | "operator";
const PURPOSES = ["apply", "status", "docs"] as const;
/** Synthetic demo contact of the family-member account (data/demo-users.ts). */
const DEMO_FAMILY = { label: "Priya", contact: "9000000003" };

export function CreateGrantForm({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const subjects = useProfile((s) => s.subjects);
  const mine = useMemo(() => Object.values(subjects).filter((s) => s.ownerId === user?.id), [subjects, user?.id]);
  const [kind, setKind] = useState<Kind>("family");
  const [subjectId, setSubjectId] = useState<string>(() => mine[0]?.id ?? user?.id ?? "");
  const [label, setLabel] = useState("");
  const [contact, setContact] = useState("");
  const [scopes, setScopes] = useState<GrantScope[]>(["view_status"]);
  const [purpose, setPurpose] = useState("");
  const [hours, setHours] = useState<number>(24);
  const [errors, setErrors] = useState<Partial<Record<"scopes" | "purpose" | "contact" | "label" | "subject" | "form", string>>>({});
  const [busy, setBusy] = useState(false);
  const [created, setCreated] = useState<AccessGrant | null>(null);

  const toggle = (s: GrantScope, on: boolean) => setScopes((cur) => (on ? [...new Set([...cur, s])] : cur.filter((x) => x !== s)));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || busy) return;
    const next: typeof errors = {};
    if (scopes.length === 0) next.scopes = t("access.create.err.scopes");
    if (purpose.trim().length < 3) next.purpose = t("access.create.err.purpose");
    if (kind === "family") {
      if (label.trim().length < 2) next.label = t("access.create.err.label");
      if (!normalizeContact(contact)) next.contact = t("access.create.err.contact");
    }
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      const res: CreateGrantResult = await createGrant(user, { subjectId, kind, label, contact, scopes, purpose, durationHours: hours });
      if (res.ok) { setCreated(res.grant); toast({ tone: "success", text: t("access.create.done") }); }
      else setErrors({ [res.error]: t(`access.create.err.${res.error}`) });
    } catch {
      setErrors({ form: t("state.error") });
    } finally { setBusy(false); }
  };

  if (created) {
    return (
      <div className="space-y-4" role="status">
        <Banner tone="success" title={t("access.created.title")}>{t(created.granteeKind === "family" ? "access.created.familyBody" : "access.created.operatorBody")}</Banner>
        <div className="rounded-panel border-2 border-dashed border-brand bg-peach p-4 text-center">
          <p className="text-sm font-semibold text-muted">{t("access.created.codeLabel")}</p>
          <p className="my-2 break-all font-mono text-2xl font-extrabold tracking-widest text-brand-strong md:text-3xl" aria-label={created.inviteCode?.split("").join(" ")}>{created.inviteCode}</p>
          {created.granteeContact && <p className="mb-2 text-sm text-muted">{t("access.created.for", { contact: maskContact(created.granteeContact) })}</p>}
          <Button variant="secondary" icon={<Copy className="size-4" aria-hidden />} onClick={() => { void navigator.clipboard?.writeText(created.inviteCode ?? "").then(() => toast({ tone: "success", text: t("access.created.copied") }), () => undefined); }}>{t("act.copy")}</Button>
        </div>
        <p className="text-sm text-muted">{t("access.created.once")}</p>
        <Button onClick={onDone}>{t("act.done")}</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <RadioCards<Kind> name="kind" legend={t("access.create.kind")} value={kind} onChange={setKind} columns={2} options={[
        { value: "family", label: t("access.kind.family"), hint: t("access.create.kind.familyHint") },
        { value: "operator", label: t("access.kind.operator"), hint: t("access.create.kind.operatorHint") },
      ]} />

      {mine.length > 1 && (
        <Field label={t("access.create.subject")} help={t("access.create.subjectHelp")} error={errors.subject}>
          {(p) => <Select id={p.id} aria-describedby={p.describedBy} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>{mine.map((s) => <option key={s.id} value={s.id}>{s.displayName}</option>)}</Select>}
        </Field>
      )}

      {kind === "family" && (
        <div className="space-y-4 rounded-panel bg-pale p-4">
          <Field label={t("access.create.label")} help={t("access.create.labelHelp")} error={errors.label} required>
            {(p) => <Input id={p.id} aria-describedby={p.describedBy} aria-invalid={p.invalid || undefined} value={label} onChange={(e) => setLabel(e.target.value)} maxLength={60} autoComplete="off" />}
          </Field>
          <Field label={t("access.create.contact")} help={t("access.create.contactHelp")} error={errors.contact} required>
            {(p) => <Input id={p.id} aria-describedby={p.describedBy} aria-invalid={p.invalid || undefined} value={contact} onChange={(e) => setContact(e.target.value)} inputMode="email" maxLength={80} autoComplete="off" />}
          </Field>
          <Button type="button" size="sm" variant="soft" onClick={() => { setLabel(DEMO_FAMILY.label); setContact(DEMO_FAMILY.contact); }}>{t("access.create.demoChip")}</Button>
        </div>
      )}

      <fieldset className="space-y-1">
        <legend className="text-sm font-semibold">{t("access.create.scopes")}</legend>
        <p className="text-sm text-muted">{t("access.create.scopesHelp")}</p>
        {GRANT_SCOPES.map((s) => (
          <div key={s} className="rounded-xl border border-line px-3">
            <Checkbox checked={scopes.includes(s)} onChange={(on) => toggle(s, on)} label={<span><span className="font-semibold">{t(`access.scope.${s}`)}</span><span className="block text-sm text-muted">{t(`access.scope.${s}.help`)}</span></span>} />
          </div>
        ))}
        {errors.scopes && <p role="alert" className="text-sm font-medium text-danger">{errors.scopes}</p>}
      </fieldset>

      <Field label={t("access.create.purpose")} help={t("access.create.purposeHelp")} error={errors.purpose} required>
        {(p) => (
          <>
            <Textarea id={p.id} aria-describedby={p.describedBy} aria-invalid={p.invalid || undefined} value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={200} className="min-h-20" />
            <div className="flex flex-wrap gap-2 pt-1">
              {PURPOSES.map((k) => <button key={k} type="button" onClick={() => setPurpose(t(`access.purpose.${k}`))} className="min-h-10 rounded-full border border-line bg-white px-3 text-sm font-medium hover:bg-peach">{t(`access.purpose.${k}`)}</button>)}
            </div>
          </>
        )}
      </Field>

      <Field label={t("access.create.expiry")} help={t("access.create.expiryHelp")}>
        {(p) => <Select id={p.id} aria-describedby={p.describedBy} value={String(hours)} onChange={(e) => setHours(Number(e.target.value))}>{DURATION_OPTIONS.map((h) => <option key={h} value={h}>{t(`access.dur.${h}`)}</option>)}</Select>}
      </Field>

      <p className="flex items-start gap-2 rounded-xl bg-info-soft p-3 text-sm text-info"><ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />{t("access.create.assurance")}</p>
      {errors.form && <p role="alert" className="text-sm font-medium text-danger">{errors.form}</p>}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" loading={busy}>{t("access.create.submit")}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>{t("act.cancel")}</Button>
      </div>
    </form>
  );
}
