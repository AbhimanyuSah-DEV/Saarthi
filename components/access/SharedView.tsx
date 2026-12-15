"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";
import { Banner, DemoTag } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { useT } from "@/lib/i18n/useT";
import { formatRemaining, msRemaining } from "@/lib/access-core";
import { ROUTES } from "@/lib/routes";
import { formatDateTime } from "@/lib/utils";
import { describeGrant, listDrafts, listDocuments, listStatuses, readProfile, sessionDenyReason } from "@/services/access";
import { useCrossTabAccessSync } from "@/store/access";
import { useSession } from "@/store/session";
import { DocsView, PanelShell, ProfileView, ReadBoundary, StatusView } from "./panels";
import { ScopeList, denyKey, useNow, useScopedRead } from "./shared";
import type { GrantScope } from "@/lib/types";

/** Read-only view for a family member. Every read goes through services/access.ts (scope + expiry re-checked per call). */
export function SharedView() {
  const { t, locale } = useT();
  const params = useParams<{ grantId: string }>();
  const grantId = params.grantId;
  const user = useSession((s) => s.user);
  const now = useNow();
  useCrossTabAccessSync();
  const info = user ? describeGrant(grantId, user) : null;
  const reason = user ? sessionDenyReason(grantId, user, now) : "no_grant";
  const back = <Button href={ROUTES.access} variant="secondary" icon={<ArrowLeft className="size-4" aria-hidden />}>{t("access.shared.back")}</Button>;

  if (!info || reason) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Banner tone={reason === "revoked" || reason === "expired" ? "warn" : "danger"} title={t("access.shared.endedTitle")}>
          <span className="flex items-start gap-2"><ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />{t(denyKey(info ? reason : "no_grant"))}</span>
        </Banner>
        {back}
      </div>
    );
  }
  const { grant, subjectName } = info;
  const has = (s: GrantScope) => grant.scopes.includes(s);
  const missing = (["view_profile", "upload_docs", "draft_application", "view_status"] as GrantScope[]).filter((s) => !has(s));

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Banner tone="info" title={t("access.shared.banner", { name: subjectName || t("state.unknown") })}>
        <div className="space-y-2">
          <ScopeList scopes={grant.scopes} />
          <p>{t("access.shared.readOnly")}</p>
          <p className="text-sm">{t("access.shared.until", { date: formatDateTime(grant.expiresAt, locale), left: formatRemaining(msRemaining(grant, now)) })}</p>
        </div>
      </Banner>
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">{t("access.shared.title", { name: subjectName || t("state.unknown") })}<DemoTag>DEMO</DemoTag></h1>
        {back}
      </header>
      <p className="text-sm text-muted">{t("access.shared.purpose")} {grant.purpose}</p>

      {has("view_profile") && <ProfileSection grantId={grantId} />}
      {has("upload_docs") && <DocsSection grantId={grantId} />}
      {has("view_status") && <StatusSection grantId={grantId} />}
      {has("draft_application") && <DraftsSection grantId={grantId} />}

      {missing.length > 0 && (
        <section aria-label={t("access.shared.notShared")} className="rounded-panel border border-dashed border-line bg-white p-4">
          <h2 className="mb-2 flex items-center gap-2 font-bold"><Lock className="size-4" aria-hidden />{t("access.shared.notShared")}</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">{missing.map((s) => <li key={s}>{t(`access.scope.${s}`)}</li>)}</ul>
        </section>
      )}
      <p className="text-xs text-muted">{t("access.shared.logged")} <Link href={ROUTES.access} className="underline">{t("access.shared.back")}</Link></p>
    </div>
  );
}

function ProfileSection({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(readProfile, grantId, user, true);
  return <PanelShell title={t("access.scope.view_profile")} hint={t("access.shared.profileHint")}><ReadBoundary state={state} reload={reload}>{(d) => <ProfileView data={d} />}</ReadBoundary></PanelShell>;
}
function DocsSection({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listDocuments, grantId, user, true);
  return <PanelShell title={t("access.docs.title")} hint={t("access.shared.docsHint")}><ReadBoundary state={state} reload={reload}>{(d) => <DocsView docs={d} />}</ReadBoundary></PanelShell>;
}
function StatusSection({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listStatuses, grantId, user, true);
  return <PanelShell title={t("access.scope.view_status")} hint={t("access.shared.statusHint")}><ReadBoundary state={state} reload={reload}>{(d) => <StatusView apps={d} />}</ReadBoundary></PanelShell>;
}
function DraftsSection({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listDrafts, grantId, user, true);
  return (
    <PanelShell title={t("access.drafts.title")} hint={t("access.drafts.hint")}>
      <ReadBoundary state={state} reload={reload}>{(d) => (d.length === 0 ? <p className="text-muted">{t("access.drafts.empty")}</p> : <StatusView apps={d} />)}</ReadBoundary>
    </PanelShell>
  );
}
