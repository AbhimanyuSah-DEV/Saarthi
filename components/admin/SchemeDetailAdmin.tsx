"use client";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ExternalLink, Save, ShieldCheck, Trash2 } from "lucide-react";
import { Badge, Banner, EmptyState, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Modal } from "@/components/ui/Modal";
import { Tabs } from "@/components/ui/Tabs";
import { toast } from "@/store/ui";
import { PageHeader, Panel } from "./parts";
import { PublicationBadge } from "./DashboardView";
import { useT } from "@/lib/i18n/useT";
import { useHydrated } from "@/store/persist";
import { recordOrSeed, useSchemeAdmin, type SchemeDraft } from "@/store/scheme-admin";
import { useSession } from "@/store/session";
import { useAnalytics } from "@/store/analytics";
import { getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { isHttpsUrl, nextStates, type PublishError } from "@/lib/scheme-workflow";
import type { Condition, Group, RuleNode, Scheme } from "@/lib/types";
import { formatDate, formatDateTime, formatINR } from "@/lib/utils";

type TabId = "review" | "rules" | "benefit" | "documents" | "form" | "history";

function RuleTree({ node, depth = 0 }: { node: RuleNode; depth?: number }) {
  const { t, tx } = useT();
  if (node.kind === "condition") {
    const c: Condition = node;
    return (
      <li className="rounded-lg border border-line bg-white p-2.5 text-sm">
        <p className="font-medium">{tx(c.ruleText)}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
          <code className="rounded bg-[#F1EFEA] px-1.5 py-0.5">{c.field} {c.op} {Array.isArray(c.value) ? c.value.join(", ") : String(c.value ?? "")}</code>
          <Badge tone={c.mandatory ? "brand" : "neutral"}>{c.mandatory ? t("admin.rules.mandatory") : t("admin.rules.advisory")}</Badge>
        </p>
      </li>
    );
  }
  const g: Group = node;
  return (
    <li>
      <p className="mb-1 text-xs font-bold uppercase tracking-wide text-forest">{g.type === "AND" ? t("admin.rules.all") : t("admin.rules.any")}</p>
      <ul className={`space-y-1.5 border-l-2 border-line pl-3 ${depth > 0 ? "ml-1" : ""}`}>{g.items.map((it, i) => <RuleTree key={i} node={it} depth={depth + 1} />)}</ul>
    </li>
  );
}

const draftFrom = (s: Scheme, rec: ReturnType<typeof recordOrSeed>): SchemeDraft =>
  rec.draft ?? { sourceUrl: rec.sourceUrl, officialApplyUrl: rec.officialApplyUrl, checkedAt: rec.checkedAt, reviewer: rec.reviewer, verificationNote: rec.verificationNote, title: rec.title, summary: rec.summary };

export function SchemeDetailAdmin() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const { id } = useParams<{ id: string }>();
  const seed = getScheme(id);
  const records = useSchemeAdmin((s) => s.records);
  const saveDraft = useSchemeAdmin((s) => s.saveDraft);
  const discardDraft = useSchemeAdmin((s) => s.discardDraft);
  const publish = useSchemeAdmin((s) => s.publish);
  const setState = useSchemeAdmin((s) => s.setState);
  const actor = useSession((s) => s.user?.id ?? "unknown");
  const [tab, setTab] = useState<TabId>("review");
  const rec = seed ? recordOrSeed(seed, records[seed.id]) : null;
  const [draft, setDraft] = useState<SchemeDraft | null>(null);
  const [reviewer, setReviewer] = useState("");
  const [checkedAt, setCheckedAt] = useState("");
  const [errors, setErrors] = useState<PublishError[]>([]);
  const [confirm, setConfirm] = useState<null | "expired" | "retired">(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- seed the editable draft once the store hydrates
  useEffect(() => { if (seed && rec && hydrated && !draft) setDraft(draftFrom(seed, rec)); }, [seed, rec, hydrated, draft]);

  const urlError = useMemo(() => (draft && draft.sourceUrl && !isHttpsUrl(draft.sourceUrl) ? t("admin.schemes.urlError") : null), [draft, t]);
  const form = useMemo(() => (seed ? getFormSchema(seed.templateId) : null), [seed]);

  if (!hydrated) return <PageSkeleton />;
  if (!seed || !rec || !draft) return <EmptyState title={t("admin.schemes.notFound")} action={<Button href="/admin/schemes">{t("admin.schemes.back")}</Button>} />;

  const set = <K extends keyof SchemeDraft>(k: K, v: SchemeDraft[K]) => setDraft({ ...draft, [k]: v });
  const setLoc = (k: "title" | "summary", loc: "en" | "hi" | "mr", v: string) => set(k, { ...draft[k], [loc]: v });
  const next = nextStates(rec.publication);
  const log = (action: string) => useAnalytics.getState().logAudit({ actorId: actor, action, resourceId: seed.id, meta: { version: rec.version } });

  const onSave = () => {
    if (urlError || !draft.title.en.trim() || !draft.summary.en.trim()) { setErrors(["source"]); toast({ tone: "error", text: t("admin.schemes.fixErrors") }); return; }
    saveDraft(seed.id, draft, actor);
    log("scheme.draft.saved");
    toast({ tone: "success", text: t("admin.schemes.draftSaved") });
  };
  const onPublish = () => {
    saveDraft(seed.id, draft, actor);
    const res = publish(seed.id, { reviewer, checkedAt }, actor);
    if (!res.ok) { setErrors(res.errors); toast({ tone: "error", text: t("admin.schemes.fixErrors") }); return; }
    setErrors([]); setReviewer(""); setCheckedAt(""); log("scheme.published");
    toast({ tone: "success", text: t("admin.schemes.published") });
    setDraft(null);
  };
  const onState = () => {
    if (!confirm) return;
    const res = setState(seed.id, confirm, actor);
    if (res.ok) { log(`scheme.${confirm}`); toast({ tone: "success", text: t(`admin.schemes.${confirm}Done`) }); }
    setConfirm(null);
  };
  const errText = (e: PublishError) => t(`admin.schemes.err.${e}`);

  return (
    <div>
      <Button href="/admin/schemes" variant="ghost" size="sm" icon={<ArrowLeft className="size-4" />} className="mb-2">{t("admin.schemes.back")}</Button>
      <PageHeader
        title={<>{tx(rec.title)} <PublicationBadge state={rec.publication} /></>}
        subtitle={`${tx(seed.department)} · v${rec.version}`}
      />
      {rec.publication === "unverified" && <Banner tone="warn" className="mb-4" title={t("admin.schemes.unverifiedTitle")}>{t("admin.schemes.unverifiedBody")}</Banner>}
      {rec.draft && <Banner tone="info" className="mb-4">{t("admin.schemes.hasDraft")}</Banner>}

      <Tabs label={t("admin.schemes.title")} value={tab} onChange={(v) => setTab(v as TabId)} tabs={(["review", "rules", "benefit", "documents", "form", "history"] as const).map((x) => ({ id: x, label: t(`admin.schemes.tab.${x}`) }))} />

      <div className="mt-5">
        {tab === "review" && (
          <div className="grid gap-5 lg:grid-cols-3">
            <Panel title={t("admin.schemes.editTitle")} className="lg:col-span-2">
              <p className="mb-4 text-sm text-muted">{t("admin.schemes.editBody")}</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("admin.schemes.sourceUrl")} error={urlError ?? (errors.includes("source") && !isHttpsUrl(draft.sourceUrl) ? errText("source") : null)} className="sm:col-span-2">{({ id: i, describedBy, invalid }) => <Input id={i} aria-describedby={describedBy} aria-invalid={invalid} inputMode="url" value={draft.sourceUrl} onChange={(e) => set("sourceUrl", e.target.value)} />}</Field>
                <Field label={t("admin.schemes.applyUrl")}>{({ id: i }) => <Input id={i} inputMode="url" value={draft.officialApplyUrl} onChange={(e) => set("officialApplyUrl", e.target.value)} />}</Field>
                <Field label={t("admin.schemes.note2")}>{({ id: i }) => <Input id={i} value={draft.verificationNote} onChange={(e) => set("verificationNote", e.target.value)} />}</Field>
                {(["en", "hi", "mr"] as const).map((l) => (
                  <Field key={`t${l}`} label={`${t("admin.schemes.titleField")} (${t(`lang.${l}`)})`} required={l === "en"}>{({ id: i }) => <Input id={i} lang={l} value={draft.title[l] ?? ""} onChange={(e) => setLoc("title", l, e.target.value)} />}</Field>
                ))}
                {(["en", "hi", "mr"] as const).map((l) => (
                  <Field key={`s${l}`} label={`${t("admin.schemes.summaryField")} (${t(`lang.${l}`)})`} required={l === "en"} className="sm:col-span-2">{({ id: i }) => <Textarea id={i} lang={l} value={draft.summary[l] ?? ""} onChange={(e) => setLoc("summary", l, e.target.value)} className="min-h-20" />}</Field>
                ))}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                <Button icon={<Save className="size-4" />} onClick={onSave}>{t("admin.schemes.saveDraft")}</Button>
                {rec.draft && <Button variant="ghost" icon={<Trash2 className="size-4" />} onClick={() => { discardDraft(seed.id, actor); setDraft(null); log("scheme.draft.discarded"); }}>{t("admin.schemes.discardDraft")}</Button>}
              </div>
            </Panel>

            <div className="space-y-5">
              <Panel title={t("admin.schemes.publishTitle")}>
                <p className="mb-3 text-sm text-muted">{t("admin.schemes.publishBody")}</p>
                {next.includes("published") ? (
                  <div className="space-y-3">
                    <Field label={t("admin.schemes.reviewerName")} required error={errors.includes("reviewer") ? errText("reviewer") : null}>{({ id: i, describedBy, invalid }) => <Input id={i} aria-describedby={describedBy} aria-invalid={invalid} value={reviewer} onChange={(e) => setReviewer(e.target.value)} />}</Field>
                    <Field label={t("admin.schemes.checkedDate")} required error={errors.includes("date") ? errText("date") : errors.includes("date_future") ? errText("date_future") : null}>{({ id: i, describedBy, invalid }) => <Input id={i} type="date" aria-describedby={describedBy} aria-invalid={invalid} value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />}</Field>
                    {errors.includes("source") && <p role="alert" className="text-sm font-medium text-danger">{errText("source")}</p>}
                    <Button full icon={<ShieldCheck className="size-4" />} onClick={onPublish}>{rec.publication === "published" ? t("admin.schemes.publishNew") : t("admin.schemes.publish")}</Button>
                  </div>
                ) : <p className="text-sm text-muted">{t("admin.schemes.cannotPublish")}</p>}
              </Panel>
              {(next.includes("expired") || next.includes("retired")) && (
                <Panel title={t("admin.schemes.lifecycle")}>
                  <div className="flex flex-wrap gap-2">
                    {next.includes("expired") && <Button variant="secondary" onClick={() => setConfirm("expired")}>{t("admin.schemes.markExpired")}</Button>}
                    {next.includes("retired") && <Button variant="danger" onClick={() => setConfirm("retired")}>{t("admin.schemes.retire")}</Button>}
                  </div>
                </Panel>
              )}
              <Panel title={t("admin.schemes.sourceBox")}>
                <p className="break-all text-sm"><a className="inline-flex items-center gap-1 font-semibold text-info underline" href={rec.sourceUrl} target="_blank" rel="noopener noreferrer">{rec.sourceUrl}<ExternalLink className="size-3.5" aria-hidden /></a></p>
                <p className="mt-2 text-sm text-muted">{t("admin.fresh.checked")}: {formatDate(rec.checkedAt, locale)} · {t("admin.schemes.reviewer")}: {rec.reviewer}</p>
                <p className="mt-1 text-xs text-muted">{rec.verificationNote}</p>
              </Panel>
            </div>
          </div>
        )}

        {tab === "rules" && (
          <Panel title={t("admin.schemes.tab.rules")}>
            <p className="mb-3 text-sm text-muted">{t("admin.rules.note")}</p>
            <ul className="space-y-2"><RuleTree node={seed.rules} /></ul>
          </Panel>
        )}

        {tab === "benefit" && (
          <Panel title={t("admin.schemes.tab.benefit")}>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">{t("admin.benefit.type")}</dt><dd className="font-semibold">{seed.benefit.type}</dd></div>
              <div><dt className="text-xs text-muted">{t("admin.benefit.amount")}</dt><dd className="font-semibold">{seed.benefit.amount === null ? t("state.unknown") : formatINR(seed.benefit.amount, locale)}{seed.benefit.frequency ? ` · ${seed.benefit.frequency}` : ""}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted">{t("admin.benefit.description")}</dt><dd>{tx(seed.benefit.description)}</dd></div>
              <div><dt className="text-xs text-muted">{t("admin.benefit.certain")}</dt><dd><Badge tone={seed.benefit.certain ? "success" : "warn"}>{seed.benefit.certain ? t("act.yes") : t("admin.benefit.uncertain")}</Badge></dd></div>
              <div><dt className="text-xs text-muted">{t("admin.benefit.deadline")}</dt><dd className="font-semibold">{seed.deadline === "rolling" ? t("admin.benefit.rolling") : formatDate(seed.deadline, locale)}</dd></div>
            </dl>
          </Panel>
        )}

        {tab === "documents" && (
          <Panel title={t("admin.schemes.tab.documents")}>
            <ul className="space-y-2">
              {seed.documents.map((d) => (
                <li key={d.id} className="rounded-lg border border-line p-3 text-sm">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">{tx(DOC_CATALOG[d.docType].label)} <Badge tone={d.necessity === "required" ? "brand" : "neutral"}>{t(d.necessity === "required" ? "state.required" : d.necessity === "optional" ? "state.optional" : "state.conditional")}</Badge></p>
                  <p className="text-muted">{tx(d.reason)}</p>
                  {d.alternatives.length > 0 && <p className="mt-1 text-xs text-muted">{t("admin.docs.alternatives")}: {d.alternatives.map((a) => tx(DOC_CATALOG[a].label)).join(", ")}</p>}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {tab === "form" && form && (
          <Panel title={t("admin.schemes.tab.form")}>
            <p className="text-sm"><span className="text-muted">{t("admin.form.template")}:</span> <code className="rounded bg-[#F1EFEA] px-1.5 py-0.5">{seed.templateId}</code> · v{form.version} · {tx(form.title)}</p>
            <p className="mt-1 text-sm text-muted">{t("admin.form.recipient")}: {tx(form.recipientAuthority)}</p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <caption className="sr-only">{t("admin.schemes.tab.form")}</caption>
                <thead><tr className="border-b border-line text-xs text-muted"><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.form.section")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.form.field")}</th><th scope="col" className="py-2 pr-3 font-semibold">{t("admin.form.type")}</th><th scope="col" className="py-2 font-semibold">{t("state.required")}</th></tr></thead>
                <tbody>{form.fields.map((f) => <tr key={f.id} className="border-b border-line/60"><td className="py-1.5 pr-3 text-muted">{tx(form.sections.find((s) => s.id === f.section)?.title)}</td><td className="py-1.5 pr-3">{tx(f.label)}{f.sensitive && <Badge tone="warn" className="ml-1.5">{t("admin.form.sensitive")}</Badge>}</td><td className="py-1.5 pr-3 text-muted">{f.type}</td><td className="py-1.5">{f.required ? t("act.yes") : t("act.no")}</td></tr>)}</tbody>
              </table>
            </div>
          </Panel>
        )}

        {tab === "history" && (
          <Panel title={t("admin.schemes.tab.history")}>
            {rec.history.length === 0 ? <p className="text-sm text-muted">{t("admin.schemes.noHistory")}</p> : (
              <ol className="space-y-2">
                {[...rec.history].reverse().map((h) => (
                  <li key={h.id} className="rounded-lg border border-line p-3 text-sm">
                    <p className="font-semibold">{t(`admin.hist.${h.action}`)} · v{h.version}</p>
                    <p className="text-xs text-muted">{formatDateTime(h.at, locale)} · {h.actor}{h.note ? ` · ${h.note}` : ""}</p>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        )}
      </div>

      <Modal open={!!confirm} onClose={() => setConfirm(null)} title={t("admin.schemes.confirmTitle")} closeLabel={t("act.close")}
        footer={<><Button variant="ghost" onClick={() => setConfirm(null)}>{t("act.cancel")}</Button><Button variant={confirm === "retired" ? "danger" : "primary"} onClick={onState}>{t("act.confirm")}</Button></>}>
        <p>{confirm ? t(`admin.schemes.confirm.${confirm}`) : ""}</p>
      </Modal>
    </div>
  );
}
