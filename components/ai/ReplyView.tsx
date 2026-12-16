"use client";
import { useState } from "react";
import Link from "next/link";
import { Clock, ExternalLink, MapPin, Navigation, Phone, Volume2, Square, TriangleAlert, ShieldAlert } from "lucide-react";
import type { AssistantReply } from "@/services/ai/assistant";
import { useT } from "@/lib/i18n/useT";
import { cancelSpeech, isSynthesisSupported, speak } from "@/lib/voice/speech";
import { cn, formatDate } from "@/lib/utils";
import { Badge, Button } from "@/components/ui";

const host = (u: string) => { try { return new URL(u).hostname; } catch { return u; } };

/** Renders an assistant reply: text, citations (URL + checked date), unverified flag, action buttons, optional confirmation. */
export function ReplyView({ reply, onNavigate, onConfirm, onDecline, resolved, tone = "chat" }: {
  reply: AssistantReply; onNavigate: () => void; onConfirm?: (href: string) => void; onDecline?: () => void; resolved?: boolean; tone?: "chat" | "voice";
}) {
  const { t, locale } = useT();
  const [speaking, setSpeaking] = useState(false);
  const [placeIdx, setPlaceIdx] = useState(0);
  const lines = reply.text.split("\n");
  const canSpeak = typeof window !== "undefined" && isSynthesisSupported();
  const places = reply.places ?? [];
  const activePlace = places[placeIdx] ?? places[0];

  const toggleSpeak = () => {
    if (speaking) { cancelSpeech(); setSpeaking(false); return; }
    speak(reply.speakText, locale, { onStart: () => setSpeaking(true), onEnd: () => setSpeaking(false), onError: () => setSpeaking(false) });
  };

  return (
    <div className="space-y-3">
      <div className={tone === "voice" ? "space-y-1.5 text-lg leading-relaxed" : "space-y-1.5 text-[0.95rem] leading-relaxed"}>
        {lines.map((l, i) => l.trim() === "" ? <div key={i} className="h-1" aria-hidden /> : l.startsWith("• ")
          ? <p key={i} className="flex gap-2 pl-1"><span aria-hidden>•</span><span className="min-w-0 break-words">{l.slice(2)}</span></p>
          : <p key={i} className="break-words">{l}</p>)}
      </div>

      {reply.status === "refused" && <Badge tone="warn" icon={<ShieldAlert className="size-3.5" aria-hidden />}>{t("assistant.title")}: {t("act.confirm")}</Badge>}

      {reply.citations.length > 0 && (
        <ul className="space-y-1 rounded-xl bg-canvas p-3 text-xs text-muted" aria-label={t("assistant.cited")}>
          {reply.citations.map((c, i) => (
            <li key={`${c.url}-${i}`} className="break-words">
              <span className="font-semibold text-ink">{t("disclaimer.source", { source: c.label, date: c.checkedAt ? formatDate(c.checkedAt, locale) : t("state.unknown") })}</span>{" "}
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-info underline">{host(c.url)}<ExternalLink className="size-3" aria-hidden /></a>
            </li>
          ))}
        </ul>
      )}
      {reply.unverifiedDemo && <p className="flex items-start gap-1.5 text-xs font-medium text-warn"><TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />{t("assistant.unverified")}</p>}

      {places.length > 0 && activePlace && (
        <div className="space-y-2.5 rounded-xl border border-peach-deep bg-canvas p-3">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-forest">
            <MapPin className="size-3.5 text-brand" aria-hidden />
            {t("assistant.places.title", { district: reply.placesDistrict ?? activePlace.districtName })}
          </p>

          <div className="overflow-hidden rounded-lg border border-line bg-white">
            <iframe
              key={activePlace.id}
              title={activePlace.name}
              src={activePlace.osmEmbedUrl}
              className={tone === "voice" ? "h-44 w-full border-0" : "h-36 w-full border-0"}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>

          <ul className="space-y-1.5">
            {places.map((p, idx) => {
              const selected = p.id === activePlace.id;
              return (
                <li
                  key={p.id}
                  className={cn(
                    "rounded-lg border p-2.5 text-xs transition-colors",
                    selected ? "border-brand bg-peach/70" : "border-line bg-white",
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="font-bold text-ink">{p.name}</span>
                    <Badge tone={p.affiliation === "government" ? "success" : "info"}>
                      {t(`assistant.places.aff.${p.affiliation}`)}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-muted">{p.locality} · {p.distanceKm} km</p>
                  <p className="mt-1 text-ink/85">{p.services}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="size-3 shrink-0" aria-hidden />
                      {p.hours}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-ink">
                      <Phone className="size-3 shrink-0 text-brand" aria-hidden />
                      {p.phone}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPlaceIdx(idx)}
                      className={cn(
                        "rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors",
                        selected ? "border-brand bg-brand text-white" : "border-line bg-canvas text-ink hover:bg-peach",
                      )}
                    >
                      {t("assistant.places.pinOnMap")}
                    </button>
                    <a
                      href={p.directionsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-2 py-1 text-[11px] font-semibold text-brand-strong hover:bg-peach"
                    >
                      <Navigation className="size-3" aria-hidden />
                      {t("assistant.places.directions")}
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {reply.confirm && !resolved && (
        <div role="group" aria-label={t("assistant.confirmTitle")} className="space-y-2 rounded-xl border border-brand/40 bg-peach p-3">
          <p className="text-sm font-semibold text-brand-strong">{t("assistant.confirmTitle")}</p>
          <div className="flex flex-wrap gap-2">
            <Button size="md" onClick={() => onConfirm?.(reply.confirm!.href)}>{t("assistant.confirmYes")}</Button>
            <Button size="md" variant="secondary" onClick={() => onDecline?.()}>{t("assistant.confirmNo")}</Button>
          </div>
        </div>
      )}

      {reply.actions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {reply.actions.map((a) => a.external
            ? <a key={a.href} href={a.href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[var(--tap)] items-center gap-1.5 rounded-xl border border-brand bg-white px-3 text-sm font-semibold text-brand-strong hover:bg-peach">{a.label}<ExternalLink className="size-3.5" aria-hidden /></a>
            : <Link key={a.href + a.label} href={a.href} onClick={onNavigate} className="inline-flex min-h-[var(--tap)] items-center rounded-xl border border-brand bg-white px-3 text-sm font-semibold text-brand-strong hover:bg-peach">{a.label}</Link>)}
        </div>
      )}

      {canSpeak && tone === "chat" && (
        <button type="button" onClick={toggleSpeak} aria-pressed={speaking} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-peach hover:text-ink">
          {speaking ? <Square className="size-3.5" aria-hidden /> : <Volume2 className="size-3.5" aria-hidden />}
          {speaking ? t("assistant.voice.stop") : t("assistant.readAloud")}
        </button>
      )}
    </div>
  );
}
