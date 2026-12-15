"use client";
import { useEffect, useMemo } from "react";
import { useSession } from "@/store/session";
import { useProfile } from "@/store/profile";
import type { SessionUser, SubjectProfile } from "@/lib/types";

/** Subjects (self + family) that belong to the logged-in user. Never returns another account's people (shared phones). */
export function useOwnedSubjects(): SubjectProfile[] {
  const user = useSession((s) => s.user);
  const subjects = useProfile((s) => s.subjects);
  return useMemo(
    () => Object.values(subjects).filter((s) => user && s.ownerId === user.id).sort((a, b) => (a.relationship === "self" ? -1 : b.relationship === "self" ? 1 : a.displayName.localeCompare(b.displayName))),
    [subjects, user],
  );
}

export interface ActiveSubject { user: SessionUser | null; subject: SubjectProfile | null; isSelf: boolean; ready: boolean }

/**
 * The person the citizen is currently working on. Falls back to "self" when the persisted active id belongs to
 * somebody else, so a person's data can never show up in the wrong account or the wrong profile.
 */
export function useActiveSubject(): ActiveSubject {
  const user = useSession((s) => s.user);
  const ensureSelf = useProfile((s) => s.ensureSelf);
  const setActive = useProfile((s) => s.setActive);
  const subjects = useProfile((s) => s.subjects);
  const activeId = useProfile((s) => s.activeSubjectId);
  const active = activeId ? subjects[activeId] : undefined;
  const valid = !!user && !!active && active.ownerId === user.id;
  const self = user ? subjects[user.id] : undefined;

  useEffect(() => {
    if (!user) return;
    if (!self) ensureSelf(user);
    else if (!valid) setActive(user.id);
  }, [user, self, valid, ensureSelf, setActive]);

  const subject = valid ? active! : self ?? null;
  return { user, subject, isSelf: !!user && subject?.id === user.id, ready: !!subject };
}
