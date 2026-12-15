import type { EligibilityResult, Scheme } from "./types";
import { isRecommendable } from "./eligibility/engine";

/**
 * Benefits calculator (PRD 4.4, P1). PURE.
 *
 * Rules (never relax):
 *  - Only schemes that currently APPEAR TO MATCH are considered.
 *  - Only compatible, comparable, CERTAIN recurring cash amounts are summed into the headline.
 *  - In-kind / insurance / service coverage, one-time grants and uncertain amounts are listed separately, never summed into it.
 *  - Mutually exclusive schemes (`exclusiveWith`): only ONE of each group counts. Default = highest amount; the user can switch.
 *  - The result is an ESTIMATE, not a guaranteed payout.
 */
export type PeriodMonths = 12 | 24 | 60;
export const PERIODS: PeriodMonths[] = [12, 24, 60];

export type BenefitBucket = "summable" | "oneTime" | "coverage" | "uncertain";

export interface BenefitLine {
  schemeId: string;
  bucket: BenefitBucket;
  amount: number | null;
  amountMax: number | null;
  frequency: Scheme["benefit"]["frequency"] | null;
  /** number of payments inside the period (summable only) */
  payments: number;
  /** amount x payments (summable) or amount (certain one-time); null otherwise */
  total: number | null;
  /** counted in the headline (false for excluded duplicates) */
  counted: boolean;
}
export interface ExclusiveGroup {
  key: string;
  members: string[];
  chosen: string;
  /** what we would pick without user input */
  defaultChosen: string;
}
export interface ExcludedLine { schemeId: string; keptSchemeId: string; groupKey: string }

export interface BenefitCalc {
  months: PeriodMonths;
  /** summed: compatible + comparable + certain recurring cash */
  summable: BenefitLine[];
  recurringTotal: number;
  /** certain one-time grants (own subtotal, never added to the recurring total) */
  oneTime: BenefitLine[];
  oneTimeTotal: number;
  coverage: BenefitLine[];
  uncertain: BenefitLine[];
  excluded: ExcludedLine[];
  groups: ExclusiveGroup[];
  /** schemes that need more information: not counted yet */
  notCounted: string[];
  consideredIds: string[];
}

const PER_YEAR: Record<"monthly" | "quarterly" | "yearly", number> = { monthly: 12, quarterly: 4, yearly: 1 };

export function paymentsIn(frequency: Scheme["benefit"]["frequency"] | undefined, months: number): number {
  if (frequency === "monthly") return months;
  if (frequency === "quarterly") return Math.floor(months / 3);
  if (frequency === "yearly") return Math.floor(months / 12);
  return 0;
}

export function annualAmount(b: Scheme["benefit"]): number | null {
  if (b.amount == null) return null;
  if (b.frequency === "monthly" || b.frequency === "quarterly" || b.frequency === "yearly") return b.amount * PER_YEAR[b.frequency];
  return null;
}

export function classifyBenefit(b: Scheme["benefit"]): BenefitBucket {
  if (b.type === "in-kind" || b.type === "insurance" || b.type === "service") return "coverage";
  if (!b.certain || b.amount == null) return "uncertain";
  if (b.type === "one-time" || b.frequency === "one-time") return "oneTime";
  if (b.type === "cash" && b.comparable && (b.frequency === "monthly" || b.frequency === "quarterly" || b.frequency === "yearly")) return "summable";
  return "coverage";
}

/** Connected components of the `exclusiveWith` relation restricted to the candidate set. */
export function exclusiveGroups(candidates: Scheme[]): string[][] {
  const ids = new Set(candidates.map((s) => s.id));
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let r = x;
    while (parent.get(r) !== r) r = parent.get(r) as string;
    parent.set(x, r);
    return r;
  };
  for (const id of ids) parent.set(id, id);
  for (const s of candidates) {
    for (const other of s.benefit.exclusiveWith ?? []) {
      if (ids.has(other)) parent.set(find(s.id), find(other));
    }
  }
  const comps = new Map<string, string[]>();
  for (const id of ids) {
    const r = find(id);
    comps.set(r, [...(comps.get(r) ?? []), id]);
  }
  return [...comps.values()].filter((m) => m.length > 1).map((m) => m.sort());
}

function pickDefault(members: Scheme[]): string {
  const score = (s: Scheme) => (classifyBenefit(s.benefit) === "summable" ? 1e12 : 0) + (annualAmount(s.benefit) ?? s.benefit.amount ?? 0);
  return [...members].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id))[0].id;
}

export function calculateBenefits(
  schemes: Scheme[],
  results: Record<string, EligibilityResult>,
  opts: { months?: PeriodMonths; choices?: Record<string, string>; now?: Date } = {},
): BenefitCalc {
  const months = opts.months ?? 12;
  const now = opts.now ?? new Date();
  const eligible = schemes.filter((s) => isRecommendable(s, now));
  const candidates = eligible.filter((s) => results[s.id]?.overall === "APPEARS_TO_MATCH");
  const notCounted = eligible.filter((s) => results[s.id]?.overall === "NEEDS_INFO").map((s) => s.id);
  const byId = new Map(candidates.map((s) => [s.id, s]));

  const groups: ExclusiveGroup[] = [];
  const excluded: ExcludedLine[] = [];
  const dropped = new Set<string>();
  for (const members of exclusiveGroups(candidates)) {
    const key = members.join("+");
    const defaultChosen = pickDefault(members.map((m) => byId.get(m) as Scheme));
    const wanted = opts.choices?.[key];
    const chosen = wanted && members.includes(wanted) ? wanted : defaultChosen;
    groups.push({ key, members, chosen, defaultChosen });
    for (const m of members) if (m !== chosen) { dropped.add(m); excluded.push({ schemeId: m, keptSchemeId: chosen, groupKey: key }); }
  }

  const calc: BenefitCalc = {
    months, summable: [], recurringTotal: 0, oneTime: [], oneTimeTotal: 0, coverage: [], uncertain: [],
    excluded, groups, notCounted, consideredIds: candidates.map((s) => s.id),
  };
  for (const s of candidates) {
    if (dropped.has(s.id)) continue;
    const b = s.benefit;
    const bucket = classifyBenefit(b);
    const payments = bucket === "summable" ? paymentsIn(b.frequency, months) : 0;
    const total = bucket === "summable" ? (b.amount as number) * payments : bucket === "oneTime" ? (b.amount as number) : null;
    const line: BenefitLine = {
      schemeId: s.id, bucket, amount: b.amount, amountMax: b.amountMax ?? null, frequency: b.frequency ?? null, payments, total, counted: true,
    };
    if (bucket === "summable") { calc.summable.push(line); calc.recurringTotal += total as number; }
    else if (bucket === "oneTime") { calc.oneTime.push(line); calc.oneTimeTotal += total as number; }
    else if (bucket === "coverage") calc.coverage.push(line);
    else calc.uncertain.push(line);
  }
  return calc;
}
