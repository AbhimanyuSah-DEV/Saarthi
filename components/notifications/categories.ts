"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { NotificationKind } from "@/lib/types";
import { persistOptions, register } from "@/store/persist";

export type NtfCategory = "matches" | "deadlines" | "documents" | "applications" | "account";
export const NTF_CATEGORIES: NtfCategory[] = ["matches", "deadlines", "documents", "applications", "account"];

export const KIND_CATEGORY: Record<NotificationKind, NtfCategory> = {
  new_match: "matches",
  deadline: "deadlines", renewal: "deadlines", draft_reminder: "deadlines",
  document: "documents",
  receipt: "applications", status: "applications", correction: "applications", delay: "applications", decision: "applications", disbursement: "applications",
  family: "account", system: "account",
};

interface CatState {
  enabled: Record<NtfCategory, boolean>;
  setCategory: (c: NtfCategory, on: boolean) => void;
}

/** Per-category preferences (device-local demo preference; the shared notification store has no category switch). */
export const useNtfCategories = register(
  create<CatState>()(
    persist(
      (set) => ({
        enabled: { matches: true, deadlines: true, documents: true, applications: true, account: true },
        setCategory: (c, on) => set((s) => ({ enabled: { ...s.enabled, [c]: on } })),
      }),
      persistOptions<CatState>("ntf-categories"),
    ),
  ),
);
