"use client";
import Link from "next/link";
import { ClipboardCheck, Trash2 } from "lucide-react";
import { Button, Card, Checkbox, EmptyState, Skeleton } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { formatDate } from "@/lib/utils";
import { useHelpChecklists } from "@/store/help-checklists";
import { useHydrated } from "@/store/persist";
import { useSession } from "@/store/session";

/** The citizen's saved notice checklists (stored on this device; only step types and dates, never notice text). */
export function ChecklistPanel() {
  const { t, locale } = useT();
  const hydrated = useHydrated();
  const userId = useSession((s) => s.user?.id);
  const lists = useHelpChecklists((s) => s.lists);
  const toggle = useHelpChecklists((s) => s.toggle);
  const remove = useHelpChecklists((s) => s.remove);
  const mine = lists.filter((l) => l.ownerId === userId);

  return (
    <section aria-labelledby="chk-title" className="space-y-3">
      <h2 id="chk-title" className="text-xl font-bold">{t("help.notice.checklists")}</h2>
      {!hydrated ? <Skeleton className="h-24 w-full" /> : mine.length === 0 ? (
        <EmptyState icon={<ClipboardCheck className="size-6" aria-hidden />} title={t("help.notice.noChecklists")} body={t("help.notice.noChecklistsBody")} />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {mine.map((l) => {
            const done = l.items.filter((i) => i.done).length;
            return (
              <Card key={l.id} className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{t("help.notice.checklistFrom", { date: formatDate(l.createdAt, locale) })}</p>
                    <p className="text-sm text-muted">{t("help.notice.checklistProgress", { done, total: l.items.length })}</p>
                  </div>
                  <button type="button" onClick={() => remove(l.id)} aria-label={t("help.notice.removeChecklist")} className="grid size-10 place-items-center rounded-full text-danger hover:bg-danger-soft"><Trash2 className="size-5" aria-hidden /></button>
                </div>
                <ul>
                  {l.items.map((i) => (
                    <li key={i.id}>
                      <Checkbox checked={i.done} onChange={() => toggle(l.id, i.id)}
                        label={<span className={i.done ? "text-muted line-through" : ""}>{t(`help.notice.actionType.${i.type}`)}{i.dueIso && <span className="block text-sm text-muted">{t("help.notice.dueBy", { date: formatDate(i.dueIso, locale) })}</span>}</span>} />
                    </li>
                  ))}
                </ul>
                {l.applicationId && <Button href={ROUTES.applicationCorrection(l.applicationId)} variant="soft" size="sm">{t("help.notice.openCorrection")}</Button>}
              </Card>
            );
          })}
        </div>
      )}
      <p className="text-sm text-muted"><Link href={ROUTES.applications} className="font-semibold text-brand-strong underline">{t("help.notice.toApplications")}</Link></p>
    </section>
  );
}
