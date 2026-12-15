"use client";
import { useState } from "react";
import { ImageOff } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";
import { useLowData } from "@/store/prefs";

/**
 * <img> wrapper for photos. In low-data mode the photo is NOT downloaded; a labelled placeholder with a
 * "Show photo" button is rendered instead (each photo loads only on request). Decorative photos pass alt="".
 */
export function SmartImage({ src, alt, className, width, height }: { src: string; alt: string; className?: string; width?: number; height?: number }) {
  const { t } = useT();
  const lowData = useLowData();
  const [shown, setShown] = useState(false);
  if (!lowData || shown) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" className={className} />;
  }
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 bg-peach p-3 text-center text-sm text-brand-strong", className)} style={{ width, height }}>
      <ImageOff className="size-5 shrink-0" aria-hidden />
      {alt && <span className="line-clamp-2">{alt}</span>}
      <button type="button" onClick={() => setShown(true)} className="min-h-9 rounded-lg border border-brand bg-white px-3 font-semibold">{t("help.lowdata.showPhoto")}</button>
    </div>
  );
}
