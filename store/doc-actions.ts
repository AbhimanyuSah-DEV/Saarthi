"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DocType } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";

/**
 * Document action checklist ("get this document, then continue my draft later").
 * Persisted demo data. Keyed by the subject whose vault it belongs to; never shown for another subject.
 */
export interface DocAction {
  id: string;
  /** subject (self or dependent) */
  subjectId: string;
  docType: DocType;
  /** scheme that needs it, for the "continue" link */
  schemeId?: string;
  done: boolean;
  createdAt: string;
  doneAt: string | null;
}

interface DocActionsState {
  items: DocAction[];
  add: (subjectId: string, docType: DocType, schemeId?: string) => DocAction | null;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clearSubject: (subjectId: string) => void;
}

export const useDocActions = register(
  create<DocActionsState>()(
    persist(
      (set, get) => ({
        items: [],
        add: (subjectId, docType, schemeId) => {
          if (get().items.some((i) => i.subjectId === subjectId && i.docType === docType && !i.done)) return null;
          const item: DocAction = { id: uid("dact"), subjectId, docType, schemeId, done: false, createdAt: nowIso(), doneAt: null };
          set((s) => ({ items: [item, ...s.items] }));
          return item;
        },
        toggle: (id) => set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, done: !i.done, doneAt: i.done ? null : nowIso() } : i)) })),
        remove: (id) => set((s) => ({ items: s.items.filter((i) => i.id !== id) })),
        clearSubject: (subjectId) => set((s) => ({ items: s.items.filter((i) => i.subjectId !== subjectId) })),
      }),
      persistOptions<DocActionsState>("doc-actions"),
    ),
  ),
);
