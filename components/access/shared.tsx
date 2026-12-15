"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, Clock, Eye, FileUp, ListChecks, PencilLine, ShieldOff, UserRound, UsersRound } from "lucide-react";
import { Badge, type Tone } from "@/components/ui/Feedback";
import { useT } from "@/lib/i18n/useT";
import { grantState, type DenyReason, type GrantState } from "@/lib/access-core";
import type { AccessGrant, GrantScope, SessionUser } from "@/lib/types";
import type { Scoped } from "@/services/access";

/** Ticking clock (default 1s) so countdowns and "access ended" states react without a reload. */
export function useNow(ms = 1000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), ms);
    return () => window.clearInterval(id);
  }, [ms]);
  return now;
}

export const SCOPE_ICON: Record<GrantScope, ReactNode> = {
  view_profile: <UserRound className="size-4" aria-hidden />,
  upload_docs: <FileUp className="size-4" aria-hidden />,
  draft_application: <PencilLine className="size-4" aria-hidden />,
  view_status: <Eye className="size-4" aria-hidden />,
};

/** Scope chips: text + icon, never colour alone. */
export function ScopeList({ scopes }: { scopes: GrantScope[] }) {
  const { t } = useT();
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label={t("access.scopes")}>
      {scopes.map((s) => (
        <li key={s} className="inline-flex items-center gap-1.5 rounded-full bg-peach px-2.5 py-1 text-xs font-semibold text-brand-strong">
          {SCOPE_ICON[s]}{t(`access.scope.${s}`)}
        </li>
      ))}
    </ul>
  );
}

const STATE_VIEW: Record<GrantState, { tone: Tone; icon: ReactNode }> = {
  pending: { tone: "warn", icon: <Clock className="size-3.5" aria-hidden /> },
  active: { tone: "success", icon: <CheckCircle2 className="size-3.5" aria-hidden /> },
  revoked: { tone: "danger", icon: <ShieldOff className="size-3.5" aria-hidden /> },
  expired: { tone: "neutral", icon: <Clock className="size-3.5" aria-hidden /> },
};
export function GrantStateBadge({ grant, now }: { grant: AccessGrant; now: Date }) {
  const { t } = useT();
  const st = grantState(grant, now);
  return <Badge tone={STATE_VIEW[st].tone} icon={STATE_VIEW[st].icon}>{t(`access.state.${st}`)}</Badge>;
}

export function KindLabel({ kind }: { kind: AccessGrant["granteeKind"] }) {
  const { t } = useT();
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted">
      {kind === "family" ? <UsersRound className="size-4" aria-hidden /> : <ListChecks className="size-4" aria-hidden />}
      {t(`access.kind.${kind}`)}
    </span>
  );
}

export const denyKey = (r: DenyReason | null): string => `access.deny.${r ?? "no_grant"}`;

export type ReadState<T> =
  | { status: "loading" }
  | { status: "ok"; data: T }
  | { status: "denied"; reason: DenyReason }
  | { status: "error" };

/**
 * Runs one scoped service read (services/access.ts re-checks the grant on every call).
 * `reload()` re-reads; a denied result (revoked / expired meanwhile) is surfaced instead of stale data.
 */
export function useScopedRead<T>(fetcher: (grantId: string, user: SessionUser) => Promise<Scoped<T>>, grantId: string, user: SessionUser | null, enabled: boolean) {
  const [state, setState] = useState<ReadState<T>>({ status: "loading" });
  const [tick, setTick] = useState(0);
  const userId = user?.id;
  useEffect(() => {
    if (!enabled || !user) return;
    let cancelled = false;
    void fetcher(grantId, user)
      .then((r) => { if (!cancelled) setState(r.ok ? { status: "ok", data: r.data } : { status: "denied", reason: r.reason }); })
      .catch(() => { if (!cancelled) setState({ status: "error" }); });
    return () => { cancelled = true; };
    // `user` is identified by id; the fetcher is a stable module function
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, grantId, userId, tick]);
  const reload = useCallback(() => { setState({ status: "loading" }); setTick((n) => n + 1); }, []);
  return { state, reload };
}
