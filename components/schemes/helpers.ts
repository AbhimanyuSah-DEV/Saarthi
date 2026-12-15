import type { Condition, OverallResult, RuleNode, Scheme } from "@/lib/types";

/** Flattened view of a scheme's rule tree (for showing the published rules without personal results). */
export interface FlatCondition { cond: Condition; inOrGroup: boolean }
export function flattenConditions(node: RuleNode, inOr = false): FlatCondition[] {
  if (node.kind === "condition") return [{ cond: node, inOrGroup: inOr }];
  return node.items.flatMap((i) => flattenConditions(i, inOr || node.type === "OR"));
}

export const MATCH_KEY: Record<OverallResult, string> = {
  APPEARS_TO_MATCH: "match.appears",
  NEEDS_INFO: "match.needsInfo",
  DOES_NOT_MATCH: "match.doesNot",
};
export const MATCH_ORDER: Record<OverallResult, number> = { APPEARS_TO_MATCH: 0, NEEDS_INFO: 1, DOES_NOT_MATCH: 2 };

export const SCHEME_IMAGE_FALLBACK = "/images/sc-pension.jpg";
export const schemeImage = (s: Scheme) => s.image || SCHEME_IMAGE_FALLBACK;

/** Whole-day countdown to a deadline (null for rolling / invalid). */
export function daysUntil(deadline: string, now = new Date()): number | null {
  if (deadline === "rolling") return null;
  const d = new Date(deadline).getTime();
  return Number.isNaN(d) ? null : Math.ceil((d - now.getTime()) / 86_400_000);
}
