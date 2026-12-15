import type {
  AnswerValue, CondResult, Condition, ConditionEvidence, EligibilityResult,
  OverallResult, ProfileAnswers, RuleNode, Scheme,
} from "../types";
import { INCOME_RANGES, ageOf } from "../profile-fields";

/**
 * Deterministic eligibility engine (PDF §09). PURE: no I/O, no clock unless `now` passed.
 * AI explains results; it never decides them.
 *
 * Three-valued logic: MET / UNMET / UNKNOWN.
 *  - Missing, unknown or skipped answers => UNKNOWN. A blank is never treated as "No".
 *  - Numeric rules with only an income RANGE known are UNKNOWN when the range straddles the threshold.
 *  - Non-mandatory conditions are advisory: shown as evidence but ignored for the overall result.
 */

type Resolved =
  | { kind: "value"; value: AnswerValue }
  | { kind: "range"; min: number; max: number }
  | { kind: "unknown" };

export function resolveField(field: string, a: ProfileAnswers, now: Date): Resolved {
  if (field === "age") {
    const age = ageOf(a, now);
    return age === null ? { kind: "unknown" } : { kind: "value", value: age };
  }
  const direct = a[field];
  if (direct && direct.status === "known" && direct.value !== null && direct.value !== "") {
    return { kind: "value", value: direct.value };
  }
  if (field === "householdIncome" || field === "individualIncome") {
    const rk = a[`${field}Range`];
    if (rk && rk.status === "known" && typeof rk.value === "string" && INCOME_RANGES[rk.value]) {
      const r = INCOME_RANGES[rk.value];
      return { kind: "range", min: r.min, max: r.max };
    }
  }
  return { kind: "unknown" };
}

const asNumberList = (v: unknown): number[] => (Array.isArray(v) ? (v as unknown[]).map(Number) : []);

function evalNumericRange(op: Condition["op"], min: number, max: number, v: unknown): CondResult {
  switch (op) {
    case "gte": return min >= Number(v) ? "MET" : max < Number(v) ? "UNMET" : "UNKNOWN";
    case "gt": return min > Number(v) ? "MET" : max <= Number(v) ? "UNMET" : "UNKNOWN";
    case "lte": return max <= Number(v) ? "MET" : min > Number(v) ? "UNMET" : "UNKNOWN";
    case "lt": return max < Number(v) ? "MET" : min >= Number(v) ? "UNMET" : "UNKNOWN";
    case "between": {
      const [lo, hi] = asNumberList(v);
      if (min >= lo && max <= hi) return "MET";
      if (max < lo || min > hi) return "UNMET";
      return "UNKNOWN";
    }
    default: return "UNKNOWN";
  }
}

function evalExact(op: Condition["op"], observed: AnswerValue, v: unknown): CondResult {
  const arr = Array.isArray(observed) ? observed : null;
  switch (op) {
    case "eq": return arr ? (arr.includes(v as string) ? "MET" : "UNMET") : observed === v ? "MET" : "UNMET";
    case "neq": return arr ? (arr.includes(v as string) ? "UNMET" : "MET") : observed !== v ? "MET" : "UNMET";
    case "in": {
      const set = (Array.isArray(v) ? v : [v]) as unknown[];
      return arr ? (arr.some((x) => set.includes(x)) ? "MET" : "UNMET") : set.includes(observed) ? "MET" : "UNMET";
    }
    case "notIn": {
      const set = (Array.isArray(v) ? v : [v]) as unknown[];
      return arr ? (arr.some((x) => set.includes(x)) ? "UNMET" : "MET") : set.includes(observed) ? "UNMET" : "MET";
    }
    case "gte": return Number(observed) >= Number(v) ? "MET" : "UNMET";
    case "gt": return Number(observed) > Number(v) ? "MET" : "UNMET";
    case "lte": return Number(observed) <= Number(v) ? "MET" : "UNMET";
    case "lt": return Number(observed) < Number(v) ? "MET" : "UNMET";
    case "between": {
      const [lo, hi] = asNumberList(v);
      return Number(observed) >= lo && Number(observed) <= hi ? "MET" : "UNMET";
    }
    case "present": {
      const empty = observed === false || observed === "" || (arr !== null && arr.length === 0);
      return empty ? "UNMET" : "MET";
    }
  }
}

export function evaluateCondition(c: Condition, a: ProfileAnswers, now = new Date()): { result: CondResult; observed: ConditionEvidence["observed"] } {
  const r = resolveField(c.field, a, now);
  if (r.kind === "unknown") return { result: "UNKNOWN", observed: undefined };
  if (r.kind === "range") {
    return { result: evalNumericRange(c.op, r.min, r.max, c.value), observed: { min: r.min, max: r.max } };
  }
  return { result: evalExact(c.op, r.value, c.value), observed: r.value };
}

function combine(type: "AND" | "OR", results: CondResult[]): CondResult {
  if (results.length === 0) return "MET";
  if (type === "AND") {
    if (results.includes("UNMET")) return "UNMET";
    if (results.includes("UNKNOWN")) return "UNKNOWN";
    return "MET";
  }
  if (results.includes("MET")) return "MET";
  if (results.includes("UNKNOWN")) return "UNKNOWN";
  return "UNMET";
}

function walk(
  node: RuleNode, a: ProfileAnswers, now: Date, scheme: Scheme, out: ConditionEvidence[],
): CondResult | null {
  if (node.kind === "condition") {
    const { result, observed } = evaluateCondition(node, a, now);
    out.push({
      conditionId: node.id, field: node.field, result, observed,
      observedLabel: describeObserved(observed),
      ruleText: node.ruleText, mandatory: node.mandatory,
      sourceUrl: scheme.sourceUrl, sourceDate: scheme.sourceDate, checkedAt: scheme.checkedAt,
    });
    return node.mandatory ? result : null; // advisory => ignored for overall
  }
  const child = node.items.map((i) => walk(i, a, now, scheme, out)).filter((r): r is CondResult => r !== null);
  return child.length ? combine(node.type, child) : null;
}

function describeObserved(o: ConditionEvidence["observed"]): string {
  if (o === undefined || o === null) return "";
  if (typeof o === "object" && !Array.isArray(o)) {
    const hi = Number.isFinite(o.max) ? o.max.toLocaleString("en-IN") : "+";
    return `${o.min.toLocaleString("en-IN")} - ${hi}`;
  }
  if (Array.isArray(o)) return o.join(", ");
  if (typeof o === "boolean") return o ? "yes" : "no";
  return String(o);
}

export function evaluateScheme(scheme: Scheme, a: ProfileAnswers, now = new Date()): EligibilityResult {
  const evidence: ConditionEvidence[] = [];
  const root = walk(scheme.rules, a, now, scheme, evidence) ?? "MET";
  const overall: OverallResult = root === "UNMET" ? "DOES_NOT_MATCH" : root === "MET" ? "APPEARS_TO_MATCH" : "NEEDS_INFO";
  return {
    schemeId: scheme.id,
    overall,
    evidence,
    unmetMandatory: evidence.filter((e) => e.mandatory && e.result === "UNMET"),
    unknownMandatory: evidence.filter((e) => e.mandatory && e.result === "UNKNOWN"),
    evaluatedAt: now.toISOString(),
    provisional: evidence.some((e) => e.result === "UNKNOWN"),
  };
}

export function evaluateAll(schemes: Scheme[], a: ProfileAnswers, now = new Date()): Record<string, EligibilityResult> {
  return Object.fromEntries(schemes.map((s) => [s.id, evaluateScheme(s, a, now)]));
}

/** Schemes that should be recommended: published/unverified-flagged only, never expired/retired. */
export function isRecommendable(s: Scheme, now = new Date()): boolean {
  if (s.publication === "expired" || s.publication === "retired") return false;
  if (s.deadline !== "rolling" && new Date(s.deadline).getTime() < now.getTime()) return false;
  return true;
}

/** Counts by overall result; "potentially matching" = APPEARS_TO_MATCH + NEEDS_INFO(provisional). */
export function summarise(results: Record<string, EligibilityResult>) {
  const v = Object.values(results);
  return {
    appears: v.filter((r) => r.overall === "APPEARS_TO_MATCH").length,
    needsInfo: v.filter((r) => r.overall === "NEEDS_INFO").length,
    doesNot: v.filter((r) => r.overall === "DOES_NOT_MATCH").length,
  };
}
