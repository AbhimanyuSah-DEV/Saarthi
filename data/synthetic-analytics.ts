import type { BarrierReason, Locale } from "@/lib/types";
import type { AnalyticsEvent, FunnelStage } from "@/services/analytics";

/**
 * DETERMINISTIC SYNTHETIC analytics dataset (PRD 4.12, 16). Every event is flagged `source: "demo"`.
 * Nobody in this dataset exists: it is generated from a fixed seed so the demo is repeatable and consistent with
 * the demo journey (discovery -> matching -> draft -> review -> submitted -> resolved, with the barriers the
 * demo personas hit: missing income certificate, Aadhaar format errors, name mismatch on documents...).
 * It is NOT a measurement of real citizens and must never be mixed with observed events.
 */
export const DEMO_ANCHOR = "2026-12-15T00:00:00.000Z";
export const DEMO_SEED = 20261215;
export const DEMO_JOURNEYS = 170;
const DAY = 86_400_000;

/** mulberry32: tiny seeded PRNG (not for security: only for reproducible demo data). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Weighted<T> = [T, number][];
const pick = <T,>(rand: () => number, items: Weighted<T>): T => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) { r -= w; if (r <= 0) return v; }
  return items[items.length - 1][0];
};

const SCHEME_WEIGHTS: Weighted<string> = [
  ["ignoaps", 20], ["pm-kisan", 18], ["post-matric", 12], ["pmay-g", 10], ["pmjay", 9], ["shravan-bal", 8], ["pmuy", 6],
  ["mgnrega", 5], ["ignwps", 4], ["mjpjay", 3], ["nmmss", 2], ["igndps", 1], ["apy", 1], ["ssy", 1],
];
const LANGUAGES: Weighted<Locale> = [["en", 36], ["hi", 34], ["mr", 30]];
export const DEMO_REGIONS: Weighted<string> = [["Pune", 26], ["Konkan", 20], ["Nashik", 17], ["Chh. Sambhajinagar", 15], ["Nagpur", 13], ["Amravati", 9]];

/** Probability of reaching each next stage. Marathi journeys stall a little more at documents (an intentional demo signal). */
const PROGRESS: Record<Exclude<FunnelStage, "discovery">, number> = { matching: 0.86, draft: 0.72, review: 0.74, submitted: 0.86, resolved: 0.58 };
const STAGES: FunnelStage[] = ["discovery", "matching", "draft", "review", "submitted", "resolved"];

const DOC_TYPES: Weighted<string> = [["income_certificate", 30], ["aadhaar", 18], ["bank_passbook", 14], ["land_record", 12], ["caste_certificate", 8], ["age_proof", 8], ["address_proof", 6], ["disability_certificate", 4]];

interface Barrier { reason: BarrierReason; detail: string }
function barrierFor(stage: FunnelStage, rand: () => number, language: Locale): Barrier {
  switch (stage) {
    case "discovery":
      return pick(rand, [["onboarding_abandoned", 6], ["assistance_requested", 2]] as Weighted<BarrierReason>) === "assistance_requested"
        ? { reason: "assistance_requested", detail: "matching" } : { reason: "onboarding_abandoned", detail: "question_skipped" };
    case "matching":
      return rand() < 0.55
        ? { reason: "unknown_criterion", detail: pick(rand, [["householdIncome", 8], ["isBpl", 5], ["landStatus", 3], ["category", 2]] as Weighted<string>) }
        : { reason: "onboarding_abandoned", detail: "too_many_questions" };
    case "draft": {
      const docBias = language === "mr" ? 0.5 : 0.38;
      const r = rand();
      if (r < docBias) return { reason: "document_missing", detail: pick(rand, DOC_TYPES) };
      if (r < docBias + 0.3) return { reason: "validation_failure", detail: pick(rand, [["aadhaar_format", 6], ["mobile_format", 3], ["date_invalid", 3], ["income_mismatch", 2]] as Weighted<string>) };
      return { reason: "assistance_requested", detail: pick(rand, [["form_step", 5], ["doc_upload", 4]] as Weighted<string>) };
    }
    case "review":
      return rand() < 0.6
        ? { reason: "document_invalid", detail: pick(rand, [["income_certificate", 6], ["aadhaar", 5], ["bank_passbook", 4], ["address_proof", 2]] as Weighted<string>) }
        : { reason: "validation_failure", detail: "name_mismatch" };
    case "submitted":
      return { reason: "correction_reason", detail: pick(rand, [["name_mismatch", 6], ["missing_document", 5], ["unclear_photo", 3], ["income_mismatch", 2]] as Weighted<string>) };
    default:
      return { reason: "other", detail: "no_response_yet" };
  }
}

/** Builds the ~600 event synthetic dataset (stage events + barrier events). Pure and deterministic. */
export function generateSyntheticEvents(): AnalyticsEvent[] {
  const rand = seeded(DEMO_SEED);
  const anchor = new Date(DEMO_ANCHOR).getTime();
  const events: AnalyticsEvent[] = [];
  let seq = 0;
  const id = () => `demo-ev-${String(++seq).padStart(4, "0")}`;

  for (let j = 0; j < DEMO_JOURNEYS; j++) {
    const journey = `demo-j-${String(j + 1).padStart(3, "0")}`;
    const language = pick(rand, LANGUAGES);
    const region = pick(rand, DEMO_REGIONS);
    const schemeId = pick(rand, SCHEME_WEIGHTS);
    // later days are slightly busier: gentle upward trend over the 90 days
    const dayAgo = Math.floor(90 * (1 - Math.sqrt(rand())));
    let t = anchor - dayAgo * DAY - Math.floor(rand() * 18) * 3_600_000;
    let reached: FunnelStage = "discovery";

    for (let i = 0; i < STAGES.length; i++) {
      const stage = STAGES[i];
      if (t > anchor) break;
      events.push({ id: id(), journey, kind: "stage", stage, schemeId: i === 0 ? null : schemeId, language, region, occurredAt: new Date(t).toISOString(), source: "demo" });
      reached = stage;
      const next = STAGES[i + 1];
      if (!next) break;
      let p = PROGRESS[next as Exclude<FunnelStage, "discovery">];
      if (language === "mr" && next === "review") p -= 0.17;
      if (language === "mr" && next === "submitted") p -= 0.06;
      if (language === "hi" && next === "draft") p -= 0.04;
      // an occasional friction event that the citizen still gets through (e.g. asked for help)
      if (i >= 1 && i <= 3 && rand() < 0.14) {
        const b = barrierFor(stage === "matching" ? "draft" : stage, rand, language);
        events.push({ id: id(), journey, kind: "barrier", stage, schemeId, language, region, occurredAt: new Date(t + 600_000).toISOString(), source: "demo", reason: b.reason, detail: b.detail });
      }
      if (rand() > p) break; // drop-off here
      t += Math.floor((0.2 + rand() * 2.2) * DAY * (next === "resolved" ? 3 : 1));
    }
    // drop-off barrier (only for journeys that did not resolve)
    if (reached !== "resolved" && rand() < 0.82) {
      const b = barrierFor(reached, rand, language);
      const last = events[events.length - 1];
      events.push({
        id: id(), journey, kind: "barrier", stage: reached, schemeId: reached === "discovery" ? null : schemeId, language, region,
        occurredAt: new Date(Math.min(anchor, new Date(last.occurredAt).getTime() + 900_000)).toISOString(), source: "demo", reason: b.reason, detail: b.detail,
      });
    }
  }
  return events.sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
}
