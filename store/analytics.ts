"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AuditEvent, BarrierEvent, BarrierReason, BarrierStage, Locale } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";
import { apiJson, canCallApi } from "@/services/api-client";

/**
 * Minimal, privacy-preserving barrier events (PDF §16) + audit trail.
 * NEVER put names, ids, document contents or free text in `detail`: taxonomy codes only.
 */
interface AnalyticsState {
  barriers: BarrierEvent[];
  audit: AuditEvent[];
  trackBarrier: (e: { stage: BarrierStage; reason: BarrierReason; schemeId?: string | null; detail?: string; language: Locale; region?: string }) => void;
  logAudit: (e: { actorId: string; action: string; resourceId?: string | null; meta?: AuditEvent["meta"] }) => void;
  reset: () => void;
}

export const useAnalytics = register(
  create<AnalyticsState>()(
    persist(
      (set) => ({
        barriers: [],
        audit: [],
        trackBarrier: (e) =>
          set((s) => ({
            barriers: [...s.barriers, {
              id: uid("bar"), schemeId: e.schemeId ?? null, stage: e.stage, reason: e.reason, detail: e.detail,
              language: e.language, region: e.region ?? "Maharashtra", source: "observed" as const, occurredAt: nowIso(),
            }].slice(-2000),
          })),
        logAudit: (e) =>
          set((s) => ({
            audit: [...s.audit, { id: uid("aud"), actorId: e.actorId, action: e.action, resourceId: e.resourceId ?? null, timestamp: nowIso(), meta: e.meta }].slice(-2000),
          })),
        reset: () => set({ barriers: [], audit: [] }),
      }),
      persistOptions<AnalyticsState>("analytics"),
    ),
  ),
);

/** Fire-and-forget helpers for use outside React. */
export const trackBarrier = (e: Parameters<AnalyticsState["trackBarrier"]>[0]) => {
  useAnalytics.getState().trackBarrier(e);
  if (canCallApi()) {
    void apiJson("/api/analytics/events", { method: "POST", body: JSON.stringify({ kind: "barrier", ...e }) });
  }
};
export const logAudit = (e: Parameters<AnalyticsState["logAudit"]>[0]) => useAnalytics.getState().logAudit(e);
