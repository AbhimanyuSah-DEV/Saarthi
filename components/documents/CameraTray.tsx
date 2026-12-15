"use client";
import { useEffect, useMemo, useRef } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";

/**
 * Camera capture of several pages. Each capture is one page; pages are grouped into ONE document.
 * Uses the native camera via <input type=file capture>; works on phones, falls back to a file chooser on desktop.
 */
export function CameraTray({ pages, onAdd, onRemove, onClear, onUse, disabled, maxPages }: {
  pages: File[]; onAdd: (files: File[]) => void; onRemove: (i: number) => void; onClear: () => void; onUse: () => void; disabled?: boolean; maxPages: number;
}) {
  const { t } = useT();
  const ref = useRef<HTMLInputElement>(null);
  const urls = useMemo(() => pages.map((f) => URL.createObjectURL(f)), [pages]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const full = pages.length >= maxPages;
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold">{t("documents.camera.title")}</h3>
          <p className="text-sm text-muted">{t("documents.camera.help")}</p>
        </div>
        <input
          ref={ref} type="file" accept="image/jpeg,image/png,image/*" capture="environment" multiple className="sr-only" tabIndex={-1} aria-hidden
          onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) onAdd(f); }}
        />
        <Button variant="secondary" disabled={disabled || full} icon={<Camera className="size-5" aria-hidden />} onClick={() => ref.current?.click()}>
          {pages.length ? t("documents.camera.addPage") : t("documents.camera.start")}
        </Button>
      </div>
      {pages.length > 0 && (
        <>
          <ul className="mt-3 flex flex-wrap gap-3" aria-label={t("documents.camera.pagesLabel")}>
            {pages.map((f, i) => (
              <li key={`${f.name}-${f.lastModified}-${i}`} className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={urls[i]} alt={t("documents.camera.pageAlt", { n: i + 1 })} className="h-24 w-20 rounded-lg border border-line object-cover" />
                <span className="absolute bottom-1 left-1 rounded bg-ink/80 px-1.5 text-xs font-semibold text-white">{i + 1}</span>
                <button type="button" onClick={() => onRemove(i)} aria-label={t("documents.camera.removePage", { n: i + 1 })} className="absolute -right-2 -top-2 grid size-8 place-items-center rounded-full border border-line bg-white shadow-card hover:bg-peach">
                  <X className="size-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-3">
            <Button disabled={disabled} onClick={onUse}>{t("documents.camera.use", { n: pages.length })}</Button>
            <Button variant="ghost" onClick={onClear}>{t("act.clear")}</Button>
          </div>
        </>
      )}
    </div>
  );
}
