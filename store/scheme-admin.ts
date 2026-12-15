"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LocalText, Scheme, SchemePublication } from "@/lib/types";
import { SCHEMES } from "@/data/schemes.seed";
import { canTransition, validatePublish, type PublishError } from "@/lib/scheme-workflow";
import { nowIso, uid } from "@/lib/utils";
import { apiJson, canCallApi } from "@/services/api-client";
import { persistOptions, register } from "./persist";

/**
 * Scheme version management (admin). Edits happen in a DRAFT COPY; the seed catalogue is never mutated.
 * Publishing applies the draft, bumps the version and records who reviewed it and when.
 * NOTE: other areas still read `data/schemes.seed.ts`; this store is the admin source of truth for review state
 * and exposes `effectiveScheme()` for any area that wants the reviewed values.
 */
export interface SchemeDraft {
  sourceUrl: string;
  officialApplyUrl: string;
  checkedAt: string; // review date (YYYY-MM-DD)
  reviewer: string;
  verificationNote: string;
  title: LocalText;
  summary: LocalText;
}
export interface HistoryEntry {
  id: string;
  at: string;
  actor: string;
  action: "draft_saved" | "draft_discarded" | "published" | "expired" | "retired";
  version: number;
  note?: string;
}
export interface SchemeRecord {
  schemeId: string;
  publication: SchemePublication;
  verified: boolean;
  version: number;
  reviewer: string;
  checkedAt: string;
  sourceUrl: string;
  officialApplyUrl: string;
  verificationNote: string;
  title: LocalText;
  summary: LocalText;
  draft: SchemeDraft | null;
  history: HistoryEntry[];
}

const fromSeed = (s: Scheme): SchemeRecord => ({
  schemeId: s.id, publication: s.publication, verified: s.verified, version: s.version, reviewer: s.reviewer, checkedAt: s.checkedAt,
  sourceUrl: s.sourceUrl, officialApplyUrl: s.officialApplyUrl, verificationNote: s.verificationNote, title: s.title, summary: s.summary,
  draft: null, history: [],
});

export type SaveResult = { ok: true } | { ok: false; errors: PublishError[] };

interface SchemeAdminState {
  records: Record<string, SchemeRecord>;
  ensure: (schemeId: string) => SchemeRecord | null;
  saveDraft: (schemeId: string, draft: SchemeDraft, actor: string) => void;
  discardDraft: (schemeId: string, actor: string) => void;
  /** Apply the draft (or current values) as a NEW published version. Needs reviewer + checked date + https source. */
  publish: (schemeId: string, review: { reviewer: string; checkedAt: string }, actor: string) => SaveResult;
  setState: (schemeId: string, to: "expired" | "retired", actor: string, note?: string) => SaveResult;
  reset: () => void;
}

const history = (actor: string, action: HistoryEntry["action"], version: number, note?: string): HistoryEntry => ({ id: uid("sh"), at: nowIso(), actor, action, version, note });
const syncSchemeRecord = (schemeId: string, record: SchemeRecord | undefined) => {
  if (record && canCallApi()) {
    void apiJson("/api/admin/overview", {
      method: "POST",
      body: JSON.stringify({ action: "save_scheme_record", schemeId, record }),
    });
  }
};

export const useSchemeAdmin = register(
  create<SchemeAdminState>()(
    persist(
      (set, get) => ({
        records: {},
        ensure: (schemeId) => {
          const existing = get().records[schemeId];
          if (existing) return existing;
          const seed = SCHEMES.find((s) => s.id === schemeId);
          if (!seed) return null;
          const rec = fromSeed(seed);
          set((s) => ({ records: { ...s.records, [schemeId]: rec } }));
          return rec;
        },
        saveDraft: (schemeId, draft, actor) => {
          set((s) => {
            const rec = s.records[schemeId] ?? (SCHEMES.find((x) => x.id === schemeId) ? fromSeed(SCHEMES.find((x) => x.id === schemeId) as Scheme) : null);
            if (!rec) return s;
            return { records: { ...s.records, [schemeId]: { ...rec, draft, history: [...rec.history, history(actor, "draft_saved", rec.version + 1)] } } };
          });
          syncSchemeRecord(schemeId, get().records[schemeId]);
        },
        discardDraft: (schemeId, actor) => {
          set((s) => {
            const rec = s.records[schemeId];
            if (!rec?.draft) return s;
            return { records: { ...s.records, [schemeId]: { ...rec, draft: null, history: [...rec.history, history(actor, "draft_discarded", rec.version)] } } };
          });
          syncSchemeRecord(schemeId, get().records[schemeId]);
        },
        publish: (schemeId, review, actor) => {
          const rec = get().ensure(schemeId);
          if (!rec) return { ok: false, errors: ["transition"] };
          if (!canTransition(rec.publication, "published")) return { ok: false, errors: ["transition"] };
          const base = rec.draft ?? rec;
          const errors = validatePublish({ reviewer: review.reviewer, checkedAt: review.checkedAt, sourceUrl: base.sourceUrl });
          if (errors.length) return { ok: false, errors };
          const version = rec.version + 1;
          set((s) => ({
            records: {
              ...s.records,
              [schemeId]: {
                ...rec, publication: "published", verified: true, version, reviewer: review.reviewer.trim(), checkedAt: review.checkedAt,
                sourceUrl: base.sourceUrl, officialApplyUrl: base.officialApplyUrl, title: base.title, summary: base.summary,
                verificationNote: `Reviewed by ${review.reviewer.trim()} on ${review.checkedAt} (demo review workflow).`,
                draft: null, history: [...rec.history, history(actor, "published", version, review.reviewer.trim())],
              },
            },
          }));
          syncSchemeRecord(schemeId, get().records[schemeId]);
          return { ok: true };
        },
        setState: (schemeId, to, actor, note) => {
          const rec = get().ensure(schemeId);
          if (!rec || !canTransition(rec.publication, to)) return { ok: false, errors: ["transition"] };
          set((s) => ({ records: { ...s.records, [schemeId]: { ...rec, publication: to, history: [...rec.history, history(actor, to, rec.version, note)] } } }));
          syncSchemeRecord(schemeId, get().records[schemeId]);
          return { ok: true };
        },
        reset: () => set({ records: {} }),
      }),
      persistOptions<SchemeAdminState>("scheme-admin"),
    ),
  ),
);

/** Seed scheme merged with its admin review state (published values only: drafts never leak). */
export function effectiveScheme(seed: Scheme, rec: SchemeRecord | undefined): Scheme {
  if (!rec) return seed;
  return {
    ...seed, publication: rec.publication, verified: rec.verified, version: rec.version, reviewer: rec.reviewer, checkedAt: rec.checkedAt,
    sourceUrl: rec.sourceUrl, officialApplyUrl: rec.officialApplyUrl, verificationNote: rec.verificationNote, title: rec.title, summary: rec.summary,
  };
}
/** Record for a seed scheme even before the store has been touched. */
export const recordOrSeed = (seed: Scheme, rec: SchemeRecord | undefined): SchemeRecord => rec ?? fromSeed(seed);
