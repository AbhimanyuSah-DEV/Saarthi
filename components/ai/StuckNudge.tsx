"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Lightbulb, X } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { useSession } from "@/store/session";
import { useAssistant } from "@/store/ui";
import { useHydrated } from "@/store/persist";
import { trackBarrier } from "@/store/analytics";
import { emitIdle, onStuck, STUCK_IDLE_MS, type StuckSignal } from "@/lib/ai/stuck";
import { isFormLikeRoute, parseRouteIds } from "@/lib/ai/page-help-defaults";
import type { BarrierStage } from "@/lib/types";

const stageFor = (path: string): BarrierStage =>
  path.startsWith("/onboarding") ? "onboarding" : path.includes("/correction") ? "correction" : path.startsWith("/documents") ? "documents" : "draft";

/**
 * Proactive help (PRD §4.8): offers help at most ONCE per step, never blocks, always dismissible, can be switched off.
 * Triggers: `reportStuck` (2 failures) from forms, or 90 s without interaction on a form-like page.
 * Nothing is recorded: the timer lives in memory and never infers anything about the person. Only the user's acceptance is
 * logged as an anonymous barrier event (taxonomy code, no PII).
 */
export function StuckNudge() {
  const { t, locale } = useT();
  const pathname = usePathname();
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const enabled = useSession((s) => s.proactiveHelp);
  const setProactiveHelp = useSession((s) => s.setProactiveHelp);
  const open = useAssistant((s) => s.open);
  const openAssistant = useAssistant((s) => s.openAssistant);
  const [raw, setSignal] = useState<{ s: StuckSignal; path: string } | null>(null);
  // shown only on the page where it fired and while the assistant is closed
  const signal = raw && raw.path === pathname && !open ? raw.s : null;
  const [note, setNote] = useState(false);
  const offered = useRef(new Set<string>());
  const active = hydrated && !!user && enabled;

  // failure-based signals from forms
  useEffect(() => {
    if (!active) return;
    return onStuck((s) => {
      if (offered.current.has(s.stepKey)) return; // once per step
      offered.current.add(s.stepKey);
      setSignal({ s, path: window.location.pathname });
    });
  }, [active]);

  // inactivity timer on form-like routes (resets on any interaction; purely local)
  useEffect(() => {
    if (!active || !isFormLikeRoute(pathname)) return;
    let timer: ReturnType<typeof setTimeout>;
    const arm = () => { clearTimeout(timer); timer = setTimeout(() => emitIdle(pathname), STUCK_IDLE_MS); };
    arm();
    const evts = ["pointerdown", "keydown", "input", "scroll"] as const;
    evts.forEach((e) => window.addEventListener(e, arm, { passive: true }));
    return () => { clearTimeout(timer); evts.forEach((e) => window.removeEventListener(e, arm)); };
  }, [active, pathname]);

  const accept = useCallback(() => {
    if (!signal) return;
    trackBarrier({ stage: stageFor(pathname), reason: "assistance_requested", schemeId: parseRouteIds(pathname, window.location.search).schemeId ?? null, detail: `stuck_${signal.kind}`, language: locale });
    setSignal(null);
    openAssistant({ prompt: t("assistant.nudge.prompt") });
  }, [signal, pathname, locale, openAssistant, t]);

  if (note) return (
    <div role="status" className="fixed bottom-24 left-3 right-3 z-40 rounded-2xl border border-line bg-white p-3 text-sm shadow-pop md:left-auto md:right-6 md:max-w-sm lg:bottom-6">
      <div className="flex items-start gap-2"><p className="flex-1">{t("assistant.nudge.offDone")}</p>
        <button type="button" onClick={() => setNote(false)} aria-label={t("act.close")} className="grid size-10 place-items-center rounded-full hover:bg-peach"><X className="size-4" aria-hidden /></button></div>
    </div>
  );
  if (!signal || !active) return null;
  const body = signal.kind === "upload" ? t("assistant.nudge.upload") : signal.kind === "idle" ? t("assistant.nudge.idle") : t("assistant.nudge.validation");
  return (
    <aside role="status" aria-label={t("assistant.nudge.title")} className="fixed bottom-24 left-3 right-3 z-40 rounded-2xl border border-brand/40 bg-white p-4 shadow-pop md:left-auto md:right-6 md:max-w-sm lg:bottom-6">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-peach text-brand-strong"><Lightbulb className="size-5" aria-hidden /></span>
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-bold">{t("assistant.nudge.title")}</p>
          <p className="text-sm text-muted">{body}</p>
        </div>
        <button type="button" onClick={() => setSignal(null)} aria-label={t("act.dismiss")} className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-peach"><X className="size-4" aria-hidden /></button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={accept} className="min-h-[var(--tap)] rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong">{t("assistant.nudge.help")}</button>
        <button type="button" onClick={() => setSignal(null)} className="min-h-[var(--tap)] rounded-xl border border-line px-4 text-sm font-semibold hover:bg-peach">{t("assistant.nudge.dismiss")}</button>
        <button type="button" onClick={() => { setProactiveHelp(false); setSignal(null); setNote(true); }} className="min-h-[var(--tap)] rounded-xl px-3 text-sm font-semibold text-muted underline hover:text-ink">{t("assistant.nudge.off")}</button>
      </div>
    </aside>
  );
}
