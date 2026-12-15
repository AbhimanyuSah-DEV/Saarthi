"use client";
import Link from "next/link";
import { Building2, ClipboardList, ExternalLink, ListChecks, Trash2, UploadCloud } from "lucide-react";
import { Button, Card, Checkbox } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { useDocActions, type DocAction } from "@/store/doc-actions";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { ROUTES } from "@/lib/routes";
import type { ChecklistItem } from "@/lib/eligibility/documents";
import { NecessityBadge, ChecklistStateBadge } from "./badges";

/** Missing (or expired) documents: acceptable alternatives, official steps + link + centre, add to the action checklist. */
export function MissingPanel({ items, actions, subjectId }: { items: ChecklistItem[]; actions: DocAction[]; subjectId: string }) {
  const { t, tx } = useT();
  const gaps = items.filter((i) => i.state === "missing" || i.state === "expired");
  const add = (item: ChecklistItem) => {
    const r = useDocActions.getState().add(subjectId, item.docType, item.requirements[0]?.schemeId);
    toast({ tone: r ? "success" : "info", text: r ? t("documents.todo.added") : t("documents.todo.already") });
  };
  return (
    <section aria-labelledby="missing-h" className="space-y-4">
      <div>
        <h2 id="missing-h" className="text-xl font-bold text-forest md:text-2xl">{t("documents.missing.title")}</h2>
        <p className="mt-1 text-muted">{t("documents.missing.sub")}</p>
      </div>
      {gaps.length === 0 ? (
        <Card tone="pale"><p className="font-semibold text-forest">{t("documents.missing.none")}</p></Card>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {gaps.map((item) => {
            const cat = DOC_CATALOG[item.docType];
            const queued = actions.some((a) => a.docType === item.docType && !a.done);
            return (
              <li key={item.docType}>
                <Card className="h-full space-y-3 p-4 md:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="mr-auto text-lg font-bold">{tx(cat.label)}</h3>
                    <NecessityBadge necessity={item.necessity} />
                    <ChecklistStateBadge state={item.state} />
                  </div>
                  {item.alternatives.length > 0 && (
                    <p className="text-sm"><span className="font-semibold">{t("documents.missing.alternatives")}</span> {item.alternatives.map((a) => tx(DOC_CATALOG[a].label)).join(", ")}</p>
                  )}
                  <div className="text-sm">
                    <p className="font-semibold">{t("documents.missing.how")}</p>
                    <p className="text-muted">{tx(cat.howToGet)}</p>
                  </div>
                  <p className="flex items-start gap-2 text-sm text-muted"><Building2 className="mt-0.5 size-4 shrink-0" aria-hidden />{cat.centre ? t("documents.missing.centre", { centre: tx(cat.centre) }) : t("documents.missing.centreGeneric")}</p>
                  <div className="flex flex-wrap gap-2">
                    {cat.officialUrl && <Button size="sm" variant="secondary" external href={cat.officialUrl} icon={<ExternalLink className="size-4" aria-hidden />}>{t("act.officialSite")}</Button>}
                    <Button size="sm" variant={queued ? "ghost" : "soft"} disabled={queued} icon={<ListChecks className="size-4" aria-hidden />} onClick={() => add(item)}>
                      {queued ? t("documents.todo.onList") : t("documents.todo.add")}
                    </Button>
                    <Button size="sm" href={ROUTES.documents + "/upload"} icon={<UploadCloud className="size-4" aria-hidden />}>{t("documents.missing.uploadNow")}</Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The citizen's own to-do list: get these documents, then continue the draft later. Private to the active person. */
export function ActionList({ actions }: { actions: DocAction[] }) {
  const { t, tx } = useT();
  const toggle = useDocActions((s) => s.toggle);
  const remove = useDocActions((s) => s.remove);
  const open = actions.filter((a) => !a.done).length;
  return (
    <section aria-labelledby="todo-h" className="space-y-3">
      <h2 id="todo-h" className="flex items-center gap-2 text-xl font-bold text-forest md:text-2xl"><ClipboardList className="size-6" aria-hidden />{t("documents.todo.title")}</h2>
      {actions.length === 0 ? (
        <Card tone="peach"><p>{t("documents.todo.empty")}</p></Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {actions.map((a) => (
              <li key={a.id} className="flex items-center gap-2 py-1">
                <Checkbox checked={a.done} onChange={() => toggle(a.id)} className="flex-1" label={<span className={a.done ? "text-muted line-through" : "font-semibold"}>{tx(DOC_CATALOG[a.docType].label)}</span>} />
                {a.schemeId && <Link href={ROUTES.scheme(a.schemeId)} className="hidden text-sm text-brand-strong underline-offset-2 hover:underline sm:inline">{t("documents.todo.scheme")}</Link>}
                <button type="button" onClick={() => remove(a.id)} aria-label={t("documents.todo.remove", { type: tx(DOC_CATALOG[a.docType].label) })} className="grid size-10 place-items-center rounded-full text-muted hover:bg-peach"><Trash2 className="size-4" aria-hidden /></button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">{t("documents.todo.left", { n: open })} {t("documents.todo.draftNote")}</p>
            <Button variant="secondary" href={ROUTES.applications}>{t("documents.todo.continueDraft")}</Button>
          </div>
        </Card>
      )}
    </section>
  );
}
