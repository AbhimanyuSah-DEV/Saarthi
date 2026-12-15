"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { persistOptions, register } from "./persist";

/**
 * Device preferences for low-internet use (PRD 4.10, P2). Holds NO personal data: only a switch.
 * `lowData` makes <SmartImage/> skip photos and tells users heavy content is paused.
 */
interface PrefsState {
  lowData: boolean;
  setLowData: (v: boolean) => void;
}

export const usePrefs = register(
  create<PrefsState>()(persist((set) => ({ lowData: false, setLowData: (lowData) => set({ lowData }) }), persistOptions<PrefsState>("prefs"))),
);

/** `const lowData = useLowData()` : true when the citizen turned on low-data mode. */
export const useLowData = (): boolean => usePrefs((s) => s.lowData);
export const setLowData = (v: boolean) => usePrefs.getState().setLowData(v);

/** Not persisted: whether the public-pages service worker is active on this device (set by ServiceWorkerRegister). */
interface OfflineReadyState { supported: boolean; ready: boolean; set: (p: Partial<Pick<OfflineReadyState, "supported" | "ready">>) => void }
export const useOfflineReady = create<OfflineReadyState>((set) => ({ supported: false, ready: false, set: (p) => set(p) }));
