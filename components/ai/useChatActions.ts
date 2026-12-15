"use client";
import { useCallback } from "react";
import { askAssistant, explainNotification, type AssistantReply } from "@/services/ai/assistant";
import { maskSensitiveText } from "@/lib/ai/guardrails";
import { useNotifications } from "@/store/notifications";
import { translate } from "@/lib/i18n";
import { lt, sleep } from "@/lib/utils";
import type { Locale } from "@/lib/types";
import { useChat } from "./chatStore";
import { useAssistantContext } from "./useAssistantContext";

/** Sends a question to the (mock) assistant and records both sides in the session-only chat. */
export function useChatActions() {
  const { getDeps } = useAssistantContext();
  const add = useChat((s) => s.add);
  const setBusy = useChat((s) => s.setBusy);

  const send = useCallback(async (raw: string, locale?: Locale): Promise<AssistantReply | null> => {
    const text = raw.trim().slice(0, 1500);
    if (!text) return null;
    const deps = getDeps(locale);
    add({ role: "user", text: maskSensitiveText(text).text });
    setBusy(true);
    try {
      const reply = await askAssistant(text, deps);
      add({ role: "assistant", text: reply.text, reply });
      return reply;
    } catch {
      const failed: AssistantReply = { status: "unsure", text: translate(deps.locale, "assistant.error"), citations: [], actions: [], unverifiedDemo: false, speakText: translate(deps.locale, "assistant.error") };
      add({ role: "assistant", text: failed.text, reply: failed });
      return failed;
    } finally { setBusy(false); }
  }, [getDeps, add, setBusy]);

  /** "Explain this" from the notification centre: the notification (plain, PII-free text) is the context. */
  const explain = useCallback(async (notificationId: string, locale?: Locale): Promise<AssistantReply | null> => {
    const n = useNotifications.getState().items.find((i) => i.id === notificationId);
    const l = locale ?? getDeps().locale;
    if (!n) return null;
    add({ role: "user", text: `${translate(l, "dashboard.ntf.explain")}: ${lt(n.title, l)}` });
    setBusy(true);
    try {
      await sleep(250);
      const reply = explainNotification({ kind: n.kind, title: lt(n.title, l), body: lt(n.body, l), href: n.href }, { locale: l });
      add({ role: "assistant", text: reply.text, reply });
      return reply;
    } finally { setBusy(false); }
  }, [getDeps, add, setBusy]);

  return { send, explain };
}
