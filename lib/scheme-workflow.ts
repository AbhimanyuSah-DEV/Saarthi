import type { SchemePublication } from "./types";

/**
 * Scheme record publication workflow (PRD 4.12). Pure so it can be unit-tested.
 * A record only becomes `published` with a named reviewer and a checked date that is not in the future,
 * and a secure (https) source link. Publication states never go backwards to "unverified".
 */
export type PublishError = "reviewer" | "date" | "date_future" | "source" | "transition";

const ALLOWED: Record<SchemePublication, SchemePublication[]> = {
  unverified: ["published", "retired"],
  published: ["published", "expired", "retired"], // published -> published = publish an updated version
  expired: ["published", "retired"],
  retired: [],
};
export const canTransition = (from: SchemePublication, to: SchemePublication): boolean => ALLOWED[from].includes(to);
export const nextStates = (from: SchemePublication): SchemePublication[] => ALLOWED[from];

export interface PublishInput { reviewer: string; checkedAt: string; sourceUrl: string }

export function validatePublish(input: PublishInput, today: Date = new Date()): PublishError[] {
  const errors: PublishError[] = [];
  if (input.reviewer.trim().length < 3) errors.push("reviewer");
  const d = new Date(input.checkedAt);
  if (!/^\d{4}-\d{2}-\d{2}/.test(input.checkedAt) || Number.isNaN(d.getTime())) errors.push("date");
  else if (d.getTime() > today.getTime() + 86_400_000) errors.push("date_future");
  if (!isHttpsUrl(input.sourceUrl)) errors.push("source");
  return errors;
}

export function isHttpsUrl(v: string): boolean {
  try { return new URL(v).protocol === "https:"; } catch { return false; }
}

/** Days since the record was last checked (for freshness badges). */
export function ageInDays(checkedAt: string, today: Date = new Date()): number {
  return Math.max(0, Math.floor((today.getTime() - new Date(checkedAt).getTime()) / 86_400_000));
}
export const STALE_AFTER_DAYS = 90;
