"use client";
import { useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { Badge, Banner, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Tabs";
import { toast } from "@/store/ui";
import { PageHeader, Panel } from "./parts";
import { useT } from "@/lib/i18n/useT";
import { DEFAULT_TEMPLATES, SAMPLE_VARS, TEMPLATE_VARS, renderTemplate, validateTemplateText } from "@/data/notification-templates";
import { templateFor, useAdminConfig } from "@/store/admin-config";
import { useAnalytics } from "@/store/analytics";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import type { Locale, LocalText, NotificationKind } from "@/lib/types";
import { cn, formatDateTime } from "@/lib/utils";

const LOCALES: Locale[] = ["en", "hi", "mr"];
const text = (l: LocalText, loc: Locale) => l[loc] ?? l.en ?? "";

function Editor({ kind }: { kind: NotificationKind }) {
  const { t, locale } = useT();
  const edits = useAdminConfig((s) => s.templates);
  const setTemplate = useAdminConfig((s) => s.setTemplate);
  const resetTemplate = useAdminConfig((s) => s.resetTemplate);
  const actor = useSession((s) => s.user?.id ?? "unknown");
  const cur = templateFor(kind, edits);
  const [title, setTitle] = useState<LocalText>(cur.title);
  const [body, setBody] = useState<LocalText>(cur.body);
  const [tab, setTab] = useState<Locale>("en");

  const problems = LOCALES.flatMap((l) => [...validateTemplateText(text(title, l)).map((p) => ({ l, field: "title", p })), ...validateTemplateText(text(body, l)).map((p) => ({ l, field: "body", p }))]);
  const vars = Object.fromEntries(TEMPLATE_VARS.map((v) => [v, text(SAMPLE_VARS[v], tab)]));
  const dirty = LOCALES.some((l) => text(title, l) !== text(cur.title, l) || text(body, l) !== text(cur.body, l));
  const edit = edits[kind];

  const save = () => {
    if (problems.length) { toast({ tone: "error", text: t("admin.tpl.fix") }); return; }
    setTemplate(kind, title, body);
    useAnalytics.getState().logAudit({ actorId: actor, action: "template.edited", resourceId: kind });
    toast({ tone: "success", text: t("admin.tpl.saved") });
  };
  const reset = () => {
    const d = DEFAULT_TEMPLATES.find((x) => x.kind === kind);
    resetTemplate(kind);
    if (d) { setTitle(d.title); setBody(d.body); }
    useAnalytics.getState().logAudit({ actorId: actor, action: "template.reset", resourceId: kind });
    toast({ tone: "success", text: t("admin.tpl.resetDone") });
  };

  return (
    <Panel title={t(`dashboard.ntf.kind.${kind}`)} action={edit ? <Badge tone="brand">{t("admin.tpl.edited")}</Badge> : <Badge>{t("admin.tpl.default")}</Badge>}>
      <Tabs label={t("admin.drawer.language")} value={tab} onChange={(v) => setTab(v as Locale)} tabs={LOCALES.map((l) => ({ id: l, label: t(`lang.${l}`) }))} className="mb-3" />
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="space-y-3">
          <Field label={t("admin.tpl.titleField")} error={problems.find((x) => x.l === tab && x.field === "title") ? t("admin.tpl.problem") : null}>
            {(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={text(title, tab)} onChange={(e) => setTitle({ ...title, [tab]: e.target.value })} />}
          </Field>
          <Field label={t("admin.tpl.bodyField")} help={t("admin.tpl.vars", { vars: TEMPLATE_VARS.map((v) => `{${v}}`).join(" ") })} error={problems.find((x) => x.l === tab && x.field === "body") ? t("admin.tpl.problem") : null}>
            {(a) => <Textarea id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={text(body, tab)} onChange={(e) => setBody({ ...body, [tab]: e.target.value })} />}
          </Field>
          <p className="text-xs text-muted">{t("admin.tpl.noPii")}</p>
        </div>
        <div>
          <p className="mb-1 text-sm font-semibold">{t("admin.tpl.preview")}</p>
          <div className={cn("rounded-panel border border-line bg-peach p-4")} aria-live="polite">
            <p className="font-bold">{renderTemplate(text(title, tab), vars) || "-"}</p>
            <p className="mt-1 text-sm">{renderTemplate(text(body, tab), vars) || "-"}</p>
          </div>
          <p className="mt-2 text-xs text-muted">{t("admin.tpl.sample")}</p>
          {edit && <p className="mt-1 text-xs text-muted">{t("admin.tpl.updated", { at: formatDateTime(edit.updatedAt, locale) })}</p>}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button icon={<Save className="size-4" />} onClick={save} disabled={!dirty}>{t("act.save")}</Button>
        <Button variant="ghost" icon={<RotateCcw className="size-4" />} onClick={reset} disabled={!edit && !dirty}>{t("admin.tpl.reset")}</Button>
      </div>
    </Panel>
  );
}

export function TemplatesAdmin() {
  const { t } = useT();
  const hydrated = useHydrated();
  const edits = useAdminConfig((s) => s.templates);
  const [kind, setKind] = useState<NotificationKind>(DEFAULT_TEMPLATES[0].kind);
  if (!hydrated) return <PageSkeleton />;
  return (
    <div>
      <PageHeader title={t("admin.tpl.title")} subtitle={t("admin.tpl.subtitle")} demo />
      <Banner tone="info" className="mb-4">{t("admin.tpl.note")}</Banner>
      <div className="grid gap-4 lg:grid-cols-[16rem_1fr]">
        <nav aria-label={t("admin.tpl.list")} className="min-w-0">
          <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {DEFAULT_TEMPLATES.map((d) => (
              <li key={d.kind} className="shrink-0 lg:shrink">
                <button type="button" aria-current={kind === d.kind ? "true" : undefined} onClick={() => setKind(d.kind)}
                  className={cn("flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-medium", kind === d.kind ? "border-brand bg-peach text-brand-strong" : "border-line bg-white hover:bg-peach/50")}>
                  <span>{t(`dashboard.ntf.kind.${d.kind}`)}</span>
                  {edits[d.kind] && <span className="size-2 rounded-full bg-brand" aria-label={t("admin.tpl.edited")} />}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <Editor key={kind} kind={kind} />
      </div>
    </div>
  );
}
