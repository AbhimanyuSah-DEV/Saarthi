"use client";
import type { ReactNode } from "react";
import { CircleDashed, FileText, Lock } from "lucide-react";
import { Badge, EmptyState, Skeleton, type Tone } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useT } from "@/lib/i18n/useT";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { getScheme } from "@/data/schemes.seed";
import { describeStored, questionForField } from "@/data/questions";
import { fieldLabel } from "@/lib/profile-fields";
import { formatDate, formatDateTime } from "@/lib/utils";
import { denyKey, type ReadState } from "./shared";
import type { ScopedApplication, ScopedDoc, ScopedProfile } from "@/services/access";
import type { AnswerValue } from "@/lib/types";

export function PanelShell({ title, hint, children, action }: { title: string; hint?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <Card className="space-y-3 p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{title}</h2>
          {hint && <p className="text-sm text-muted">{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </Card>
  );
}

/** Loading / denied / error wrapper shared by every scoped panel. */
export function ReadBoundary<T>({ state, reload, children }: { state: ReadState<T>; reload: () => void; children: (data: T) => ReactNode }) {
  const { t } = useT();
  if (state.status === "loading") return <div className="space-y-2" aria-busy="true"><Skeleton className="h-6 w-1/2" /><Skeleton className="h-6 w-2/3" /><Skeleton className="h-6 w-1/3" /></div>;
  if (state.status === "denied") return <p role="alert" className="flex items-center gap-2 rounded-xl bg-danger-soft p-3 text-danger"><Lock className="size-4 shrink-0" aria-hidden />{t(denyKey(state.reason))}</p>;
  if (state.status === "error") return (
    <div role="alert" className="space-y-2 rounded-xl bg-warn-soft p-3 text-warn">
      <p>{t("state.error")}</p>
      <Button size="sm" variant="secondary" onClick={reload}>{t("act.retry")}</Button>
    </div>
  );
  return <>{children(state.data)}</>;
}

export function ProfileView({ data }: { data: ScopedProfile }) {
  const { t, locale } = useT();
  const entries = Object.entries(data.answers).filter(([, a]) => a.status === "known");
  if (entries.length === 0) return <p className="text-muted">{t("access.profile.empty")}</p>;
  return (
    <>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {entries.map(([key, a]) => {
          const q = questionForField(key);
          const shown = (q ? describeStored(q, data.answers, locale) : null) ?? formatValue(a.value);
          return (
            <div key={key} className="min-w-0 border-b border-line/60 pb-2">
              <dt className="text-xs font-semibold text-muted">{fieldLabel(key)[locale] ?? fieldLabel(key).en}</dt>
              <dd className="break-words font-medium">{shown}</dd>
            </div>
          );
        })}
      </dl>
      {data.withheld > 0 && <p className="mt-3 flex items-start gap-2 rounded-xl bg-pale p-3 text-sm text-forest"><Lock className="mt-0.5 size-4 shrink-0" aria-hidden />{t("access.profile.withheld", { n: data.withheld })}</p>}
    </>
  );
}
const formatValue = (v: AnswerValue): string => (v === null ? "-" : Array.isArray(v) ? v.join(", ") : String(v));

const DOC_TONE: Record<string, Tone> = { reviewed: "success", needs_attention: "warn", expired: "danger", uploaded: "neutral" };
export function DocsView({ docs }: { docs: ScopedDoc[] }) {
  const { t, tx, locale } = useT();
  if (docs.length === 0) return <p className="text-muted">{t("access.docs.empty")}</p>;
  return (
    <>
      <ul className="divide-y divide-line/60">
        {docs.map((d) => (
          <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="flex min-w-0 items-center gap-2 font-medium"><FileText className="size-4 shrink-0 text-muted" aria-hidden /><span className="truncate">{tx(DOC_CATALOG[d.type].label)}</span></span>
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {d.expiresAt && <span>{t("access.docs.expires", { date: formatDate(d.expiresAt, locale) })}</span>}
              <Badge tone={DOC_TONE[d.status] ?? "neutral"} icon={<CircleDashed className="size-3.5" aria-hidden />}>{t(`doc.${d.status}`)}</Badge>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">{t("access.docs.metaOnly")}</p>
    </>
  );
}

export function StatusView({ apps }: { apps: ScopedApplication[] }) {
  const { t, tx, locale } = useT();
  if (apps.length === 0) return <p className="text-muted">{t("access.status.empty")}</p>;
  return (
    <ul className="space-y-2">
      {apps.map((a) => {
        const scheme = getScheme(a.schemeId);
        return (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3">
            <div className="min-w-0">
              <p className="truncate font-semibold">{scheme ? tx(scheme.title) : a.schemeId}</p>
              <p className="text-xs text-muted">{t("access.status.updated", { date: formatDateTime(a.updatedAt, locale) })}</p>
            </div>
            <span className="flex items-center gap-2">
              {a.isDemo && <Badge tone="demo">DEMO</Badge>}
              <Badge tone="info" icon={<CircleDashed className="size-3.5" aria-hidden />}>{t(`status.${a.status}`)}</Badge>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export function EmptyPanel({ title, body, action }: { title: string; body?: string; action?: ReactNode }) {
  return <EmptyState title={title} body={body} action={action} />;
}
