"use client";
import { useMemo, useState } from "react";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { Banner, EmptyState, PageSkeleton } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Field, Input } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Tabs";
import { toast } from "@/store/ui";
import { PageHeader, Panel } from "./parts";
import { PublicationBadge } from "./DashboardView";
import { useT } from "@/lib/i18n/useT";
import { SCHEMES } from "@/data/schemes.seed";
import { ageInDays, isHttpsUrl, STALE_AFTER_DAYS, validatePublish, type PublishError } from "@/lib/scheme-workflow";
import { recordOrSeed, useSchemeAdmin, type SchemeRecord } from "@/store/scheme-admin";
import { useAnalytics } from "@/store/analytics";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";
import { formatDate } from "@/lib/utils";

type Tab = "queue" | "reviewed";
const needsReview = (r: SchemeRecord) => r.publication === "unverified" || r.publication === "expired" || (r.publication === "published" && ageInDays(r.checkedAt) > STALE_AFTER_DAYS);

function ReviewForm({ rec, onDone }: { rec: SchemeRecord; onDone: () => void }) {
  const { t } = useT();
  const saveDraft = useSchemeAdmin((s) => s.saveDraft);
  const publish = useSchemeAdmin((s) => s.publish);
  const actor = useSession((s) => s.user?.id ?? "unknown");
  const [reviewer, setReviewer] = useState("");
  const [checkedAt, setCheckedAt] = useState(new Date().toISOString().slice(0, 10));
  const [sourceUrl, setSourceUrl] = useState(rec.sourceUrl);
  const [errors, setErrors] = useState<PublishError[]>([]);

  const submit = () => {
    const errs = validatePublish({ reviewer, checkedAt, sourceUrl });
    if (errs.length) { setErrors(errs); toast({ tone: "error", text: t("admin.schemes.fixErrors") }); return; }
    const base = rec.draft ?? { officialApplyUrl: rec.officialApplyUrl, verificationNote: rec.verificationNote, title: rec.title, summary: rec.summary, reviewer: rec.reviewer, checkedAt: rec.checkedAt, sourceUrl: rec.sourceUrl };
    saveDraft(rec.schemeId, { ...base, sourceUrl, reviewer, checkedAt }, actor);
    const res = publish(rec.schemeId, { reviewer, checkedAt }, actor);
    if (!res.ok) { setErrors(res.errors); return; }
    useAnalytics.getState().logAudit({ actorId: actor, action: "scheme.verified", resourceId: rec.schemeId, meta: { version: rec.version + 1 } });
    toast({ tone: "success", text: t("admin.verify.done") });
    onDone();
  };
  const err = (...e: PublishError[]) => { const hit = errors.find((x) => e.includes(x)); return hit ? t(`admin.schemes.err.${hit}`) : null; };

  return (
    <div className="mt-3 grid gap-3 rounded-xl bg-peach/50 p-3 md:grid-cols-3">
      <Field label={t("admin.schemes.reviewerName")} required error={err("reviewer")}>{(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} value={reviewer} onChange={(e) => setReviewer(e.target.value)} autoComplete="off" />}</Field>
      <Field label={t("admin.schemes.checkedDate")} required error={err("date", "date_future")}>{(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} type="date" value={checkedAt} onChange={(e) => setCheckedAt(e.target.value)} />}</Field>
      <Field label={t("admin.schemes.sourceUrl")} required error={err("source") ?? (sourceUrl && !isHttpsUrl(sourceUrl) ? t("admin.schemes.urlError") : null)}>{(a) => <Input id={a.id} aria-describedby={a.describedBy} aria-invalid={a.invalid} inputMode="url" value={sourceUrl} onChange={(e) => setSourceUrl(e.target.value)} />}</Field>
      <div className="flex flex-wrap gap-2 md:col-span-3">
        <Button icon={<BadgeCheck className="size-4" />} onClick={submit}>{t("admin.verify.markReviewed")}</Button>
        <Button variant="ghost" onClick={onDone}>{t("act.cancel")}</Button>
      </div>
    </div>
  );
}

export function VerificationAdmin() {
  const { t, tx, locale } = useT();
  const hydrated = useHydrated();
  const records = useSchemeAdmin((s) => s.records);
  const [tab, setTab] = useState<Tab>("queue");
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => SCHEMES.map((s) => recordOrSeed(s, records[s.id])), [records]);
  const queue = rows.filter(needsReview);
  const reviewed = rows.filter((r) => !needsReview(r));
  const list = tab === "queue" ? queue : reviewed;
  if (!hydrated) return <PageSkeleton />;

  return (
    <div>
      <PageHeader title={t("admin.verify.title")} subtitle={t("admin.verify.subtitle")} demo />
      <Banner tone="warn" className="mb-4">{t("admin.verify.note")}</Banner>
      <Tabs label={t("admin.verify.title")} value={tab} onChange={(v) => { setTab(v as Tab); setOpen(null); }} className="mb-4"
        tabs={[{ id: "queue", label: t("admin.verify.tab.queue"), count: queue.length }, { id: "reviewed", label: t("admin.verify.tab.reviewed"), count: reviewed.length }]} />
      {list.length === 0 ? (
        <EmptyState title={t(tab === "queue" ? "admin.verify.emptyQueue" : "admin.verify.emptyReviewed")} body={t(tab === "queue" ? "admin.verify.emptyQueueBody" : "admin.verify.emptyReviewedBody")} action={tab === "queue" ? <Button href="/admin/schemes">{t("admin.quick.schemes")}</Button> : <Button variant="secondary" onClick={() => setTab("queue")}>{t("admin.verify.tab.queue")}</Button>} />
      ) : (
        <ul className="space-y-3">
          {list.map((r) => {
            const age = ageInDays(r.checkedAt);
            return (
              <li key={r.schemeId}>
                <Panel>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-bold">{tx(r.title)} <PublicationBadge state={r.publication} /></p>
                      <p className="mt-1 text-sm text-muted">{t("admin.verify.checkedOn", { date: formatDate(r.checkedAt, locale), n: age })} · {r.reviewer ? t("admin.verify.by", { name: r.reviewer }) : t("admin.verify.noReviewer")}</p>
                      {isHttpsUrl(r.sourceUrl) ? (
                        <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-8 max-w-full items-center gap-1 break-all text-sm font-medium text-brand-strong underline">
                          {r.sourceUrl}<ExternalLink className="size-3.5 shrink-0" aria-hidden /><span className="sr-only">{t("admin.verify.newTab")}</span>
                        </a>
                      ) : <p className="mt-1 text-sm text-danger">{t("admin.verify.noSource")}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="ghost" href={`/admin/schemes/${r.schemeId}`}>{t("admin.inspect")}</Button>
                      {open !== r.schemeId && <Button size="sm" onClick={() => setOpen(r.schemeId)}>{t(tab === "queue" ? "admin.verify.review" : "admin.verify.rereview")}</Button>}
                    </div>
                  </div>
                  {open === r.schemeId && <ReviewForm rec={r} onDone={() => setOpen(null)} />}
                </Panel>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
