"use client";
import { useMemo } from "react";
import { useT } from "@/lib/i18n/useT";
import { useAnalytics } from "@/store/analytics";
import { formatDateTime } from "@/lib/utils";
import type { AccessGrant } from "@/lib/types";

const KNOWN = new Set([
  "grant.created", "grant.accepted", "grant.revoked", "session.started", "session.ended", "read.profile", "read.documents", "read.status",
  "read.drafts", "document.upload", "draft.created", "draft.saved", "denied", "handoff.item", "handoff.completed",
]);

/** What the helper did with this grant, newest first. Built from the audit trail, never from the helper's own claims. */
export function ActivityLog({ grant }: { grant: AccessGrant }) {
  const { t, locale } = useT();
  const audit = useAnalytics((s) => s.audit);
  const rows = useMemo(() => audit.filter((e) => e.resourceId === grant.id && e.action.startsWith("access.")).slice().reverse().slice(0, 60), [audit, grant.id]);
  if (rows.length === 0) return <p className="text-sm text-muted">{t("access.log.empty")}</p>;
  return (
    <ol className="space-y-2" aria-label={t("access.log.title")}>
      {rows.map((e) => {
        const key = e.action.slice("access.".length);
        const mine = e.actorId === grant.grantorId;
        const who = mine ? t("access.log.you") : grant.granteeLabel;
        const scope = typeof e.meta?.scope === "string" ? t(`access.scope.${e.meta.scope}`) : null;
        return (
          <li key={e.id} className="rounded-xl bg-canvas px-3 py-2 text-sm">
            <p className="font-medium">{who}: {KNOWN.has(key) ? t(`access.act.${key}`) : key}{scope ? ` (${scope})` : ""}</p>
            <p className="text-xs text-muted">{formatDateTime(e.timestamp, locale)}{e.meta?.simulated ? ` · ${t("access.log.simulated")}` : ""}</p>
          </li>
        );
      })}
    </ol>
  );
}
