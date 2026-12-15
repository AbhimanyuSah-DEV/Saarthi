import { getDemoUser } from "@/data/demo-users";
import { STORAGE_PREFIX } from "@/store/persist";
import type { Application, BarrierEvent, SessionUser, SubjectProfile } from "@/lib/types";

/**
 * Success-measure calculations for the Impact page (PRD 1.3). Pure functions over local store data.
 * Everything is split into DEMO (records of the synthetic demo accounts / seeded events) and OBSERVED
 * (accounts created on this device). Nothing here describes real agency outcomes.
 */
export interface ImpactColumn {
  started: number;
  completed: number;
  errorsFlagged: number;
  correctionsRequested: number;
  correctionsResolved: number;
}
export interface ImpactSummary { demo: ImpactColumn; observed: ImpactColumn }

const empty = (): ImpactColumn => ({ started: 0, completed: 0, errorsFlagged: 0, correctionsRequested: 0, correctionsResolved: 0 });
export const isDemoOwner = (ownerId: string): boolean => !!getDemoUser(ownerId) || ownerId.startsWith("demo-");
const ERROR_REASONS: BarrierEvent["reason"][] = ["validation_failure", "document_invalid", "document_missing"];

export function computeImpact(apps: Application[], barriers: BarrierEvent[]): ImpactSummary {
  const out: ImpactSummary = { demo: empty(), observed: empty() };
  for (const a of apps) {
    const col = isDemoOwner(a.ownerId) ? out.demo : out.observed;
    col.started += 1;
    if (a.status !== "draft" && a.status !== "withdrawn") col.completed += 1;
    const revised = a.versions.some((v) => v.reason === "correction");
    const requested = revised || a.statusEvents.some((e) => e.normalizedStatus === "correction_requested") || a.notices.length > 0;
    if (requested) col.correctionsRequested += 1;
    if (requested && revised) col.correctionsResolved += 1;
  }
  for (const b of barriers) {
    if (!ERROR_REASONS.includes(b.reason)) continue;
    (b.source === "demo" ? out.demo : out.observed).errorsFlagged += 1;
  }
  return out;
}

/** Percentage rounded to a whole number, or null when the denominator is 0 ("no data", never 0%). */
export const pct = (num: number, den: number): number | null => (den > 0 ? Math.round((num / den) * 100) : null);

/** Minutes from signup to completed profile. Only for accounts created on this device (never demo personas). */
export function onboardingMinutes(user: SessionUser | null, profile: SubjectProfile | null | undefined): number | null {
  if (!user || user.isDemo || !profile?.onboarding.completedAt) return null;
  const ms = new Date(profile.onboarding.completedAt).getTime() - new Date(user.createdAt).getTime();
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 6000) / 10 : null;
}

/* ------------------------- ease-of-use ratings (this device only) ------------------------- */
const KEY = `${STORAGE_PREFIX}ease-ratings`;
const listeners = new Set<() => void>();
export interface EaseRating { rating: number; at: string }

function read(): EaseRating[] {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(KEY) : null;
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as EaseRating[]).filter((r) => r && typeof r.rating === "number") : [];
  } catch { return []; }
}
/** Stable snapshot string for useSyncExternalStore. */
export const getRatingsSnapshot = (): string => { try { return typeof window !== "undefined" ? window.localStorage.getItem(KEY) ?? "[]" : "[]"; } catch { return "[]"; } };
export function subscribeRatings(cb: () => void): () => void {
  listeners.add(cb);
  const on = (e: StorageEvent) => { if (e.key === KEY || e.key === null) cb(); };
  window.addEventListener("storage", on);
  return () => { listeners.delete(cb); window.removeEventListener("storage", on); };
}
export function addEaseRating(rating: number): void {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return;
  try { window.localStorage.setItem(KEY, JSON.stringify([...read(), { rating, at: new Date().toISOString() }].slice(-200))); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
export function summariseRatings(list: EaseRating[]): { n: number; avg: number | null } {
  if (!list.length) return { n: 0, avg: null };
  return { n: list.length, avg: Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10 };
}
