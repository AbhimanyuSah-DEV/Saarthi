"use client";
import { useState } from "react";
import { Clock, History, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useT } from "@/lib/i18n/useT";
import { formatRemaining, grantState, maskContact, msRemaining } from "@/lib/access-core";
import { formatDateTime } from "@/lib/utils";
import { revokeGrant } from "@/services/access";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { toast } from "@/store/ui";
import { ROUTES } from "@/lib/routes";
import type { AccessGrant } from "@/lib/types";
import { ActivityLog } from "./ActivityLog";
import { GrantStateBadge, KindLabel, ScopeList } from "./shared";

/** One grant. `side="mine"`: the citizen who shared (can revoke, sees activity). `side="with"`: the family member who received it. */
export function GrantCard({ grant, now, side }: { grant: AccessGrant; now: Date; side: "mine" | "with" }) {
  const { t, locale } = useT();
  const user = useSession((s) => s.user);
  const subjectName = useProfile((s) => s.subjects[grant.subjectId]?.displayName);
  const [log, setLog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const st = grantState(grant, now);
  const live = st === "active" || st === "pending";

  const revoke = async () => {
    if (!user) return;
    setBusy(true);
    try {
      const ok = await revokeGrant(user, grant.id);
      toast({ tone: ok ? "success" : "error", text: t(ok ? "access.revoke.done" : "access.revoke.failed") });
      if (ok) setConfirm(false);
    } catch { toast({ tone: "error", text: t("access.revoke.failed") }); }
    finally { setBusy(false); }
  };

  const title = side === "mine"
    ? (st === "pending" && grant.granteeKind === "operator" ? t("access.kind.operator") : grant.granteeLabel)
    : t("access.with.from", { name: subjectName ?? t("state.unknown") });

  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="break-words text-lg font-bold">{title}</h3>
          <KindLabel kind={grant.granteeKind} />
        </div>
        <GrantStateBadge grant={grant} now={now} />
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {side === "mine" && subjectName && <div><dt className="font-semibold text-muted">{t("access.card.for")}</dt><dd>{subjectName}</dd></div>}
        {side === "mine" && grant.granteeContact && <div><dt className="font-semibold text-muted">{t("access.card.contact")}</dt><dd>{maskContact(grant.granteeContact)}</dd></div>}
        <div className="sm:col-span-2"><dt className="font-semibold text-muted">{t("access.card.purpose")}</dt><dd className="break-words">{grant.purpose}</dd></div>
        <div><dt className="font-semibold text-muted">{t("access.card.expiry")}</dt><dd>{formatDateTime(grant.expiresAt, locale)}</dd></div>
        {live && <div><dt className="font-semibold text-muted">{t("access.card.remaining")}</dt><dd className="inline-flex items-center gap-1.5 font-semibold"><Clock className="size-4" aria-hidden />{formatRemaining(msRemaining(grant, now))}</dd></div>}
        {st === "revoked" && grant.revokedAt && <div><dt className="font-semibold text-muted">{t("access.card.revokedAt")}</dt><dd>{formatDateTime(grant.revokedAt, locale)}</dd></div>}
      </dl>
      <div><p className="mb-1.5 text-sm font-semibold text-muted">{t("access.scopes")}</p><ScopeList scopes={grant.scopes} /></div>
      {side === "mine" && st === "pending" && grant.inviteCode && (
        <p className="rounded-xl bg-peach p-3 text-sm">{t("access.card.pendingCode")} <span className="font-mono text-base font-extrabold tracking-wider text-brand-strong">{grant.inviteCode}</span></p>
      )}
      <div className="flex flex-wrap gap-2">
        {side === "with" && st === "active" && <Button href={`${ROUTES.access}/shared/${grant.id}`}>{t("access.with.open")}</Button>}
        {side === "mine" && live && <Button variant="danger" icon={<ShieldOff className="size-4" aria-hidden />} onClick={() => setConfirm(true)}>{t("access.revoke.btn")}</Button>}
        {side === "mine" && <Button variant="ghost" icon={<History className="size-4" aria-hidden />} aria-expanded={log} onClick={() => setLog((v) => !v)}>{t(log ? "access.log.hide" : "access.log.show")}</Button>}
      </div>
      {side === "mine" && log && <ActivityLog grant={grant} />}
      <Modal open={confirm} onClose={() => setConfirm(false)} title={t("access.revoke.title")} closeLabel={t("act.close")}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>{t("act.cancel")}</Button><Button variant="danger" loading={busy} onClick={() => void revoke()}>{t("access.revoke.confirm")}</Button></>}>
        <p>{t("access.revoke.body", { name: grant.granteeLabel })}</p>
      </Modal>
      {side === "with" && st !== "active" && <p className="text-sm text-muted">{t(`access.with.${st}`)}</p>}
    </Card>
  );
}
