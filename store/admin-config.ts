"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ApplicationStatus, LocalText, NotificationKind } from "@/lib/types";
import { DEFAULT_TEMPLATES } from "@/data/notification-templates";
import { PERMISSIONS, matrixKey, type MatrixRole, type PermissionId } from "@/lib/roles";
import { nowIso, uid } from "@/lib/utils";
import { apiJson, canCallApi } from "@/services/api-client";
import { persistOptions, register } from "./persist";

export interface OfficerEvent { id: string; at: string; actor: string; kind: "verify" | "approve" | "reject" | "correction" | "escalate"; status: ApplicationStatus; note?: string }
export interface OfficerOverride { status?: ApplicationStatus; escalated?: boolean; events: OfficerEvent[] }
export interface TemplateEdit { title: LocalText; body: LocalText; updatedAt: string }

/** Admin-side persisted config: edited notification templates, simulated role changes, and officer-workspace actions on DEMO rows. */
interface AdminConfigState {
  templates: Partial<Record<NotificationKind, TemplateEdit>>;
  officer: Record<string, OfficerOverride>;
  roleOverrides: Record<string, boolean>;
  setTemplate: (kind: NotificationKind, title: LocalText, body: LocalText) => void;
  resetTemplate: (kind: NotificationKind) => void;
  recordOfficer: (id: string, patch: { status?: ApplicationStatus; escalated?: boolean }, ev: Omit<OfficerEvent, "id" | "at">) => void;
  toggleRole: (role: MatrixRole, perm: PermissionId, value: boolean) => void;
  resetRoles: () => void;
  reset: () => void;
}

export const useAdminConfig = register(
  create<AdminConfigState>()(
    persist(
      (set, get) => ({
        templates: {}, officer: {}, roleOverrides: {},
        setTemplate: (kind, title, body) => {
          set((s) => ({ templates: { ...s.templates, [kind]: { title, body, updatedAt: nowIso() } } }));
          if (canCallApi()) void apiJson("/api/admin/overview", { method: "POST", body: JSON.stringify({ action: "save_templates", templates: get().templates }) });
        },
        resetTemplate: (kind) => {
          set((s) => { const t = { ...s.templates }; delete t[kind]; return { templates: t }; });
          if (canCallApi()) void apiJson("/api/admin/overview", { method: "POST", body: JSON.stringify({ action: "save_templates", templates: get().templates }) });
        },
        recordOfficer: (id, patch, ev) =>
          set((s) => {
            const cur = s.officer[id] ?? { events: [] };
            return { officer: { ...s.officer, [id]: { ...cur, ...patch, events: [...cur.events, { ...ev, id: uid("oe"), at: nowIso() }] } } };
          }),
        toggleRole: (role, perm, value) => {
          if (PERMISSIONS.find((p) => p.id === perm)?.locked) return;
          set((s) => ({ roleOverrides: { ...s.roleOverrides, [matrixKey(role, perm)]: value } }));
          if (canCallApi()) void apiJson("/api/admin/overview", { method: "POST", body: JSON.stringify({ action: "save_roles", roleOverrides: get().roleOverrides }) });
        },
        resetRoles: () => {
          set({ roleOverrides: {} });
          if (canCallApi()) void apiJson("/api/admin/overview", { method: "POST", body: JSON.stringify({ action: "save_roles", roleOverrides: {} }) });
        },
        reset: () => set({ templates: {}, officer: {}, roleOverrides: {} }),
      }),
      persistOptions<AdminConfigState>("admin-config"),
    ),
  ),
);

export const templateFor = (kind: NotificationKind, edits: AdminConfigState["templates"]) => {
  const e = edits[kind];
  const d = DEFAULT_TEMPLATES.find((x) => x.kind === kind);
  return { title: e?.title ?? d?.title ?? { en: "" }, body: e?.body ?? d?.body ?? { en: "" }, edited: !!e };
};
