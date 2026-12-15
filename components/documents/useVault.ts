"use client";
import { useEffect, useMemo, useState } from "react";
import type { Scheme, SubjectProfile, VaultDocument, EligibilityResult, ProfileAnswers } from "@/lib/types";
import { SCHEMES } from "@/data/schemes.seed";
import { evaluateScheme, isRecommendable } from "@/lib/eligibility/engine";
import { buildChecklist, checklistProgress, type ChecklistItem } from "@/lib/eligibility/documents";
import { useDocuments } from "@/store/documents";
import { useDocActions, type DocAction } from "@/store/doc-actions";
import { useAnalytics } from "@/store/analytics";
import { useNotifications } from "@/store/notifications";
import { useActiveProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { useHydrated } from "@/store/persist";

const STORES = [useDocuments, useDocActions, useAnalytics, useNotifications];

/**
 * The document stores are not guaranteed to be registered when the app-wide rehydration runs (they load with this
 * route), so make sure every store this feature touches has been rehydrated before reading or writing it.
 */
export function useDocStoresReady(): boolean {
  const hydrated = useHydrated();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    void Promise.all(STORES.map((s) => (s.persist.hasHydrated() ? Promise.resolve() : Promise.resolve(s.persist.rehydrate()))))
      .catch(() => undefined)
      .finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; };
  }, [hydrated]);
  return hydrated && ready;
}

export interface VaultView {
  ready: boolean;
  userId: string | null;
  subject: SubjectProfile | null;
  answers: ProfileAnswers;
  /** documents of the ACTIVE subject only, and only when that subject belongs to the logged-in user */
  docs: VaultDocument[];
}
const NO_ANSWERS: ProfileAnswers = {};
const NO_DOCS: VaultDocument[] = [];

export function useVault(): VaultView {
  const ready = useDocStoresReady();
  const user = useSession((s) => s.user);
  const subject = useActiveProfile();
  const all = useDocuments((s) => s.docs);
  const docs = useMemo(
    () => (ready && user && subject && subject.ownerId === user.id ? all.filter((d) => d.ownerId === subject.id) : NO_DOCS),
    [ready, user, subject, all],
  );
  return { ready, userId: user?.id ?? null, subject, answers: subject?.answers ?? NO_ANSWERS, docs };
}

export interface RelevantScheme { scheme: Scheme; result: EligibilityResult }
export interface ChecklistView {
  items: ChecklistItem[];
  schemes: RelevantScheme[];
  progress: ReturnType<typeof checklistProgress>;
}

/** Consolidated checklist over schemes that "appear to match" or "need more information" (never "does not match"). */
export function useDocChecklist(docs: VaultDocument[], answers: ProfileAnswers): ChecklistView {
  const schemes = useMemo<RelevantScheme[]>(() => {
    const now = new Date();
    return SCHEMES.filter((s) => isRecommendable(s, now))
      .map((scheme) => ({ scheme, result: evaluateScheme(scheme, answers, now) }))
      .filter((x) => x.result.overall !== "DOES_NOT_MATCH");
  }, [answers]);
  const items = useMemo(() => buildChecklist(schemes.map((x) => x.scheme), docs), [schemes, docs]);
  const progress = useMemo(() => checklistProgress(items), [items]);
  return { items, schemes, progress };
}

const NO_ACTIONS: DocAction[] = [];
export function useSubjectActions(subjectId: string | null, ready: boolean): DocAction[] {
  const all = useDocActions((s) => s.items);
  return useMemo(() => (ready && subjectId ? all.filter((a) => a.subjectId === subjectId) : NO_ACTIONS), [all, subjectId, ready]);
}
