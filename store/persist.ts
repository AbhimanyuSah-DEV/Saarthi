"use client";
import { create } from "zustand";
import { createJSONStorage } from "zustand/middleware";

/**
 * Demo persistence. SYNTHETIC DATA ONLY lives here (PDF §19: never real citizen data in demo).
 * The real backend replaces these stores with Supabase + RLS; session tokens would be httpOnly cookies,
 * never localStorage. Stores use `skipHydration` and are rehydrated after mount (see Providers)
 * so server HTML and the first client render always match.
 */
export const STORAGE_PREFIX = "saarthi:";

export function persistOptions<T>(name: string, partialize?: (s: T) => Partial<T>) {
  return {
    name: `${STORAGE_PREFIX}${name}`,
    storage: createJSONStorage(() => (typeof window !== "undefined" ? window.localStorage : (undefined as never))),
    skipHydration: true,
    ...(partialize ? { partialize } : {}),
  };
}

type Rehydratable = { persist: { rehydrate: () => Promise<void> | void } };
const registry: Rehydratable[] = [];
export function register<S extends Rehydratable>(store: S): S {
  registry.push(store);
  return store;
}

export async function rehydrateAll(): Promise<void> {
  await Promise.all(registry.map((s) => s.persist.rehydrate()));
}

/** Wipe all Saarthi demo data (used by "Reset demo"). */
export function clearAllDemoData(): void {
  if (typeof window === "undefined") return;
  Object.keys(window.localStorage)
    .filter((k) => k.startsWith(STORAGE_PREFIX))
    .forEach((k) => window.localStorage.removeItem(k));
}

interface HydrationState { hydrated: boolean; set: () => void }
export const useHydration = create<HydrationState>((set) => ({ hydrated: false, set: () => set({ hydrated: true }) }));
/** True after persisted stores were rehydrated on the client. Gate persisted-state UI on this. */
export const useHydrated = () => useHydration((s) => s.hydrated);
