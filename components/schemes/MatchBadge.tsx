import { CircleCheck, CircleHelp, CircleX } from "lucide-react";
import { Badge } from "@/components/ui";
import { useT } from "@/lib/i18n/useT";
import type { CondResult, OverallResult } from "@/lib/types";
import { MATCH_KEY } from "./helpers";

/** Overall match status: icon + text (never colour alone). Wording is "may qualify", never "eligible". */
export function MatchBadge({ overall, className }: { overall: OverallResult; className?: string }) {
  const { t } = useT();
  const cfg = {
    APPEARS_TO_MATCH: { tone: "success" as const, icon: <CircleCheck className="size-3.5 shrink-0" aria-hidden /> },
    NEEDS_INFO: { tone: "warn" as const, icon: <CircleHelp className="size-3.5 shrink-0" aria-hidden /> },
    DOES_NOT_MATCH: { tone: "neutral" as const, icon: <CircleX className="size-3.5 shrink-0" aria-hidden /> },
  }[overall];
  return <Badge tone={cfg.tone} icon={cfg.icon} className={className}>{t(MATCH_KEY[overall])}</Badge>;
}

/** Per-condition result: ✔ Met / ✖ Not met / ? Unknown. */
export function CondBadge({ result }: { result: CondResult }) {
  const { t } = useT();
  if (result === "MET") return <Badge tone="success" icon={<CircleCheck className="size-3.5 shrink-0" aria-hidden />}>{t("cond.met")}</Badge>;
  if (result === "UNMET") return <Badge tone="danger" icon={<CircleX className="size-3.5 shrink-0" aria-hidden />}>{t("cond.unmet")}</Badge>;
  return <Badge tone="warn" icon={<CircleHelp className="size-3.5 shrink-0" aria-hidden />}>{t("cond.unknown")}</Badge>;
}
