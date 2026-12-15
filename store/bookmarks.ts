"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions, register } from "./persist";
import { apiJson, canCallApi } from "@/services/api-client";

export const MAX_COMPARE = 3;

/**
 * Saved schemes (per user) and the compare selection (max 3). Synthetic demo persistence only.
 * Compare selection is not tied to a user so anonymous visitors can pick schemes before logging in.
 */
interface BookmarksState {
  byUser: Record<string, string[]>;
  compare: string[];
  isSaved: (userId: string | undefined, schemeId: string) => boolean;
  /** returns the new saved state */
  toggleSaved: (userId: string, schemeId: string) => boolean;
  /** "full" when 3 are already selected */
  toggleCompare: (schemeId: string) => "added" | "removed" | "full";
  setCompare: (ids: string[]) => void;
  clearCompare: () => void;
}

export const useBookmarks = register(
  create<BookmarksState>()(
    persist(
      (set, get) => ({
        byUser: {},
        compare: [],
        isSaved: (userId, schemeId) => !!userId && (get().byUser[userId] ?? []).includes(schemeId),
        toggleSaved: (userId, schemeId) => {
          const cur = get().byUser[userId] ?? [];
          const saved = !cur.includes(schemeId);
          set((s) => ({ byUser: { ...s.byUser, [userId]: saved ? [...cur, schemeId] : cur.filter((x) => x !== schemeId) } }));
          if (canCallApi()) {
            void apiJson("/api/schemes/bookmarks", { method: saved ? "POST" : "DELETE", body: JSON.stringify({ schemeId }) });
          }
          return saved;
        },
        toggleCompare: (schemeId) => {
          const cur = get().compare;
          if (cur.includes(schemeId)) { set({ compare: cur.filter((x) => x !== schemeId) }); return "removed"; }
          if (cur.length >= MAX_COMPARE) return "full";
          set({ compare: [...cur, schemeId] });
          return "added";
        },
        setCompare: (ids) => set({ compare: [...new Set(ids)].slice(0, MAX_COMPARE) }),
        clearCompare: () => set({ compare: [] }),
      }),
      persistOptions<BookmarksState>("bookmarks", (s) => ({ byUser: s.byUser, compare: s.compare })),
    ),
  ),
);

/** Saved scheme ids of a user (empty before login). */
export const useSavedIds = (userId: string | undefined): string[] => useBookmarks((s) => (userId ? s.byUser[userId] ?? EMPTY : EMPTY));
const EMPTY: string[] = [];
