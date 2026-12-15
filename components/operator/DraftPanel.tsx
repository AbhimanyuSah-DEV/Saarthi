"use client";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { Banner } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Field, Select } from "@/components/ui/Form";
import { FormRenderer } from "@/components/applications/FormRenderer";
import { PanelShell, ReadBoundary } from "@/components/access/panels";
import { denyKey, useScopedRead } from "@/components/access/shared";
import { useT } from "@/lib/i18n/useT";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { isRecommendable } from "@/lib/eligibility/engine";
import { createDraft, listDrafts, saveDraftFields, type ScopedApplication } from "@/services/access";
import { validateField, type FormValues } from "@/services/applications";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";
import type { AnswerValue, FormSchema } from "@/lib/types";

const OPEN_SCHEMES = SCHEMES.filter((s) => isRecommendable(s));

/** Fields only the citizen enters / declares themselves: Aadhaar, bank, and the declaration. */
const operatorSchema = (s: FormSchema): FormSchema => ({ ...s, fields: s.fields.filter((f) => !f.sensitive && f.type !== "checkbox") });

export function DraftPanel({ grantId }: { grantId: string }) {
  const { t, tx, locale } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listDrafts, grantId, user, true);
  const [schemeId, setSchemeId] = useState(OPEN_SCHEMES[0]?.id ?? "");
  const [busy, setBusy] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const start = async () => {
    if (!user || !schemeId) return;
    setBusy(true);
    try {
      const res = await createDraft(grantId, user, schemeId);
      if (res.ok) { setOpenId(res.data.id); toast({ tone: "success", text: t(res.data.resumed ? "operator.draft.resumed" : "operator.draft.created") }); reload(); }
      else { const r = res.reason; toast({ tone: "error", text: r === "no_scheme" || r === "blocked" ? t("operator.draft.blocked") : t(denyKey(r)) }); }
    } catch { toast({ tone: "error", text: t("state.error") }); }
    finally { setBusy(false); }
  };

  return (
    <PanelShell title={t("access.drafts.title")} hint={t("operator.draft.hint")}>
      <Banner tone="warn" title={t("operator.draft.noSubmitTitle")}>{t("operator.draft.noSubmit")}</Banner>
      <div className="flex flex-wrap items-end gap-3">
        <Field label={t("operator.draft.pick")} className="min-w-0 flex-1 basis-60">
          {(p) => <Select id={p.id} value={schemeId} onChange={(e) => setSchemeId(e.target.value)}>{OPEN_SCHEMES.map((s) => <option key={s.id} value={s.id}>{tx(s.title)}</option>)}</Select>}
        </Field>
        <Button loading={busy} icon={<Plus className="size-4" aria-hidden />} onClick={() => void start()}>{t("operator.draft.start")}</Button>
      </div>
      <ReadBoundary state={state} reload={reload}>
        {(apps) => apps.length === 0 ? <p className="text-muted">{t("access.drafts.empty")}</p> : (
          <ul className="space-y-3">
            {apps.map((a) => (
              <li key={a.id} className="rounded-xl border border-line p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{(() => { const s = getScheme(a.schemeId); return s ? tx(s.title) : a.schemeId; })()}</p>
                  <Button size="sm" variant="soft" aria-expanded={openId === a.id} onClick={() => setOpenId(openId === a.id ? null : a.id)}>{t(openId === a.id ? "operator.draft.close" : "operator.draft.edit")}</Button>
                </div>
                {openId === a.id && <DraftEditor key={`${a.id}:${a.updatedAt}`} grantId={grantId} app={a} locale={locale} onSaved={reload} />}
              </li>
            ))}
          </ul>
        )}
      </ReadBoundary>
    </PanelShell>
  );
}

function DraftEditor({ grantId, app, locale, onSaved }: { grantId: string; app: ScopedApplication; locale: "en" | "hi" | "mr"; onSaved: () => void }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const schema = useMemo(() => operatorSchema(getFormSchema(getScheme(app.schemeId)?.templateId ?? "generic")), [app.schemeId]);
  const [values, setValues] = useState<FormValues>(app.form);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const change = (id: string, v: AnswerValue) => {
    setValues((cur) => ({ ...cur, [id]: v }));
    setDirty((cur) => new Set(cur).add(id));
  };
  const blur = (id: string) => {
    const f = schema.fields.find((x) => x.id === id);
    if (!f) return;
    const msg = validateField(f, values[id], locale);
    setErrors((cur) => { const n = { ...cur }; if (msg) n[id] = msg; else delete n[id]; return n; });
  };
  const save = async () => {
    if (!user || dirty.size === 0) return;
    const patch: FormValues = Object.fromEntries([...dirty].map((k) => [k, values[k] ?? null]));
    const bad: Record<string, string> = {};
    for (const k of dirty) { const f = schema.fields.find((x) => x.id === k); const m = f ? validateField(f, patch[k], locale) : null; if (m) bad[k] = m; }
    setErrors(bad);
    if (Object.keys(bad).length) { toast({ tone: "error", text: t("operator.draft.fix") }); return; }
    setSaving(true);
    try {
      const res = await saveDraftFields(grantId, user, app.id, patch);
      if (res.ok) { toast({ tone: "success", text: t("operator.draft.saved") }); setDirty(new Set()); onSaved(); }
      else { const r = res.reason; toast({ tone: "error", text: r === "locked" || r === "not_found" ? t(`operator.draft.err.${r}`) : t(denyKey(r)) }); }
    } catch { toast({ tone: "error", text: t("state.error") }); }
    finally { setSaving(false); }
  };

  return (
    <div className="mt-3 space-y-4 border-t border-line pt-3">
      <p className="text-sm text-muted">{t("operator.draft.citizenFills")}</p>
      <FormRenderer schema={schema} values={values} errors={errors} provenance={{}} onChange={change} onBlur={blur} readOnly={!app.editable} />
      {!app.editable && <p className="text-sm text-muted">{t("operator.draft.err.locked")}</p>}
      <Button loading={saving} disabled={dirty.size === 0 || !app.editable} onClick={() => void save()}>{t("operator.draft.save")}</Button>
    </div>
  );
}
