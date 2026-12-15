"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, Sparkles } from "lucide-react";
import { Banner, Button, Card, DemoTag, EmptyState, Field, PageSkeleton, Select } from "@/components/ui";
import { toast } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { useDocuments, currentVersion } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { ROUTES } from "@/lib/routes";
import { formatDate } from "@/lib/utils";
import { factsFromAnswers, findMismatches, normDate } from "@/lib/doc-analysis";
import type { DocType, DocumentVersion, ExtractedField, VaultDocument } from "@/lib/types";
import { auditView, changeDocType, explainIssue, reviewQueue, saveReview } from "@/services/documents";
import { useVault } from "./useVault";
import { DocStatusBadge } from "./badges";
import { FieldEditor } from "./FieldEditor";
import { IssueCard } from "./IssueCard";
import { ReplaceButton } from "./ReplaceButton";
import { VersionHistory } from "./VersionHistory";
import { PreviewModal } from "./PreviewModal";

const TYPE_OPTIONS = Object.keys(DOC_CATALOG) as DocType[];
const PROFILE_KEY: Record<string, string> = { name_mismatch: "fullName", dob_mismatch: "dob", address_mismatch: "address" };

export function ReviewScreen({ docId, queue }: { docId: string; queue: boolean }) {
  const { t } = useT();
  const vault = useVault();
  const doc = vault.docs.find((d) => d.id === docId) ?? null;
  const userId = vault.userId;
  useEffect(() => { if (doc && userId) auditView(userId, doc.id); }, [doc?.id, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!vault.ready) return <PageSkeleton />;
  if (!doc || !vault.subject || !userId) {
    return (
      <div className="mx-auto max-w-2xl">
        <EmptyState title={t("documents.notFound.title")} body={t("documents.notFound.body")} action={<Button href={ROUTES.documents}>{t("documents.back")}</Button>} />
      </div>
    );
  }
  const v = currentVersion(doc);
  return <ReviewForm key={v.id} doc={doc} version={v} subjectId={vault.subject.id} userId={userId} queue={queue} />;
}

function ReviewForm({ doc, version, subjectId, userId, queue }: {
  doc: VaultDocument; version: DocumentVersion; subjectId: string; userId: string; queue: boolean;
}) {
  const { t, tx, locale } = useT();
  const router = useRouter();
  const answers = useProfile((s) => s.subjects[subjectId]?.answers);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(version.extraction.map((f) => [f.key, f.value])));
  const [expiry, setExpiry] = useState<string>(doc.expiresAt ? doc.expiresAt.slice(0, 10) : "");
  const [preview, setPreview] = useState(false);
  const label = tx(DOC_CATALOG[doc.type].label);
  const facts = useMemo(() => factsFromAnswers(answers ?? {}), [answers]);
  const mismatches = useMemo(() => findMismatches(version.extraction, facts), [version.extraction, facts]);
  const open = version.issues.filter((i) => !i.resolved);
  const remaining = queue ? reviewQueue(subjectId).filter((d) => d.id !== doc.id).length : 0;
  const store = useDocuments.getState();

  const edited: ExtractedField[] = version.extraction.map((f) => ({ ...f, value: f.masked ? f.value : values[f.key] ?? f.value }));

  const fixProfile = (code: string, docValue: string) => {
    const key = PROFILE_KEY[code];
    if (!key) return;
    useProfile.getState().setAnswer(subjectId, key, docValue, "known", "reviewed");
    store.resolveIssue(doc.id, version.id, code);
    toast({ tone: "success", text: t("documents.toast.profileFixed") });
  };
  const resolve = (code: string, toastKey?: string) => {
    store.resolveIssue(doc.id, version.id, code);
    if (toastKey) toast({ tone: "info", text: t(toastKey) });
  };

  const save = () => {
    const iso = expiry ? normDate(expiry) : null;
    const res = saveReview({ docId: doc.id, subjectId, ownerId: userId, fields: edited, expiresAt: iso });
    if (!res.ok) { toast({ tone: "error", text: t("state.error") }); return; }
    toast({ tone: "success", text: t("documents.toast.saved") });
    const next = queue ? reviewQueue(subjectId).find((d) => d.id !== doc.id) : undefined;
    if (next) router.push(`/documents/${next.id}?review=queue`);
    else router.push(ROUTES.documents);
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div>
        <Link href={ROUTES.documents} className="inline-flex min-h-[var(--tap)] items-center gap-1.5 font-semibold text-brand-strong"><ArrowLeft className="size-4" aria-hidden />{t("documents.back")}</Link>
        {queue && <p className="text-sm text-muted" aria-live="polite">{t("documents.review.queue", { n: remaining })}</p>}
      </div>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-3xl font-bold text-forest md:text-4xl">{label}</h1>
          <p className="mt-1 break-all text-muted">{version.fileName} · {t("documents.added", { date: formatDate(doc.createdAt, locale) })}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {doc.source === "demo" && <DemoTag />}
          <DocStatusBadge status={doc.status} />
          <Button size="sm" variant="secondary" icon={<Eye className="size-4" aria-hidden />} onClick={() => setPreview(true)}>{t("act.view")}</Button>
        </div>
      </header>

      <Banner tone="info" title={<span className="inline-flex items-center gap-2"><Sparkles className="size-4" aria-hidden />{t("demo.ai")}</span>}>
        {t("demo.aiNotOfficial")} {t("documents.review.intro")}
      </Banner>

      <Card>
        <h2 className="text-xl font-bold text-forest">{t("documents.review.fields")}</h2>
        <p className="mt-1 text-muted">{t("documents.review.fieldsHelp")}</p>
        <div className="mt-4 grid gap-4">
          <Field label={t("documents.review.type")} help={version.issues.some((i) => i.field === "type" && !i.resolved) ? t("documents.review.typeUnsure") : undefined}>
            {({ id, describedBy }) => (
              <Select id={id} aria-describedby={describedBy} value={doc.type} onChange={(e) => changeDocType(doc.id, subjectId, e.target.value as DocType)}>
                {TYPE_OPTIONS.map((ty) => <option key={ty} value={ty}>{tx(DOC_CATALOG[ty].label)}</option>)}
              </Select>
            )}
          </Field>
          <div className="grid gap-4 md:grid-cols-2">
            {version.extraction.map((f) => (
              <FieldEditor key={f.key} field={f} value={values[f.key] ?? f.value} onChange={(val) => setValues((s) => ({ ...s, [f.key]: val }))} />
            ))}
          </div>
          <Field label={t("documents.review.validTill")} help={t("documents.review.validTillHelp")} optionalText={t("state.optional")}>
            {({ id, describedBy }) => <input id={id} aria-describedby={describedBy} type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} className="w-full min-h-[var(--tap)] rounded-xl border border-[#cfc9c0] bg-white px-4 text-base md:max-w-xs" />}
          </Field>
        </div>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-forest">{t("documents.review.issues")}</h2>
        {version.issues.length === 0 ? (
          <p className="mt-2 text-muted">{t("documents.review.noIssues")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {version.issues.map((is, idx) => {
              const mm = mismatches.find((m) => m.code === is.code);
              return (
                <IssueCard
                  key={`${is.code}-${idx}`} issue={is} explanation={explainIssue(is, doc, locale)}
                  canFixProfile={!!mm}
                  profileFixLabel={t(`documents.issue.fix.${is.code}`)}
                  onFixProfile={mm ? () => fixProfile(is.code, mm.docValue) : undefined}
                  onKeep={mm ? () => resolve(is.code, "documents.toast.kept") : undefined}
                  onReviewed={() => resolve(is.code)}
                  replace={is.code === "duplicate" ? null : <ReplaceButton docId={doc.id} userId={userId} subjectId={subjectId} size="sm" label={t("documents.issue.reupload")} />}
                />
              );
            })}
          </ul>
        )}
        {open.length > 0 && <p className="mt-3 text-sm text-muted">{t("documents.review.openLeft", { n: open.length })}</p>}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-line bg-white p-4 shadow-card">
        <p className="max-w-xl text-sm text-muted">{t("demo.aiNotOfficial")} {t("documents.review.saveHelp")}</p>
        <Button size="lg" onClick={save}>{remaining > 0 ? t("documents.review.saveNext") : t("documents.review.save")}</Button>
      </div>

      <Card>
        <h2 className="text-xl font-bold text-forest">{t("documents.versions.title")}</h2>
        <div className="mt-3"><VersionHistory doc={doc} /></div>
        <div className="mt-3"><ReplaceButton docId={doc.id} userId={userId} subjectId={subjectId} label={t("documents.card.newVersion")} /></div>
      </Card>

      <PreviewModal doc={doc} open={preview} onClose={() => setPreview(false)} />
    </div>
  );
}
