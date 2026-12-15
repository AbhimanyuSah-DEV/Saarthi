"use client";
import { getDemoUser, type DemoUser } from "@/data/demo-users";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { clearAllDemoData } from "@/store/persist";
import { nowIso } from "@/lib/utils";
import type { AnswerValue } from "@/lib/types";

/** Realistic, SYNTHETIC completed citizen profiles (7 citizens + 3 staff = 10 users). */
const RAMESH_ANSWERS: Record<string, AnswerValue> = {
  dob: "1964-04-18", gender: "male", mobile: "9000000001", state: "Maharashtra", district: "Wardha", residence: "rural",
  address: "Post Hinganghat, Wardha, Maharashtra 442301",
  maritalStatus: "married", employment: "self_employed", occupation: "farmer", isStudent: false, isFarmer: true,
  landStatus: "owner", landholdingHa: 1.4, householdIncome: 75000, individualIncome: 75000, householdSize: 4,
  isBpl: true, category: "obc", hasDisability: false, ownsPuccaHouse: false, hasLpg: false, paysIncomeTax: false,
  isPensioner: false, hasBankAccount: true,
};
const SAVITRI_ANSWERS: Record<string, AnswerValue> = {
  dob: "1957-06-12", gender: "female", mobile: "9000000002", state: "Maharashtra", district: "Nashik", residence: "rural",
  address: "Wadner Road, Sinnar, Nashik, Maharashtra 422103",
  maritalStatus: "widowed", employment: "retired", isStudent: false, isFarmer: false,
  householdIncome: 84000, individualIncome: 0, householdSize: 2, isBpl: true, category: "general", hasDisability: false,
  hasBankAccount: true, hasLpg: true, ownsPuccaHouse: false, paysIncomeTax: false, isPensioner: false, pregnantOrLactating: false,
};
const PRIYA_ANSWERS: Record<string, AnswerValue> = {
  dob: "1992-03-21", gender: "female", mobile: "9000000003", state: "Maharashtra", district: "Pune", residence: "urban",
  address: "Kothrud, Pune, Maharashtra 411038",
  maritalStatus: "married", employment: "employed", occupation: "office_staff", isStudent: false, isFarmer: false,
  householdIncome: 260000, individualIncome: 220000, householdSize: 3, isBpl: false, category: "general", hasDisability: false,
  hasBankAccount: true, hasLpg: true, paysIncomeTax: false, pregnantOrLactating: false,
};
const AARAV_ANSWERS: Record<string, AnswerValue> = {
  dob: "2006-08-14", gender: "male", mobile: "9000000004", state: "Maharashtra", district: "Pune", residence: "urban",
  address: "Shivajinagar Hostel, Pune, Maharashtra 411005",
  maritalStatus: "single", isStudent: true, educationLevel: "graduate", institution: "COEP Technological University, Pune",
  employment: "unemployed", isFarmer: false, householdIncome: 195000, individualIncome: 0, householdSize: 4,
  isBpl: false, category: "obc", hasDisability: false, hasBankAccount: true, hasLpg: true, paysIncomeTax: false,
};
const SUNITA_ANSWERS: Record<string, AnswerValue> = {
  dob: "1992-05-10", gender: "female", mobile: "9000000005", state: "Maharashtra", district: "Satara", residence: "rural",
  address: "At Post Wai, Satara, Maharashtra 412803",
  maritalStatus: "married", employment: "self_employed", occupation: "tailoring", isStudent: false, isFarmer: false,
  householdIncome: 110000, individualIncome: 65000, householdSize: 4, isBpl: true, category: "general", hasDisability: false,
  hasBankAccount: true, hasLpg: false, paysIncomeTax: false, ownsPuccaHouse: false, pregnantOrLactating: false,
};
const VIKRAM_ANSWERS: Record<string, AnswerValue> = {
  dob: "1988-09-04", gender: "male", mobile: "9000000006", state: "Maharashtra", district: "Solapur", residence: "rural",
  address: "Barshi Road, Solapur, Maharashtra 413401",
  maritalStatus: "married", employment: "self_employed", occupation: "artisan", isStudent: false, isFarmer: false,
  householdIncome: 135000, individualIncome: 135000, householdSize: 3, isBpl: false, category: "obc",
  hasDisability: true, disabilityPercent: 50, ownsPuccaHouse: false, hasLpg: true, paysIncomeTax: false, hasBankAccount: true,
};
const ANANYA_ANSWERS: Record<string, AnswerValue> = {
  dob: "2000-11-22", gender: "female", mobile: "9000000007", state: "Maharashtra", district: "Nagpur", residence: "urban",
  address: "Dharampeth, Nagpur, Maharashtra 440010",
  maritalStatus: "married", employment: "unemployed", isStudent: false, isFarmer: false,
  householdIncome: 150000, individualIncome: 0, householdSize: 3, isBpl: false, category: "sc",
  hasDisability: false, hasLpg: true, paysIncomeTax: false, hasBankAccount: true, pregnantOrLactating: true,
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
  const byKind: Partial<Record<DemoUser["kind"], Record<string, AnswerValue>>> = {
    farmer: RAMESH_ANSWERS,
    senior: SAVITRI_ANSWERS,
    family: PRIYA_ANSWERS,
    student: AARAV_ANSWERS,
    woman_delayed: SUNITA_ANSWERS,
    artisan_disability: VIKRAM_ANSWERS,
    maternal: ANANYA_ANSWERS,
  };
  const seed = byKind[demo.kind] ?? null;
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
  if (typeof window !== "undefined" && typeof fetch === "function" && window.location?.origin?.startsWith("http")) {
    void fetch("/api/demo/reset", { method: "POST", credentials: "same-origin" }).finally(() => {
      clearAllDemoData();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full reload is intended: it discards all in-memory demo state
      window.location.href = "/";
    });
    return;
  }
  clearAllDemoData();
}
