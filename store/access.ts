"use client";
import { useEffect } from "react";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AccessGrant, GrantScope, SessionUser } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { contactMatches, makeInviteCode, normalizeCode } from "@/lib/access-core";
import { apiJson, canCallApi } from "@/services/api-client";
import { STORAGE_PREFIX, persistOptions, register } from "./persist";

export type ClaimFailure = "not_found" | "revoked" | "expired" | "already_used" | "wrong_role" | "wrong_recipient" | "own_grant";
export type ClaimResult = { ok: true; grant: AccessGrant } | { ok: false; reason: ClaimFailure };

export interface CreateGrantInput {
  subjectId: string;
  grantorId: string;
  granteeKind: "operator" | "family";
  granteeLabel: string;
  /** normalised verified contact (family invites) */
  granteeContact?: string;
  scopes: GrantScope[];
  purpose: string;
  durationHours: number;
  notifyScopes?: boolean;
}

interface AccessState {
  grants: AccessGrant[];
  /** handoff checklist ticks per grant id (operator side) */
  checklist: Record<string, string[]>;
  setChecklist: (grantId: string, item: string, done: boolean) => void;
  /** Citizen creates a grant. It is NOT usable until the invited person claims it with the code. */
  create: (i: CreateGrantInput) => AccessGrant;
  /** Operator / family member redeems the single-use invitation code. */
  claim: (code: string, user: SessionUser) => ClaimResult;
  /** Citizen revokes any time. Takes effect on the very next `hasScope` check. */
  revoke: (grantId: string) => AccessGrant | null;
  reset: () => void;
}

export const useAccess = register(
  create<AccessState>()(
    persist(
      (set, get) => ({
        grants: [],
        checklist: {},
        setChecklist: (grantId, item, done) => {
          set((s) => {
            const cur = new Set(s.checklist[grantId] ?? []);
            if (done) cur.add(item); else cur.delete(item);
            return { checklist: { ...s.checklist, [grantId]: [...cur] } };
          });
          if (canCallApi()) {
            void apiJson(`/api/access/grants/${encodeURIComponent(grantId)}`, {
              method: "PATCH",
              body: JSON.stringify({ item, done }),
            });
          }
        },
        create: (i) => {
          const created = nowIso();
          const g: AccessGrant = {
            id: uid("grant"), subjectId: i.subjectId, grantorId: i.grantorId,
            // `granteeId` stays empty until the code is redeemed, so nobody can match a pending grant.
            granteeId: "", granteeLabel: i.granteeLabel, granteeKind: i.granteeKind,
            scopes: [...new Set(i.scopes)], purpose: i.purpose,
            expiresAt: new Date(Date.now() + i.durationHours * 3_600_000).toISOString(),
            revokedAt: null, createdAt: created, accepted: false, acceptedAt: null,
            inviteCode: makeInviteCode(), granteeContact: i.granteeContact, notifyScopes: i.notifyScopes ?? false,
          };
          set((s) => ({ grants: [g, ...s.grants] }));
          return g;
        },
        claim: (rawCode, user) => {
          const code = normalizeCode(rawCode);
          const g = get().grants.find((x) => x.inviteCode === code);
          if (!g) return { ok: false, reason: "not_found" };
          if (g.revokedAt) return { ok: false, reason: "revoked" };
          if (new Date(g.expiresAt).getTime() <= Date.now()) return { ok: false, reason: "expired" };
          if (g.accepted && g.granteeId !== user.id) return { ok: false, reason: "already_used" };
          if (g.granteeKind === "operator" && user.role !== "operator") return { ok: false, reason: "wrong_role" };
          if (g.granteeKind === "family") {
            if (user.role !== "citizen") return { ok: false, reason: "wrong_role" };
            if (g.grantorId === user.id) return { ok: false, reason: "own_grant" };
            if (!contactMatches(g.granteeContact, user)) return { ok: false, reason: "wrong_recipient" };
          }
          const accepted: AccessGrant = {
            ...g, accepted: true, acceptedAt: g.acceptedAt ?? nowIso(), granteeId: user.id,
            granteeLabel: g.granteeKind === "operator" ? user.name : g.granteeLabel,
          };
          set((s) => ({ grants: s.grants.map((x) => (x.id === g.id ? accepted : x)) }));
          return { ok: true, grant: accepted };
        },
        revoke: (grantId) => {
          let out: AccessGrant | null = null;
          set((s) => ({
            grants: s.grants.map((g) => {
              if (g.id !== grantId || g.revokedAt) return g;
              out = { ...g, revokedAt: nowIso() };
              return out;
            }),
          }));
          return out;
        },
        reset: () => set({ grants: [], checklist: {} }),
      }),
      persistOptions<AccessState>("access"),
    ),
  ),
);

/**
 * Cross-tab sync: the citizen revokes in one tab, the operator's tab must notice immediately.
 * zustand/persist does not listen to `storage` events by itself, so rehydrate on foreign writes.
 */
export function useCrossTabAccessSync() {
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key && e.key.startsWith(STORAGE_PREFIX)) {
        void useAccess.persist.rehydrate();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
}
