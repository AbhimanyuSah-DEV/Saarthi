"use client";
import { useMemo } from "react";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateAll } from "@/lib/eligibility/engine";
import type { EligibilityResult, ProfileAnswers, SubjectProfile } from "@/lib/types";
import { useSession } from "@/store/session";
import { useActiveProfile } from "@/store/profile";
import { useHydrated } from "@/store/persist";
import type { SessionUser } from "@/lib/types";

const NON_ELIGIBILITY = new Set(["fullName", "mobile"]);
const EMPTY: ProfileAnswers = {};

export interface MatchContext {
  /** persisted stores rehydrated */
  hydrated: boolean;
  user: SessionUser | null;
  profile: SubjectProfile | null;
  answers: ProfileAnswers;
  /** personal match status may be shown: logged-in citizen with at least one eligibility answer */
  hasProfile: boolean;
  /** viewing a family member rather than self */
  isDependent: boolean;
  results: Record<string, EligibilityResult> | null;
}

/** Eligibility for every catalogue scheme for the ACTIVE subject (null for anonymous / empty profiles). */
export function useMatches(): MatchContext {
  const hydrated = useHydrated();
  const user = useSession((s) => s.user);
  const profile = useActiveProfile();
  const answers = profile?.answers ?? EMPTY;
  const hasProfile = hydrated && !!user && user.role === "citizen" && !!profile
    && Object.entries(answers).some(([k, a]) => !NON_ELIGIBILITY.has(k) && a.status === "known");
  const results = useMemo(() => (hasProfile ? evaluateAll(SCHEMES, answers) : null), [hasProfile, answers]);
  return { hydrated, user, profile, answers, hasProfile, isDependent: !!profile && !!user && profile.id !== user.id, results };
}
