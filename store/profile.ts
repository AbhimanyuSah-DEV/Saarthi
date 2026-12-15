"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { AnswerStatus, AnswerValue, ProfileAnswers, Provenance, Relationship, SessionUser, SubjectProfile } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";

interface ProfileState {
  subjects: Record<string, SubjectProfile>;
  /** which person the citizen is currently working on (family welfare, PDF §14). */
  activeSubjectId: string | null;
  ensureSelf: (user: SessionUser) => SubjectProfile;
  setAnswer: (subjectId: string, key: string, value: AnswerValue, status?: AnswerStatus, provenance?: Provenance) => void;
  setAnswers: (subjectId: string, batch: Record<string, AnswerValue>, provenance?: Provenance) => void;
  /** explicitly mark unknown / skipped (never interpreted as "No") */
  markUnanswered: (subjectId: string, key: string, status: "unknown" | "skipped") => void;
  clearAnswer: (subjectId: string, key: string) => void;
  setOnboarding: (subjectId: string, patch: Partial<SubjectProfile["onboarding"]>) => void;
  setConsent: (subjectId: string, given: boolean) => void;
  addDependent: (ownerId: string, relationship: Relationship, displayName: string) => SubjectProfile;
  removeSubject: (subjectId: string) => void;
  setActive: (subjectId: string) => void;
  /** user-requested deletion of a subject's answers (PDF §07) */
  deleteAnswers: (subjectId: string) => void;
  exportSubject: (subjectId: string) => string;
}

const blank = (id: string, ownerId: string, relationship: Relationship, displayName: string): SubjectProfile => ({
  id, ownerId, relationship, displayName, answers: {},
  onboarding: { currentQuestionId: null, completedAt: null, mode: "manual" },
  consentToProcess: false, consentAt: null, updatedAt: nowIso(),
});

export const useProfile = register(
  create<ProfileState>()(
    persist(
      (set, get) => ({
        subjects: {},
        activeSubjectId: null,
        ensureSelf: (user) => {
          const existing = get().subjects[user.id];
          if (existing) {
            if (!get().activeSubjectId) set({ activeSubjectId: user.id });
            return existing;
          }
          const p = blank(user.id, user.id, "self", user.name);
          p.answers.fullName = { value: user.name, status: "known", provenance: "self-reported", updatedAt: nowIso() };
          if (user.mobile) p.answers.mobile = { value: user.mobile, status: "known", provenance: "self-reported", updatedAt: nowIso() };
          set((s) => ({ subjects: { ...s.subjects, [user.id]: p }, activeSubjectId: s.activeSubjectId ?? user.id }));
          return p;
        },
        setAnswer: (subjectId, key, value, status = "known", provenance = "self-reported") =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            const answers: ProfileAnswers = { ...sub.answers, [key]: { value, status, provenance, updatedAt: nowIso() } };
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, answers, updatedAt: nowIso() } } };
          }),
        setAnswers: (subjectId, batch, provenance = "self-reported") =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            const answers = { ...sub.answers };
            for (const [k, v] of Object.entries(batch)) answers[k] = { value: v, status: "known", provenance, updatedAt: nowIso() };
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, answers, updatedAt: nowIso() } } };
          }),
        markUnanswered: (subjectId, key, status) =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            const answers = { ...sub.answers, [key]: { value: null, status, provenance: "self-reported" as const, updatedAt: nowIso() } };
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, answers, updatedAt: nowIso() } } };
          }),
        clearAnswer: (subjectId, key) =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            const answers = { ...sub.answers };
            delete answers[key];
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, answers, updatedAt: nowIso() } } };
          }),
        setOnboarding: (subjectId, patch) =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, onboarding: { ...sub.onboarding, ...patch }, updatedAt: nowIso() } } };
          }),
        setConsent: (subjectId, given) =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            return { subjects: { ...s.subjects, [subjectId]: { ...sub, consentToProcess: given, consentAt: given ? nowIso() : null } } };
          }),
        addDependent: (ownerId, relationship, displayName) => {
          const p = blank(uid("fam"), ownerId, relationship, displayName);
          p.answers.fullName = { value: displayName, status: "known", provenance: "self-reported", updatedAt: nowIso() };
          set((s) => ({ subjects: { ...s.subjects, [p.id]: p } }));
          return p;
        },
        removeSubject: (subjectId) =>
          set((s) => {
            const rest = { ...s.subjects };
            const owner = rest[subjectId]?.ownerId;
            delete rest[subjectId];
            return { subjects: rest, activeSubjectId: s.activeSubjectId === subjectId ? owner ?? null : s.activeSubjectId };
          }),
        setActive: (subjectId) => set({ activeSubjectId: subjectId }),
        deleteAnswers: (subjectId) =>
          set((s) => {
            const sub = s.subjects[subjectId];
            if (!sub) return s;
            return { subjects: { ...s.subjects, [subjectId]: { ...blank(sub.id, sub.ownerId, sub.relationship, sub.displayName) } } };
          }),
        exportSubject: (subjectId) => JSON.stringify(get().subjects[subjectId] ?? null, null, 2),
      }),
      persistOptions<ProfileState>("profile"),
    ),
  ),
);

/** Answers of the active subject (self by default). */
export function useActiveProfile(): SubjectProfile | null {
  return useProfile((s) => (s.activeSubjectId ? s.subjects[s.activeSubjectId] ?? null : null));
}
export const useActiveAnswers = (): ProfileAnswers => useActiveProfile()?.answers ?? EMPTY;
const EMPTY: ProfileAnswers = {};
