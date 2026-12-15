import { trackBarrier } from "@/store/analytics";
import type { EligibilityResult, Locale } from "@/lib/types";

const seen = new Set<string>();
/** Records a privacy-safe barrier event (taxonomy code = profile field key) once per scheme+criterion per session. */
export function trackUnknowns(result: EligibilityResult, language: Locale): void {
  for (const ev of result.unknownMandatory) {
    const key = `${result.schemeId}:${ev.conditionId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    trackBarrier({ stage: "matching", reason: "unknown_criterion", schemeId: result.schemeId, detail: `field:${ev.field}`, language });
  }
}
