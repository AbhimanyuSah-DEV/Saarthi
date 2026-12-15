"use client";
import { getDemoUser, type DemoUser } from "@/data/demo-users";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { clearAllDemoData } from "@/store/persist";
import { nowIso } from "@/lib/utils";
import type { AnswerValue } from "@/lib/types";

/** Realistic, SYNTHETIC profile for "Savitri Deshmukh" (69, widow, rural Maharashtra). */
const SAVITRI_ANSWERS: Record<string, AnswerValue> = {
  dob: "1957-06-12", gender: "female", mobile: "9000000002", state: "Maharashtra", district: "Nashik", residence: "rural",
  maritalStatus: "widowed", employment: "retired", isStudent: false, isFarmer: false,
  householdIncome: 84000, individualIncome: 0, householdSize: 2, isBpl: true, hasBankAccount: true,
  hasLpg: true, ownsPuccaHouse: false, paysIncomeTax: false, isPensioner: false,
};
const PRIYA_ANSWERS: Record<string, AnswerValue> = {
  dob: "1992-03-21", gender: "female", mobile: "9000000003", state: "Maharashtra", district: "Pune", residence: "urban",
  maritalStatus: "married", employment: "salaried", isStudent: false, isFarmer: false, hasBankAccount: true,
};

/**
 * Prepares the local stores for a demo persona and returns it. Idempotent: existing answers are kept
 * (so a persona the visitor already edited is not overwritten); only missing fields are seeded.
 * Does NOT sign in; services/auth.ts calls this and then logs in.
 */
export function seedDemoPersona(id: string): DemoUser | null {
  const demo = getDemoUser(id);
  if (!demo) return null;
  const profiles = useProfile.getState();
  const self = profiles.ensureSelf(demo.user);
  const seed = demo.kind === "senior" ? SAVITRI_ANSWERS : demo.kind === "family" ? PRIYA_ANSWERS : null;
  if (seed) {
    const missing = Object.fromEntries(Object.entries(seed).filter(([k]) => !self.answers[k]));
    if (Object.keys(missing).length) profiles.setAnswers(demo.user.id, missing);
    if (!self.onboarding.completedAt) profiles.setOnboarding(demo.user.id, { completedAt: nowIso(), currentQuestionId: null, mode: "manual" });
    if (!self.consentToProcess) profiles.setConsent(demo.user.id, true);
  }
  profiles.setActive(demo.user.id);
  useSession.getState().setLocale(demo.locale);
  return demo;
}

/**
 * "Reset demo data": wipes every persisted Saarthi store (profiles, documents, applications,
 * notifications, analytics, accounts, auth throttles) and reloads the landing page.
 */
export function resetDemo(): void {
  clearAllDemoData();
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended: it discards all in-memory demo state
  if (typeof window !== "undefined") window.location.href = "/";
}
