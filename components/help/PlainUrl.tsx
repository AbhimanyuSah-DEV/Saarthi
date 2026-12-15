"use client";
import { Copy } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { toast } from "@/store/ui";

/**
 * Suspicious link shown as PLAIN TEXT (never an <a>), with a copy button. It is never opened or fetched by Saarthi.
 */
export function PlainUrl({ url }: { url: string }) {
  const { t } = useT();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast({ tone: "success", text: t("help.copied") });
    } catch {
      toast({ tone: "warn", text: t("help.copyFailed") });
    }
  };
  return (
    <div className="flex min-w-0 items-start gap-2 rounded-xl border border-dashed border-[#cfc9c0] bg-[#faf7f2] p-2.5">
      <code className="min-w-0 flex-1 select-all break-all font-mono text-sm text-ink" aria-label={t("help.scam.linkLabel")}>{url.length > 240 ? `${url.slice(0, 240)}…` : url}</code>
      <button type="button" onClick={() => void copy()} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-sm font-semibold hover:bg-peach">
        <Copy className="size-4" aria-hidden />{t("act.copy")}
      </button>
    </div>
  );
}
