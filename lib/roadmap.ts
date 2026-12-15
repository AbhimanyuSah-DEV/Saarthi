import type { Condition, DocType, EligibilityResult, LocalText, ProfileAnswers, RuleNode, Scheme, VaultDocument } from "./types";
import { buildChecklist } from "./eligibility/documents";
import { answerValue } from "./profile-fields";

/**
 * Eligibility roadmap (PRD 4.10, P1). PURE.
 * Turns UNKNOWN / UNMET criteria and missing documents into LEGITIMATE next steps, in dependency order.
 * It never suggests changing, hiding or falsifying information: a criterion that is not met stays "not met" until the
 * person's real situation changes (e.g. they reach the age limit).
 */
export type RoadmapStepKind = "answer" | "wait" | "unmet" | "document" | "apply";

export interface RoadmapStep {
  id: string;
  kind: RoadmapStepKind;
  dependsOn: string[];
  /** criterion the step relates to */
  conditionId?: string;
  /** profile field to answer (answer steps); `age` is asked via `dob` */
  field?: string;
  ruleText?: LocalText;
  mandatory?: boolean;
  /** true when the criterion sits in an OR group (any one option is enough) */
  inOrGroup?: boolean;
  docType?: DocType;
  docState?: "missing" | "expired" | "needs_attention";
  docNecessity?: "required" | "conditional";
  alternatives?: DocType[];
  /** wait steps: calendar date (YYYY-MM-DD) the person reaches the age, when the exact DOB is known */
  date?: string | null;
  /** wait steps: whole years still to go when only an age (no DOB) is known */
  yearsAway?: number | null;
  /** unmet steps: waiting cannot change this (e.g. above the age limit) */
  permanent?: boolean;
}
export interface Roadmap {
  schemeId: string;
  steps: RoadmapStep[];
  /** no permanent blockers: the person can reach "ready to apply" by completing the steps */
  achievable: boolean;
  /** nothing left to do: the apply step is the only one */
  readyToApply: boolean;
  blockers: number;
}

/** Date a person born on `dob` (YYYY-MM-DD) reaches `age` years. Feb 29 birthdays roll to 1 March in non-leap years. */
export function dateReachingAge(dob: string, age: number): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob);
  if (!m) return null;
  const y = Number(m[1]) + age;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1) return new Date(Date.UTC(y, mo, 1)).toISOString().slice(0, 10);
  return dt.toISOString().slice(0, 10);
}

/** Documents commonly requested first (identity/address), so they come before certificates that ask for them. */
const DOC_DEPS: Partial<Record<DocType, DocType[]>> = {
  income_certificate: ["aadhaar", "address_proof"],
  caste_certificate: ["aadhaar", "address_proof"],
  domicile: ["aadhaar", "address_proof"],
  disability_certificate: ["aadhaar"],
  land_record: ["aadhaar"],
  bpl_card: ["ration_card"],
  bank_passbook: ["aadhaar"],
};
const DOC_RANK: Partial<Record<DocType, number>> = {
  aadhaar: 1, age_proof: 1, birth_certificate: 1, death_certificate: 1, address_proof: 2, ration_card: 3, bpl_card: 4,
  income_certificate: 5, caste_certificate: 5, domicile: 5, disability_certificate: 5, land_record: 5, marksheet: 6, admission_proof: 6,
  bank_passbook: 7, photo: 8, other: 9,
};

interface Located { cond: Condition; inOr: boolean; siblings: string[] }
function locate(node: RuleNode, inOr: boolean, out: Map<string, Located>, siblings: string[] = []): void {
  if (node.kind === "condition") { out.set(node.id, { cond: node, inOr, siblings }); return; }
  const ids = node.items.filter((i): i is Condition => i.kind === "condition").map((i) => i.id);
  for (const item of node.items) locate(item, inOr || node.type === "OR", out, node.type === "OR" ? ids.filter((x) => item.kind !== "condition" || x !== item.id) : []);
}

/** For an UNMET age rule: how the person could reach it by waiting (null when waiting cannot help). */
function ageWait(c: Condition, a: ProfileAnswers, now: Date): { date: string | null; yearsAway: number | null } | null {
  const target = (() => {
    const v = c.value;
    if (c.op === "gte" && typeof v === "number") return v;
    if (c.op === "gt" && typeof v === "number") return v + 1;
    if (c.op === "between" && Array.isArray(v) && typeof v[0] === "number") return v[0];
    return null;
  })();
  if (target === null) return null;
  const dob = answerValue(a, "dob");
  const ageNow = (() => {
    if (typeof dob === "string") { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dob); if (!m) return null; const d = dateReachingAge(dob, 0); return d ? yearsBetween(d, now) : null; }
    const age = answerValue(a, "age");
    return typeof age === "number" ? age : null;
  })();
  if (ageNow === null || ageNow >= target) return null; // already at/above: waiting does not help
  if (typeof dob === "string") return { date: dateReachingAge(dob, target), yearsAway: null };
  return { date: null, yearsAway: target - ageNow };
}
function yearsBetween(isoDate: string, now: Date): number {
  const d = new Date(isoDate + "T00:00:00Z");
  let y = now.getUTCFullYear() - d.getUTCFullYear();
  const m = now.getUTCMonth() - d.getUTCMonth();
  if (m < 0 || (m === 0 && now.getUTCDate() < d.getUTCDate())) y--;
  return y;
}

export function buildRoadmap(scheme: Scheme, result: EligibilityResult, answers: ProfileAnswers, vault: VaultDocument[], now = new Date()): Roadmap {
  const located = new Map<string, Located>();
  locate(scheme.rules, false, located);
  const evById = new Map(result.evidence.map((e) => [e.conditionId, e]));
  const steps: RoadmapStep[] = [];

  for (const ev of result.evidence) {
    if (ev.result === "MET") continue;
    const loc = located.get(ev.conditionId);
    // inside an OR group where a sibling option is already met: nothing to do
    if (loc?.inOr && loc.siblings.some((s) => evById.get(s)?.result === "MET")) continue;
    if (!ev.mandatory && ev.result === "UNMET") continue; // advisory + not met: ignored by the engine
    if (ev.result === "UNKNOWN") {
      steps.push({
        id: `answer:${ev.conditionId}`, kind: "answer", dependsOn: [], conditionId: ev.conditionId,
        field: ev.field === "age" ? "dob" : ev.field, ruleText: ev.ruleText, mandatory: ev.mandatory, inOrGroup: loc?.inOr,
      });
      continue;
    }
    const wait = loc ? ageWait(loc.cond, answers, now) : null;
    if (wait) {
      steps.push({
        id: `wait:${ev.conditionId}`, kind: "wait", dependsOn: [], conditionId: ev.conditionId, field: ev.field, ruleText: ev.ruleText,
        mandatory: ev.mandatory, inOrGroup: loc?.inOr, date: wait.date, yearsAway: wait.yearsAway,
      });
    } else {
      steps.push({
        id: `unmet:${ev.conditionId}`, kind: "unmet", dependsOn: [], conditionId: ev.conditionId, field: ev.field, ruleText: ev.ruleText,
        mandatory: ev.mandatory, inOrGroup: loc?.inOr, permanent: true,
      });
    }
  }

  const items = buildChecklist([scheme], vault).filter((i) => i.necessity !== "optional" && i.state !== "present");
  const docIds = new Set(items.map((i) => i.docType));
  for (const i of items) {
    steps.push({
      id: `doc:${i.docType}`, kind: "document", docType: i.docType, docState: i.state as "missing" | "expired" | "needs_attention",
      docNecessity: i.necessity as "required" | "conditional", alternatives: i.alternatives,
      dependsOn: (DOC_DEPS[i.docType] ?? []).filter((d) => docIds.has(d)).map((d) => `doc:${d}`),
    });
  }

  const permanent = steps.filter((s) => s.kind === "unmet" && s.mandatory && !s.inOrGroup).length;
  const achievable = permanent === 0;
  const kindRank: Record<RoadmapStepKind, number> = { answer: 0, unmet: 1, document: 2, wait: 3, apply: 4 };
  const base = [...steps].sort((a, b) =>
    kindRank[a.kind] - kindRank[b.kind]
    || (a.kind === "document" ? (DOC_RANK[a.docType as DocType] ?? 9) - (DOC_RANK[b.docType as DocType] ?? 9) : 0)
    || (a.date ?? "").localeCompare(b.date ?? ""));
  if (achievable) {
    base.push({ id: "apply", kind: "apply", dependsOn: base.filter((s) => s.kind !== "unmet").map((s) => s.id) });
  }
  return { schemeId: scheme.id, steps: topoOrder(base), achievable, readyToApply: achievable && steps.length === 0, blockers: permanent };
}

/** Stable topological order: keeps the base order, but never emits a step before its dependencies. */
export function topoOrder(steps: RoadmapStep[]): RoadmapStep[] {
  const ids = new Set(steps.map((s) => s.id));
  const done = new Set<string>();
  const out: RoadmapStep[] = [];
  const pending = [...steps];
  while (pending.length) {
    const i = pending.findIndex((s) => s.dependsOn.every((d) => !ids.has(d) || done.has(d)));
    const [next] = pending.splice(i === -1 ? 0 : i, 1); // cycle guard: emit anyway
    out.push(next);
    done.add(next.id);
  }
  return out;
}
