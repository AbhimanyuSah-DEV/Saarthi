"use client";
import { useEffect, useMemo, useState } from "react";
import { FolderOpen, UploadCloud } from "lucide-react";
import { Banner, Button, EmptyState, PageSkeleton, Tabs } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import { useDocuments } from "@/store/documents";
import { expiryState } from "@/lib/doc-analysis";
import { ROUTES } from "@/lib/routes";
import { reviewQueue, syncDocumentNotifications, trackMissingOnce } from "@/services/documents";
import { useDocChecklist, useSubjectActions, useVault } from "./useVault";
import { DocCard } from "./DocCard";
import { ChecklistCaveat, ChecklistPanel } from "./ChecklistPanel";
import { MissingPanel, ActionList } from "./MissingPanel";
import { RequirementMap } from "./RequirementMap";
import { SubjectBanner } from "./SubjectBanner";

/** `/documents`: vault + checklist tabs for the ACTIVE person only. */
export function VaultView() {
  const { t, tx } = useT();
  const vault = useVault();
  const { items, schemes, progress } = useDocChecklist(vault.docs, vault.answers);
  const actions = useSubjectActions(vault.subject?.id ?? null, vault.ready);
  const [tab, setTab] = useState<"vault" | "checklist">("vault");
  const userId = vault.userId;
  const subjectId = vault.subject?.id ?? null;

  // keep statuses honest (a document whose stated validity has passed becomes "expired"), then notify (deduped)
  useEffect(() => {
    if (!vault.ready || !userId) return;
    const st = useDocuments.getState();
    vault.docs.forEach((d) => { if (expiryState(d.expiresAt) === "expired" && d.status !== "expired") st.setStatus(d.id, "expired"); });
    syncDocumentNotifications(userId, vault.docs);
  }, [vault.ready, vault.docs, userId]);

  useEffect(() => {
    if (!vault.ready || !subjectId) return;
    items.filter((i) => i.state === "missing" && i.necessity === "required").forEach((i) => trackMissingOnce(subjectId, i.docType, i.requirements[0]?.schemeId));
  }, [vault.ready, subjectId, items]);

  const usedBy = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const it of items) {
      if (!it.satisfiedBy) continue;
      const titles = [...new Set(it.requirements.map((r) => schemes.find((s) => s.scheme.id === r.schemeId)?.scheme.title).filter(Boolean))].map((x) => tx(x));
      m.set(it.satisfiedBy.id, [...(m.get(it.satisfiedBy.id) ?? []), ...titles]);
    }
    return m;
  }, [items, schemes, tx]);

  if (!vault.ready || !vault.subject || !userId) return <PageSkeleton />;

  const pending = reviewQueue(vault.subject.id);
  const needs = vault.docs.filter((d) => d.status === "needs_attention" || d.status === "expired").length;
  const missingReq = items.filter((i) => i.state === "missing" && i.necessity === "required").length;

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-forest md:text-4xl">{t("documents.vault.title")}</h1>
          <p className="mt-2 max-w-2xl text-lg text-muted">{t("documents.vault.sub")}</p>
        </div>
        <Button size="lg" href={`${ROUTES.documents}/upload`} icon={<UploadCloud className="size-5" aria-hidden />}>{t("documents.vault.upload")}</Button>
      </header>
      <SubjectBanner />

      {pending.length > 0 && (
        <Banner tone="info" action={<Button size="sm" href={`/documents/${pending[0].id}?review=queue`}>{t("documents.vault.reviewNow")}</Button>}>
          {t("documents.vault.pending", { n: pending.length })}
        </Banner>
      )}

      <Tabs label={t("documents.vault.tabs")} value={tab} onChange={(v) => setTab(v as "vault" | "checklist")}
        tabs={[
          { id: "vault", label: t("documents.tab.vault"), count: vault.docs.length },
          { id: "checklist", label: t("documents.tab.checklist"), count: missingReq || undefined },
        ]} />

      {tab === "vault" ? (
        vault.docs.length === 0 ? (
          <EmptyState icon={<FolderOpen className="size-7" aria-hidden />} title={t("documents.vault.emptyTitle")} body={t("documents.vault.emptyBody")}
            action={<Button size="lg" href={`${ROUTES.documents}/upload`}>{t("documents.vault.upload")}</Button>} />
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted" aria-live="polite">{t("documents.vault.summary", { n: vault.docs.length, m: needs })}</p>
            <ul className="grid gap-4 lg:grid-cols-2">
              {vault.docs.map((d) => (
                <li key={d.id}><DocCard doc={d} usedBy={usedBy.get(d.id) ?? []} userId={userId} subjectId={vault.subject!.id} /></li>
              ))}
            </ul>
            <p className="text-xs text-muted">{t("documents.vault.privacy")}</p>
          </div>
        )
      ) : (
        <div className="space-y-8">
          <div><ChecklistPanel items={items} schemes={schemes} progress={progress} /><ChecklistCaveat /></div>
          <MissingPanel items={items} actions={actions} subjectId={vault.subject.id} />
          <ActionList actions={actions} />
          <RequirementMap schemes={schemes} docs={vault.docs} subjectId={vault.subject.id} />
        </div>
      )}
    </div>
  );
}
