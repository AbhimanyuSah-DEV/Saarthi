import { TriangleAlert } from "lucide-react";
import { useT } from "@/lib/i18n/useT";
import { cn } from "@/lib/utils";

/** Flag for records that were not checked against the primary official guideline. */
export function UnverifiedFlag({ className }: { className?: string }) {
  const { t } = useT();
  return (
    <p className={cn("flex items-start gap-1.5 text-xs font-medium text-warn", className)}>
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{t("demo.unverified")}</span>
    </p>
  );
}
