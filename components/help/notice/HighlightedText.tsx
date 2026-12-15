"use client";
import { Fragment, useMemo } from "react";
import { normaliseDigits } from "@/lib/scam-heuristics";
import { useT } from "@/lib/i18n/useT";

export interface Mark { text: string; kind: "deadline" | "uncertain" }

/** Shows the ORIGINAL notice text unchanged, with deadline / uncertain fragments marked (text cues, not colour alone). */
export function HighlightedText({ text, marks }: { text: string; marks: Mark[] }) {
  const { t } = useT();
  const parts = useMemo(() => {
    const hay = normaliseDigits(text);
    const ranges: { start: number; end: number; kind: Mark["kind"] }[] = [];
    for (const m of marks) {
      if (!m.text) continue;
      const i = hay.indexOf(m.text);
      if (i >= 0) ranges.push({ start: i, end: i + m.text.length, kind: m.kind });
    }
    ranges.sort((a, b) => a.start - b.start);
    const out: { s: string; kind?: Mark["kind"] }[] = [];
    let pos = 0;
    for (const r of ranges) {
      if (r.start < pos) continue;
      if (r.start > pos) out.push({ s: text.slice(pos, r.start) });
      out.push({ s: text.slice(r.start, r.end), kind: r.kind });
      pos = r.end;
    }
    if (pos < text.length) out.push({ s: text.slice(pos) });
    return out;
  }, [text, marks]);

  return (
    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-[#faf7f2] p-4 font-sans text-[0.95rem] leading-relaxed">
      {parts.map((p, i) => (
        <Fragment key={i}>
          {p.kind === "deadline" && <mark className="rounded bg-warn-soft px-0.5 font-semibold text-ink underline decoration-warn decoration-2 underline-offset-2"><span className="sr-only">{t("help.notice.markDeadline")}: </span>{p.s}</mark>}
          {p.kind === "uncertain" && <mark className="rounded bg-info-soft px-0.5 font-semibold text-ink underline decoration-info decoration-dotted decoration-2 underline-offset-2"><span className="sr-only">{t("help.notice.markUncertain")}: </span>{p.s}<sup aria-hidden className="ml-0.5 font-bold text-info">?</sup></mark>}
          {!p.kind && p.s}
        </Fragment>
      ))}
    </pre>
  );
}
