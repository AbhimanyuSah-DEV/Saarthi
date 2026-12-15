"use client";
import { useEffect, useMemo, useRef } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Eye } from "lucide-react";
import { Banner, Button, DemoTag, EmptyState, PageSkeleton, SectionTitle } from "@/components/ui";
import { AuditPanel } from "@/components/applications/AuditPanel";
import { useApplicationCtx } from "@/components/applications/hooks";
import { registerApplicationHelp } from "@/components/applications/help";
import { useT } from "@/lib/i18n/useT";
import { ROUTES } from "@/lib/routes";
import { useDocuments } from "@/store/documents";
import { useApplications } from "@/store/applications";
import { useProfile } from "@/store/profile";
import { trackBarrier } from "@/store/analytics";
import { gatherAudit } from "@/services/applications";

export default function AuditPage() {
  const { id } = useParams<{ id: string }>();
  const { t, tx, locale } = useT();
  const { app, scheme } = useApplicationCtx(id);
  const docs = useDocuments((s) => s.docs);
  const apps = useApplications((s) => s.apps);
  const answers = useProfile((s) => (app ? s.subjects[app.subjectId]?.answers : undefined));
  const sent = useRef<Set<string>>(new Set());
  useEffect(() => { registerApplicationHelp(); }, []);

  // recomputed whenever the application, vault, profile or language changes
  const g = useMemo(() => (app ? gatherAudit(id, locale) : null), [id, app, docs, apps, answers, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!g || !app) return;
    const language = locale;
    const missing = g.audit.checks.some((c) => c.kind === "doc_missing" && c.status === "fail");
    const invalid = g.audit.checks.some((c) => ["doc_expired", "doc_issue", "doc_attention"].includes(c.kind));
    if (missing && !sent.current.has("m")) { sent.current.add("m"); trackBarrier({ stage: "review", reason: "document_missing", schemeId: app.schemeId, detail: "required_doc_missing", language }); }
    if (invalid && !sent.current.has("i")) { sent.current.add("i"); trackBarrier({ stage: "review", reason: "document_invalid", schemeId: app.schemeId, detail: "doc_needs_fix", language }); }
  }, [g, app, locale]);

  if (!app || !scheme) return <EmptyState title={t("applications.notFound")} body={t("applications.notFoundBody")} action={<Button href={ROUTES.applications}>{t("applications.title")}</Button>} />;
  if (!g) return <PageSkeleton />;
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="space-y-1">
        <SectionTitle as="h1" action={app.isDemo ? <DemoTag /> : undefined}>{t("applications.audit.title")}</SectionTitle>
        <p className="-mt-2 text-muted">{tx(scheme.title)} · {app.id}</p>
      </div>
      <Banner tone="info">{t("applications.audit.intro")}</Banner>
      <AuditPanel audit={g.audit} />
      <div className="sticky bottom-20 z-10 flex flex-wrap gap-3 rounded-panel border border-line bg-white/95 p-3 shadow-pop backdrop-blur lg:bottom-4">
        <Button variant="secondary" href={ROUTES.applicationEdit(id)} icon={<ArrowLeft className="size-4" aria-hidden />}>{t("applications.audit.backEdit")}</Button>
        {g.audit.canProceed
          ? <Button href={ROUTES.applicationPreview(id)} icon={<Eye className="size-4" aria-hidden />}>{t("applications.audit.toPreview")}</Button>
          : <Button disabled icon={<Eye className="size-4" aria-hidden />}>{t("applications.audit.toPreview")}</Button>}
        {!g.audit.canProceed && <p className="self-center text-sm text-muted">{t("applications.audit.fixFirst", { n: g.audit.blocking.length })}</p>}
      </div>
    </div>
  );
}
