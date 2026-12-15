"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { NoticeActionType, NoticeOutcome } from "@/lib/notice-parser";
import { nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";

/**
 * Checklists created from the notice interpreter. Stores ONLY step TYPES (taxonomy codes), optional due dates and
 * tick state: never the notice text, names or numbers (privacy). Labels are rendered from the type in the user's language.
 */
export interface ChecklistItem { id: string; type: NoticeActionType; dueIso: string | null; done: boolean }
export interface HelpChecklist {
  id: string;
  ownerId: string;
  applicationId: string | null;
  outcome: NoticeOutcome;
  items: ChecklistItem[];
  createdAt: string;
}

interface ChecklistState {
  lists: HelpChecklist[];
  create: (c: { ownerId: string; applicationId: string | null; outcome: NoticeOutcome; items: { type: NoticeActionType; dueIso: string | null }[] }) => HelpChecklist;
  toggle: (listId: string, itemId: string) => void;
  remove: (listId: string) => void;
  clearOwner: (ownerId: string) => void;
}

export const useHelpChecklists = register(
  create<ChecklistState>()(
    persist(
      (set) => ({
        lists: [],
        create: ({ ownerId, applicationId, outcome, items }) => {
          const list: HelpChecklist = {
            id: uid("chk"), ownerId, applicationId, outcome, createdAt: nowIso(),
            items: items.map((i) => ({ id: uid("ci"), type: i.type, dueIso: i.dueIso, done: false })),
          };
          set((s) => ({ lists: [list, ...s.lists].slice(0, 50) }));
          return list;
        },
        toggle: (listId, itemId) =>
          set((s) => ({ lists: s.lists.map((l) => (l.id === listId ? { ...l, items: l.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : l)) })),
        remove: (listId) => set((s) => ({ lists: s.lists.filter((l) => l.id !== listId) })),
        clearOwner: (ownerId) => set((s) => ({ lists: s.lists.filter((l) => l.ownerId !== ownerId) })),
      }),
      persistOptions<ChecklistState>("help-checklists"),
    ),
  ),
);
