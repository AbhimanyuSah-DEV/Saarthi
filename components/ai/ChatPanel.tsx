"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Mic, Send, Sparkles, Trash2, WifiOff, X } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { getSuggestions } from "@/lib/ai/page-help-defaults";
import { Badge } from "@/components/ui";
import { useChat } from "./chatStore";
import { useChatActions } from "./useChatActions";
import { useOnline } from "./useOnline";
import { ReplyView } from "./ReplyView";

/** Text chat (bottom sheet on mobile / side panel on desktop; the shell is in AssistantHost). */
export function ChatPanel({ onClose, onVoice }: { onClose: () => void; onVoice: () => void }) {
  const { t, tx } = useT();
  const router = useRouter();
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const online = useOnline();
  const messages = useChat((s) => s.messages);
  const busy = useChat((s) => s.busy);
  const clear = useChat((s) => s.clear);
  const resolve = useChat((s) => s.resolve);
  const add = useChat((s) => s.add);
  const { send } = useChatActions();
  const [draft, setDraft] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const suggestions = getSuggestions(pathname);

  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setDraft("");
    void send(text);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex items-start gap-2 border-b border-line p-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-peach text-brand-strong"><Sparkles className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold leading-tight">{t("assistant.title")}</h2>
          <Badge tone="demo" className="mt-1">{t("assistant.label")}</Badge>
        </div>
        <button type="button" onClick={onVoice} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-peach px-3 text-sm font-semibold text-brand-strong hover:bg-peach-deep"><Mic className="size-4" aria-hidden />{t("assistant.voiceMode")}</button>
        <button type="button" onClick={onClose} aria-label={t("assistant.close")} className="grid size-11 place-items-center rounded-full hover:bg-peach"><X className="size-5" aria-hidden /></button>
      </header>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4" role="log" aria-live="polite" aria-label={t("assistant.title")}>
        <p className="text-xs text-muted">{t("assistant.labelHint")}</p>
        {!user && <p className="rounded-xl bg-info-soft p-3 text-sm text-info">{t("assistant.anon")}</p>}
        {!online && <p className="flex items-center gap-2 rounded-xl bg-warn-soft p-3 text-sm text-warn"><WifiOff className="size-4 shrink-0" aria-hidden />{t("assistant.offline")}</p>}
        {messages.length === 0 && <p className="rounded-2xl bg-peach p-3 text-[0.95rem]">{t("assistant.welcome")}</p>}
        {messages.map((m) => m.role === "user" ? (
          <div key={m.id} className="flex justify-end">
            <p className="max-w-[85%] break-words rounded-2xl rounded-br-md bg-brand px-4 py-2.5 text-[0.95rem] text-white"><span className="sr-only">{t("assistant.you")}: </span>{m.text}</p>
          </div>
        ) : (
          <div key={m.id} className="max-w-[95%] rounded-2xl rounded-bl-md border border-line bg-white p-3.5 shadow-card">
            <span className="sr-only">{t("assistant.saarthi")}: </span>
            {m.reply
              ? <ReplyView reply={m.reply} resolved={m.resolved} onNavigate={onClose}
                  onConfirm={(href) => { resolve(m.id); onClose(); router.push(href); }}
                  onDecline={() => { resolve(m.id); add({ role: "assistant", text: t("assistant.stayed") }); }} />
              : <p className="text-[0.95rem]">{m.text}</p>}
          </div>
        ))}
        {busy && <p className="text-sm text-muted" role="status">{t("assistant.thinking")}</p>}
        <div ref={endRef} />
      </div>

      <div className="space-y-2 border-t border-line p-3">
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label={t("assistant.suggested")} role="group">
          {suggestions.slice(0, 4).map((q) => (
            <button key={q.en} type="button" disabled={busy} onClick={() => void send(tx(q))} className="min-h-9 shrink-0 rounded-full border border-line bg-white px-3 text-sm hover:border-brand hover:bg-peach disabled:opacity-50">{tx(q)}</button>
          ))}
        </div>
        <form onSubmit={submit} className="flex items-end gap-2">
          <label htmlFor="assistant-input" className="sr-only">{t("assistant.inputLabel")}</label>
          <textarea id="assistant-input" ref={inputRef} rows={1} value={draft} maxLength={1500} onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); submit(); } }}
            placeholder={t("assistant.placeholder")} className="max-h-32 min-h-[var(--tap)] flex-1 resize-none rounded-xl border border-[#cfc9c0] bg-white px-3 py-2.5 text-base focus:border-brand" />
          <button type="submit" disabled={busy || !draft.trim()} aria-label={t("assistant.send")} className="grid size-[var(--tap)] shrink-0 place-items-center rounded-xl bg-brand text-white hover:bg-brand-strong disabled:opacity-50"><Send className="size-5" aria-hidden /></button>
        </form>
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span>{t("assistant.privacy")}</span>
          {messages.length > 0 && <button type="button" onClick={clear} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-peach"><Trash2 className="size-3.5" aria-hidden />{t("assistant.clear")}</button>}
        </div>
      </div>
    </div>
  );
}
