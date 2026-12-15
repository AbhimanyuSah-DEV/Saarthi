"use client";
import { CalendarClock, FileWarning } from "lucide-react";
import { Banner, Button, Card } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import type { FormSchema, Notice } from "@/lib/types";
import { formatDate, lt } from "@/lib/utils";

/** The officer's reason (from the notice), the deadline and the items to fix. Never invents a reason. */
export function NoticeCard({ notice, schema }: { notice: Notice | null; schema: FormSchema | null }) {
  const { t, locale } = useT();
  const fields = notice && schema ? notice.missingFields.filter((m) => !m.startsWith("doc:")).map((m) => schema.fields.find((f) => f.id === m)).filter((f) => !!f) : [];
  const docs = notice ? notice.missingFields.filter((m) => m.startsWith("doc:")) : [];
  return (
    <Card tone="peach" className="space-y-3" aria-labelledby="corr-reason-h">
      <h2 id="corr-reason-h" className="flex items-center gap-2 text-lg font-bold text-forest"><FileWarning className="size-5 text-brand-strong" aria-hidden />{t("appflow.corr.reason")}</h2>
      {notice ? (
        <>
          <p className="text-base">{notice.reasonSummary}</p>
          <p className="flex items-center gap-2 text-sm font-semibold"><CalendarClock className="size-4" aria-hidden />{notice.deadline ? t("appflow.corr.deadline", { date: formatDate(notice.deadline, locale) }) : t("appflow.corr.deadlineNone")}</p>
          {(fields.length > 0 || docs.length > 0) && (
            <div>
              <p className="text-sm font-semibold">{t("appflow.corr.flagged")}</p>
              <ul className="list-disc space-y-0.5 pl-5 text-sm">
                {fields.map((f) => <li key={f.id}>{lt(f.label, locale)}</li>)}
                {docs.map((d) => <li key={d}>{d.slice(4)}</li>)}
              </ul>
            </div>
          )}
        </>
      ) : (
        <Banner tone="info" action={<Button size="sm" variant="secondary" href={ROUTES.helpNotice}>{t("appflow.corr.addNotice")}</Button>}>{t("appflow.corr.reasonUnknown")}</Banner>
      )}
    </Card>
  );
}
