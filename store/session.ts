"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Locale, SessionUser, UiMode } from "@/lib/types";
import { persistOptions, register } from "./persist";
import { apiJson, canCallApi } from "@/services/api-client";

function syncPrefToServer(patch: Record<string, unknown>) {
  if (!canCallApi()) return;
  if (!useSession.getState().user) return;
  void apiJson("/api/auth/session", { method: "PATCH", body: JSON.stringify(patch) });
}

export type TextSize = "sm" | "md" | "lg" | "xl";
export const TEXT_SCALE: Record<TextSize, number> = { sm: 0.9, md: 1, lg: 1.15, xl: 1.3 };

interface SessionState {
  user: SessionUser | null;
  locale: Locale;
  uiMode: UiMode;
  textSize: TextSize;
  /** Manual / voice onboarding choice (switchable without data loss). */
  onboardingMode: "manual" | "voice";
  /** Proactive "stuck" help enabled (PDF §12). User may disable. */
  proactiveHelp: boolean;
  /** user opted in to speak-aloud prompts (never auto-plays without choice) */
  login: (user: SessionUser) => void;
  logout: () => void;
  updateUser: (patch: Partial<SessionUser>) => void;
  setLocale: (l: Locale) => void;
  setUiMode: (m: UiMode) => void;
  setTextSize: (s: TextSize) => void;
  setOnboardingMode: (m: "manual" | "voice") => void;
  setProactiveHelp: (v: boolean) => void;
}

export const useSession = register(
  create<SessionState>()(
    persist(
      (set) => ({
        user: null,
        locale: "en",
        uiMode: "standard",
        textSize: "md",
        onboardingMode: "manual",
        proactiveHelp: true,
        login: (user) => set({ user }),
        logout: () => set({ user: null }),
        updateUser: (patch) => set((s) => (s.user ? { user: { ...s.user, ...patch } } : s)),
        setLocale: (locale) => { set({ locale }); syncPrefToServer({ locale }); },
        setUiMode: (uiMode) => { set({ uiMode }); syncPrefToServer({ uiMode }); },
        setTextSize: (textSize) => { set({ textSize }); syncPrefToServer({ textSize }); },
        setOnboardingMode: (onboardingMode) => { set({ onboardingMode }); syncPrefToServer({ onboardingMode }); },
        setProactiveHelp: (proactiveHelp) => { set({ proactiveHelp }); syncPrefToServer({ proactiveHelp }); },
      }),
      persistOptions<SessionState>("session"),
    ),
  ),
);

export const useLocale = () => useSession((s) => s.locale);
export const useUser = () => useSession((s) => s.user);
