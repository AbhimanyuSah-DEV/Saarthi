"use client";
import { useEffect, useRef } from "react";
import { useHydrated } from "@/store/persist";
import { cn } from "@/lib/utils";
import { useAssistant } from "@/store/ui";
import { useT } from "@/lib/i18n/useT";
import { cancelSpeech } from "@/lib/voice/speech";
import { ChatPanel } from "./ChatPanel";
import { VoiceMode } from "./VoiceMode";
import { StuckNudge } from "./StuckNudge";
import { useChatActions } from "./useChatActions";

/**
 * Saarthi AI assistant host (mounted globally by Providers). Bottom sheet on mobile, side panel on desktop, plus a full-screen
 * voice mode. Opened via `useAssistant().openAssistant({ prompt?, voice? })` / TalkButton. Nothing auto-plays or auto-listens.
 * Prompt `notif:<id>` opens with that notification as context ("Explain this").
 */
export function AssistantHost() {
  return <><AssistantOverlay /><StuckNudge /></>;
}

function AssistantOverlay() {
  const { t } = useT();
  const open = useAssistant((s) => s.open);
  const voice = useAssistant((s) => s.voice);
  const prompt = useAssistant((s) => s.prompt);
  const openAssistant = useAssistant((s) => s.openAssistant);
  const close = useAssistant((s) => s.closeAssistant);
  const { send, explain } = useChatActions();
  const returnFocus = useRef<HTMLElement | null>(null);
  const mounted = useHydrated();
  useEffect(() => {
    if (open) { if (!returnFocus.current) returnFocus.current = document.activeElement as HTMLElement | null; }
    else { cancelSpeech(); returnFocus.current?.focus?.(); returnFocus.current = null; }
  }, [open]);

  // A prompt passed in by the opener is sent once (the person pressed a button to get here).
  useEffect(() => {
    if (!open || !prompt) return;
    useAssistant.setState({ prompt: null });
    const m = /^notif:(\S+)$/.exec(prompt);
    void (m ? explain(m[1]) : send(prompt));
  }, [open, prompt, send, explain]);

  useEffect(() => {
    if (!open || voice) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, voice, close]);

  if (!mounted || !open) return null;
  if (voice) return <VoiceMode onClose={close} onText={() => openAssistant({ voice: false })} />;
  return (
    <>
      <div className="fixed inset-0 z-[55] bg-ink/40 md:hidden" onMouseDown={close} aria-hidden />
      <div role="dialog" aria-label={t("assistant.title")}
        className={cn("fixed z-[56] flex flex-col overflow-hidden bg-white shadow-pop",
          "inset-x-0 bottom-0 h-[85vh] rounded-t-panel",
          "md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[420px] md:rounded-none md:border-l md:border-line")}>
        <ChatPanel onClose={close} onVoice={() => openAssistant({ voice: true })} />
      </div>
    </>
  );
}
