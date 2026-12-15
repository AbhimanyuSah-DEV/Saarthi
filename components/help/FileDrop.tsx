"use client";
import { FileUp, X } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { compressImage } from "@/lib/compress-image";
import { useT } from "@/lib/i18n/useT";
import { formatBytes } from "@/lib/utils";
import { useLowData } from "@/store/prefs";

/**
 * Accessible file picker (no drag-only interaction). With low-data mode on, images are shrunk in the browser first.
 * Files never leave the device in this demo.
 */
export function FileDrop({ accept, label, hint, busy, onFile }: { accept: string; label: string; hint: string; busy?: boolean; onFile: (f: File) => void }) {
  const { t } = useT();
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const lowData = useLowData();
  const [picked, setPicked] = useState<{ name: string; size: number; note?: string } | null>(null);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    let file = f; let note: string | undefined;
    if (lowData) {
      const r = await compressImage(f);
      if (r.compressed) { file = r.file; note = t("help.compressed", { from: formatBytes(r.originalSize), to: formatBytes(r.size) }); }
    }
    setPicked({ name: file.name, size: file.size, note });
    onFile(file);
  };
  const clear = () => { setPicked(null); if (ref.current) ref.current.value = ""; };

  return (
    <div className="space-y-2">
      <input ref={ref} id={id} type="file" accept={accept} className="sr-only" disabled={busy} onChange={(e) => void pick(e.target.files?.[0])} />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" loading={busy} icon={<FileUp className="size-5" aria-hidden />} onClick={() => ref.current?.click()}>{label}</Button>
        {picked && !busy && (
          <span className="inline-flex min-w-0 items-center gap-2 rounded-full bg-peach py-1 pl-3 pr-1 text-sm">
            <span className="truncate">{picked.name} ({formatBytes(picked.size)})</span>
            <button type="button" onClick={clear} aria-label={t("act.remove")} className="grid size-7 place-items-center rounded-full hover:bg-peach-deep"><X className="size-4" aria-hidden /></button>
          </span>
        )}
      </div>
      <p className="text-sm text-muted">{hint}</p>
      {picked?.note && <p className="text-sm text-forest">{picked.note}</p>}
    </div>
  );
}
