"use client";
import { create } from "zustand";
import type { AssistantReply } from "@/services/ai/assistant";
import { uid } from "@/lib/utils";

/**
 * Session-only chat history (NOT persisted: nothing is written to storage, closing the tab clears it).
 * User text is stored already masked (no ID-like numbers). No audio is ever kept.
 */
export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  reply?: AssistantReply;
  /** set when the user answered a confirmation card */
  resolved?: boolean;
}
interface ChatState {
  messages: ChatMessage[];
  busy: boolean;
  add: (m: Omit<ChatMessage, "id">) => ChatMessage;
  resolve: (id: string) => void;
  setBusy: (b: boolean) => void;
  clear: () => void;
}
export const useChat = create<ChatState>((set) => ({
  messages: [], busy: false,
  add: (m) => {
    const msg: ChatMessage = { ...m, id: uid("m") };
    set((s) => ({ messages: [...s.messages, msg].slice(-60) }));
    return msg;
  },
  resolve: (id) => set((s) => ({ messages: s.messages.map((m) => (m.id === id ? { ...m, resolved: true } : m)) })),
  setBusy: (busy) => set({ busy }),
  clear: () => set({ messages: [], busy: false }),
}));
