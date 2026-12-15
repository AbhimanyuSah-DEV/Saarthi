import type { AnswerValue, Application, DocType, EligibilityResult, ProfileAnswers, Scheme, VaultDocument } from "@/lib/types";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateAll, isRecommendable } from "@/lib/eligibility/engine";
import { buildChecklist, checklistProgress } from "@/lib/eligibility/documents";
import { profileCompletion, ageOf } from "@/lib/profile-fields";
import { ROUTES } from "@/lib/routes";

/**
 * Dashboard + "next task" logic (PRD §4.8 / Reference B). PURE: callers pass state in, nothing is read from stores here,
 * so the assistant and the dashboard agree on the next step. The numbers come from the real eligibility engine and the
 * document checklist: no mock totals, no benefit sums.
 */
export type NextTaskKind = "correction" | "draft" | "documents" | "profile" | "explore";
export interface NextTask {
  kind: NextTaskKind;
  href: string;
  applicationId?: string;
  schemeId?: string;
  /** missing documents / unanswered profile questions, when relevant */
  count?: number;
}

export const DRAFT_STATUSES: Application["status"][] = ["draft", "ready_for_review", "consent_recorded"];

export interface DashboardInput {
  apps: Application[];
  answers: ProfileAnswers;
  vault: VaultDocument[];
  subjectId: string;
  now?: Date;
  schemes?: Scheme[];
}

export interface DashboardSummary {
  completion: ReturnType<typeof profileCompletion>;
  results: Record<string, EligibilityResult>;
  /** schemes that appear to match / need more info (recommendable only) */
  matching: { appears: Scheme[]; needsInfo: Scheme[] };
  potentialCount: number;
  docs: { required: number; ready: number; missing: DocType[]; hasScope: boolean; scopeSchemes: Scheme[] };
  recommended: Scheme[];
  apps: Application[];
  draft: Application | null;
  next: NextTask;
}

const byUpdated = (a: Application, b: Application) => b.updatedAt.localeCompare(a.updatedAt);

export function computeDashboard(input: DashboardInput): DashboardSummary {
  const now = input.now ?? new Date();
  const schemes = input.schemes ?? SCHEMES;
  const { answers, subjectId } = input;
  const completion = profileCompletion(answers);
  const results = evaluateAll(schemes, answers, now);

  const recommendable = schemes.filter((s) => isRecommendable(s, now));
  const appears = recommendable.filter((s) => results[s.id].overall === "APPEARS_TO_MATCH");
  const needsInfo = recommendable
    .filter((s) => results[s.id].overall === "NEEDS_INFO")
    .sort((a, b) => results[a.id].unknownMandatory.length - results[b.id].unknownMandatory.length);

  const apps = input.apps.filter((a) => a.subjectId === subjectId).sort(byUpdated);
  const vault = input.vault.filter((d) => d.ownerId === subjectId);

  // Document scope: schemes that appear to match; only fall back to "needs info" once the profile is mostly filled in,
  // so an empty profile never produces a long, meaningless document list.
  const scopeSchemes = appears.length ? appears : completion.pct >= 60 ? needsInfo : [];
  const checklist = buildChecklist(scopeSchemes, vault);
  const progress = checklistProgress(checklist);
  const missing = checklist.filter((i) => i.necessity === "required" && i.state !== "present").map((i) => i.docType);

  const appliedIds = new Set(apps.filter((a) => a.status !== "withdrawn").map((a) => a.schemeId));
  const recommended = [...appears, ...needsInfo].filter((s) => !appliedIds.has(s.id)).slice(0, 3);

  const potentialCount = appears.length + needsInfo.length;
  const correction = apps.find((a) => a.status === "correction_requested") ?? null;
  const draft = apps.find((a) => DRAFT_STATUSES.includes(a.status)) ?? null;

  let next: NextTask;
  if (correction) next = { kind: "correction", href: ROUTES.applicationCorrection(correction.id), applicationId: correction.id, schemeId: correction.schemeId };
  else if (draft) next = { kind: "draft", href: ROUTES.applicationEdit(draft.id), applicationId: draft.id, schemeId: draft.schemeId };
  else if (missing.length > 0) next = { kind: "documents", href: "/documents/upload", count: missing.length };
  else if (completion.pct < 100 && completion.missing.length > 0) next = { kind: "profile", href: ROUTES.profile, count: completion.missing.length };
  else next = { kind: "explore", href: ROUTES.mySchemes };

  return {
    completion, results, matching: { appears, needsInfo }, potentialCount,
    docs: { required: progress.required, ready: progress.ready, missing, hasScope: scopeSchemes.length > 0, scopeSchemes },
    recommended, apps, draft, next,
  };
}

/** First name for the greeting ("Namaste, Ramesh ji!"). Honorific is added by the UI string. */
export function firstName(full: string | undefined | null): string {
  const n = (full ?? "").trim().split(/\s+/)[0] ?? "";
  return n;
}

/** Banner photo choice: the male-farmer photo only when gender is male/unknown; otherwise the family photo on a peach gradient. */
export function bannerKind(answers: ProfileAnswers): "ramesh" | "family" {
  const g = answers.gender;
  const v: AnswerValue | undefined = g && g.status === "known" ? g.value : undefined;
  return v === undefined || v === null || v === "male" ? "ramesh" : "family";
}

/** Safe, non-identifying profile facts for the assistant. Never includes names, ids, category, disability or orphan status. */
export function safeProfileSummary(answers: ProfileAnswers, now = new Date()): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  const age = ageOf(answers, now);
  if (age !== null) out.ageBand = age < 18 ? "under18" : age < 40 ? "18to39" : age < 60 ? "40to59" : "60plus";
  const SAFE = ["state", "residence", "isStudent", "isFarmer", "employment", "maritalStatus", "hasBankAccount", "isBpl"] as const;
  for (const k of SAFE) {
    const a = answers[k];
    if (a && a.status === "known" && (typeof a.value === "string" || typeof a.value === "number" || typeof a.value === "boolean")) out[k] = a.value;
  }
  out.profileComplete = profileCompletion(answers).pct;
  return out;
}
