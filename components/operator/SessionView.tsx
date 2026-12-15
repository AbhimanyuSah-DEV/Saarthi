"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ShieldCheck, ShieldOff } from "lucide-react";
import { Banner, DemoTag } from "@/components/ui/Feedback";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Form";
import { Tabs } from "@/components/ui/Tabs";
import { PanelShell, ProfileView, ReadBoundary, StatusView } from "@/components/access/panels";
import { ScopeList, denyKey, useNow, useScopedRead } from "@/components/access/shared";
import { useT } from "@/lib/i18n/useT";
import { formatRemaining, msRemaining } from "@/lib/access-core";
import { ROUTES } from "@/lib/routes";
import { formatDateTime } from "@/lib/utils";
import { describeGrant, endSession, listStatuses, readProfile, sessionDenyReason, simulateCitizenRevoke, startSessionAudit } from "@/services/access";
import { useCrossTabAccessSync } from "@/store/access";
import { useSession } from "@/store/session";
import type { GrantScope } from "@/lib/types";
import { DocsPanel } from "./DocsPanel";
import { DraftPanel } from "./DraftPanel";
import { HandoffPanel } from "./HandoffPanel";

type TabId = "profile" | "docs" | "draft" | "status" | "handoff";
const dash = ROUTES.operator;

export function SessionView() {
  const { t, locale } = useT();
  const { grantId } = useParams<{ grantId: string }>();
  const router = useRouter();
  const user = useSession((s) => s.user);
  const now = useNow();
  useCrossTabAccessSync();
  const [started, setStarted] = useState(false);
  const [understood, setUnderstood] = useState(false);
  const [tab, setTab] = useState<TabId | null>(null);
  const endedLogged = useRef(false);

  const info = user ? describeGrant(grantId, user) : null;
  const reason = user ? sessionDenyReason(grantId, user, now) : "no_grant";

  // log when consent ended underneath an open session
  useEffect(() => {
    if (started && reason && user && !endedLogged.current) { endedLogged.current = true; endSession(user, grantId); }
  }, [started, reason, user, grantId]);

  const back = <Button href={dash} variant="secondary" icon={<ArrowLeft className="size-4" aria-hidden />}>{t("operator.session.back")}</Button>;

  // No usable grant: NOTHING about the citizen is rendered (no name, no purpose, no data).
  if (!info || reason) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Banner tone={reason === "revoked" || reason === "expired" ? "warn" : "danger"} title={t("operator.session.endedTitle")}>
          <span className="flex items-start gap-2"><ShieldOff className="mt-0.5 size-4 shrink-0" aria-hidden />{t(denyKey(info ? reason : "no_grant"))}</span>
        </Banner>
        <p className="text-muted">{t("operator.session.endedBody")}</p>
        {back}
      </div>
    );
  }
  const { grant, subjectName } = info;
  const name = subjectName || t("state.unknown");
  const has = (s: GrantScope) => grant.scopes.includes(s);

  if (!started) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">{t("operator.consent.title")}<DemoTag>DEMO</DemoTag></h1>
        <Card className="space-y-4 p-4 md:p-6">
          <p className="text-lg">{t("operator.consent.body", { name })}</p>
          <ScopeList scopes={grant.scopes} />
          <p><span className="font-semibold">{t("access.card.purpose")}:</span> {grant.purpose}</p>
          <p className="text-sm text-muted">{t("operator.consent.until", { date: formatDateTime(grant.expiresAt, locale) })}</p>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            <li>{t("operator.consent.rule1")}</li><li>{t("operator.consent.rule2")}</li><li>{t("operator.consent.rule3")}</li>
          </ul>
          <Checkbox checked={understood} onChange={setUnderstood} label={t("operator.consent.confirm", { name })} />
          <div className="flex flex-wrap gap-3">
            <Button disabled={!understood} onClick={() => { if (user) startSessionAudit(user, grantId); setStarted(true); }}>{t("operator.consent.start")}</Button>
            {back}
          </div>
        </Card>
      </div>
    );
  }

  const tabs: { id: TabId; label: string }[] = [
    ...(has("view_profile") ? [{ id: "profile" as const, label: t("access.scope.view_profile") }] : []),
    ...(has("upload_docs") ? [{ id: "docs" as const, label: t("access.docs.title") }] : []),
    ...(has("draft_application") ? [{ id: "draft" as const, label: t("access.drafts.title") }] : []),
    ...(has("view_status") ? [{ id: "status" as const, label: t("access.scope.view_status") }] : []),
    { id: "handoff", label: t("operator.handoff.title") },
  ];
  const current = tab && tabs.some((x) => x.id === tab) ? tab : tabs[0].id;
  const finish = () => { router.push(dash); };

  return (
    <div className="space-y-5">
      <div role="status" className="sticky top-14 z-20 rounded-panel border border-[#cfe3cb] bg-pale p-3 shadow-card md:top-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-bold text-forest"><ShieldCheck className="size-5 shrink-0" aria-hidden />{t("operator.banner.working", { name })}</p>
            <p className="text-sm">{t("operator.banner.left", { left: formatRemaining(msRemaining(grant, now)) })} · <span className="break-words">{grant.purpose}</span></p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => { simulateCitizenRevoke(grantId); }}>{t("operator.banner.simulate")}</Button>
            <Button size="sm" variant="green" onClick={() => { if (user) endSession(user, grantId); endedLogged.current = true; router.push(dash); }}>{t("operator.banner.end")}</Button>
          </div>
        </div>
        <div className="mt-2"><ScopeList scopes={grant.scopes} /></div>
      </div>

      <h1 className="flex flex-wrap items-center gap-2 text-2xl font-bold">{t("operator.session.title", { name })}<DemoTag>DEMO</DemoTag></h1>
      <Tabs label={t("operator.session.title", { name })} value={current} onChange={(id) => setTab(id as TabId)} tabs={tabs} />

      {current === "profile" && <ProfileTab grantId={grantId} />}
      {current === "docs" && <DocsPanel grantId={grantId} />}
      {current === "draft" && <DraftPanel grantId={grantId} />}
      {current === "status" && <StatusTab grantId={grantId} />}
      {current === "handoff" && <HandoffPanel grantId={grantId} subjectName={name} onFinish={finish} />}
    </div>
  );
}

function ProfileTab({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(readProfile, grantId, user, true);
  return <PanelShell title={t("access.scope.view_profile")} hint={t("operator.profile.hint")}><ReadBoundary state={state} reload={reload}>{(d) => <ProfileView data={d} />}</ReadBoundary></PanelShell>;
}
function StatusTab({ grantId }: { grantId: string }) {
  const { t } = useT();
  const user = useSession((s) => s.user);
  const { state, reload } = useScopedRead(listStatuses, grantId, user, true);
  return <PanelShell title={t("access.scope.view_status")} hint={t("operator.status.hint")}><ReadBoundary state={state} reload={reload}>{(d) => <StatusView apps={d} />}</ReadBoundary></PanelShell>;
}
