"use client";
import { create } from "zustand";
import type { LocalText } from "@/lib/types";
import { uid } from "@/lib/utils";

/** Ephemeral UI state (not persisted): AI assistant overlay + toasts. */
interface AssistantState {
  open: boolean;
  /** pre-filled question when opened from a suggestion */
  prompt: string | null;
  /** open directly in full-screen voice mode */
  voice: boolean;
  openAssistant: (opts?: { prompt?: string; voice?: boolean }) => void;
  closeAssistant: () => void;
}
export const useAssistant = create<AssistantState>((set) => ({
  open: false, prompt: null, voice: false,
  openAssistant: (o) => set({ open: true, prompt: o?.prompt ?? null, voice: o?.voice ?? false }),
  closeAssistant: () => set({ open: false, prompt: null, voice: false }),
}));

export interface Toast { id: string; tone: "success" | "error" | "info" | "warn"; text: LocalText | string }
interface ToastState {
  toasts: Toast[];
  show: (t: Omit<Toast, "id">) => void;
  dismiss: (id: string) => void;
}
export const useToasts = create<ToastState>((set) => ({
  toasts: [],
  show: (t) => {
    const id = uid("t");
    set((s) => ({ toasts: [...s.toasts, { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 6000);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));
export const toast = (t: Omit<Toast, "id">) => useToasts.getState().show(t);
