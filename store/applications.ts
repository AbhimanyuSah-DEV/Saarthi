"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type {
  AnswerValue, Application, ApplicationStatus, ApplicationVersion, BenefitRecord, Consent, Notice, Provenance,
  StatusEvent, StatusSource, Submission,
} from "@/lib/types";
import { demoRef, hashObject, nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";

export type DraftSaveResult = { ok: true; app: Application } | { ok: false; reason: "conflict" | "locked" | "not_found"; currentRevision?: number };

interface ApplicationsState {
  apps: Application[];
  create: (a: { ownerId: string; subjectId: string; schemeId: string; schemeVersion: number; mode: "manual" | "ai"; initialForm: Record<string, AnswerValue>; provenance: ApplicationVersion["fieldProvenance"]; isDemo?: boolean }) => Application;
  /**
   * Optimistic-concurrency draft save (PDF §18). Any change to a version with a valid consent
   * INVALIDATES that consent and moves status back to `draft` (PDF §10).
   */
  saveDraft: (id: string, patch: Record<string, AnswerValue>, provenance: Record<string, Provenance | "ai-proposed" | "manual">, expectedRevision: number, docRefs?: Record<string, string>) => DraftSaveResult;
  setMode: (id: string, mode: "manual" | "ai") => void;
  setStatus: (id: string, status: ApplicationStatus) => void;
  markReady: (id: string, snapshotHash: string) => void;
  recordConsent: (id: string, c: { actorId: string; purpose: string }) => Consent | null;
  invalidateConsent: (id: string, reason: string) => void;
  addSubmission: (id: string, s: Omit<Submission, "id" | "createdAt" | "applicationId">) => Submission;
  updateSubmission: (id: string, submissionId: string, patch: Partial<Submission>) => void;
  /** locks the version (immutable after submit) */
  lockVersion: (id: string, versionId: string) => void;
  addStatusEvent: (id: string, e: { rawStatus: string; normalizedStatus: ApplicationStatus; source: StatusSource; reason?: string }) => void;
  addNotice: (id: string, n: Omit<Notice, "id" | "applicationId" | "receivedAt">) => Notice;
  addBenefitRecord: (id: string, r: Omit<BenefitRecord, "id">) => void;
  /** Creates a NEW application version linked to the previous (original stays immutable) for a correction. */
  createCorrectionVersion: (id: string, patch: Record<string, AnswerValue>) => ApplicationVersion | null;
  withdraw: (id: string) => void;
  remove: (id: string) => void;
  clearOwner: (ownerId: string) => void;
}

const SAFE_EDIT_STATUSES: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];
const upd = (apps: Application[], id: string, fn: (a: Application) => Application) => apps.map((a) => (a.id === id ? { ...fn(a), updatedAt: nowIso() } : a));
export const currentAppVersion = (a: Application): ApplicationVersion => a.versions.find((v) => v.id === a.currentVersionId) ?? a.versions[a.versions.length - 1];

export const useApplications = register(
  create<ApplicationsState>()(
    persist(
      (set, get) => ({
        apps: [],
        create: ({ ownerId, subjectId, schemeId, schemeVersion, mode, initialForm, provenance, isDemo = true }) => {
          const v: ApplicationVersion = { id: uid("av"), version: 1, form: initialForm, docRefs: {}, fieldProvenance: provenance, createdAt: nowIso(), reason: "initial", supersedes: null, locked: false, snapshotHash: null };
          const t = nowIso();
          const app: Application = {
            id: isDemo ? demoRef("APP") : uid("app"), ownerId, subjectId, schemeId, schemeVersion, mode, status: "draft",
            versions: [v], currentVersionId: v.id, draftRevision: 1, consents: [], submissions: [],
            statusEvents: [{ id: uid("se"), applicationId: "", rawStatus: "Draft created", normalizedStatus: "draft", source: "citizen", observedAt: t }],
            notices: [], benefitRecords: [], parentApplicationId: null, isDemo, createdAt: t, updatedAt: t,
          };
          app.statusEvents[0].applicationId = app.id;
          set((s) => ({ apps: [app, ...s.apps] }));
          return app;
        },
        saveDraft: (id, patch, provenance, expectedRevision, docRefs) => {
          const app = get().apps.find((a) => a.id === id);
          if (!app) return { ok: false, reason: "not_found" };
          if (app.draftRevision !== expectedRevision) return { ok: false, reason: "conflict", currentRevision: app.draftRevision };
          const cur = currentAppVersion(app);
          if (cur.locked || !SAFE_EDIT_STATUSES.includes(app.status)) return { ok: false, reason: "locked" };
          let next: Application | null = null;
          set((s) => ({
            apps: upd(s.apps, id, (a) => {
              const v = currentAppVersion(a);
              const form = { ...v.form, ...patch };
              const changed = hashObject(form) !== hashObject(v.form) || (docRefs && hashObject(docRefs) !== hashObject(v.docRefs));
              const consents = changed ? a.consents.map((c) => (c.valid ? { ...c, valid: false, invalidatedAt: nowIso(), invalidatedReason: "Application changed after consent" } : c)) : a.consents;
              const hadValid = a.consents.some((c) => c.valid) && changed;
              const status: ApplicationStatus = hadValid || (changed && (a.status === "ready_for_review" || a.status === "consent_recorded")) ? "draft" : a.status;
              const nv: ApplicationVersion = { ...v, form, docRefs: docRefs ?? v.docRefs, fieldProvenance: { ...v.fieldProvenance, ...provenance }, snapshotHash: changed ? null : v.snapshotHash };
              next = { ...a, status, consents, versions: a.versions.map((x) => (x.id === v.id ? nv : x)), draftRevision: a.draftRevision + 1 };
              return next;
            }),
          }));
          return { ok: true, app: next as unknown as Application };
        },
        setMode: (id, mode) => set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, mode })) })),
        setStatus: (id, status) => set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, status })) })),
        markReady: (id, snapshotHash) =>
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, status: "ready_for_review", versions: a.versions.map((v) => (v.id === a.currentVersionId ? { ...v, snapshotHash } : v)) })) })),
        recordConsent: (id, c) => {
          const app = get().apps.find((a) => a.id === id);
          if (!app) return null;
          const v = currentAppVersion(app);
          const hash = hashObject({ form: v.form, docRefs: v.docRefs, scheme: app.schemeId, ver: app.schemeVersion });
          const consent: Consent = { id: uid("cons"), applicationId: id, versionId: v.id, actorId: c.actorId, purpose: c.purpose, snapshotHash: hash, timestamp: nowIso(), valid: true, invalidatedAt: null };
          set((s) => ({
            apps: upd(s.apps, id, (a) => ({
              ...a, consents: [...a.consents.map((x) => (x.valid ? { ...x, valid: false, invalidatedAt: nowIso(), invalidatedReason: "Superseded by new consent" } : x)), consent],
              status: "consent_recorded",
              versions: a.versions.map((x) => (x.id === v.id ? { ...x, snapshotHash: hash } : x)),
            })),
          }));
          return consent;
        },
        invalidateConsent: (id, reason) =>
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, status: a.status === "consent_recorded" ? "draft" : a.status, consents: a.consents.map((c) => (c.valid ? { ...c, valid: false, invalidatedAt: nowIso(), invalidatedReason: reason } : c)) })) })),
        addSubmission: (id, sub) => {
          const full: Submission = { ...sub, id: uid("sub"), applicationId: id, createdAt: nowIso() };
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, submissions: [...a.submissions, full] })) }));
          return full;
        },
        updateSubmission: (id, submissionId, patch) =>
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, submissions: a.submissions.map((x) => (x.id === submissionId ? { ...x, ...patch } : x)) })) })),
        lockVersion: (id, versionId) =>
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, versions: a.versions.map((v) => (v.id === versionId ? { ...v, locked: true } : v)) })) })),
        addStatusEvent: (id, e) =>
          set((s) => ({
            apps: upd(s.apps, id, (a) => ({
              ...a, status: e.normalizedStatus,
              statusEvents: [...a.statusEvents, { id: uid("se"), applicationId: id, observedAt: nowIso(), ...e } as StatusEvent],
            })),
          })),
        addNotice: (id, n) => {
          const notice: Notice = { ...n, id: uid("nt"), applicationId: id, receivedAt: nowIso() };
          set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, notices: [...a.notices, notice] })) }));
          return notice;
        },
        addBenefitRecord: (id, r) => set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, benefitRecords: [...a.benefitRecords, { ...r, id: uid("ben") }] })) })),
        createCorrectionVersion: (id, patch) => {
          let created: ApplicationVersion | null = null;
          set((s) => ({
            apps: upd(s.apps, id, (a) => {
              const prev = currentAppVersion(a);
              created = { id: uid("av"), version: a.versions.length + 1, form: { ...prev.form, ...patch }, docRefs: prev.docRefs, fieldProvenance: { ...prev.fieldProvenance }, createdAt: nowIso(), reason: "correction", supersedes: prev.id, locked: false, snapshotHash: null };
              return { ...a, versions: [...a.versions, created], currentVersionId: created.id, draftRevision: a.draftRevision + 1, status: "correction_requested", consents: a.consents.map((c) => (c.valid ? { ...c, valid: false, invalidatedAt: nowIso(), invalidatedReason: "New correction version" } : c)) };
            }),
          }));
          return created;
        },
        withdraw: (id) => set((s) => ({ apps: upd(s.apps, id, (a) => ({ ...a, status: "withdrawn", statusEvents: [...a.statusEvents, { id: uid("se"), applicationId: id, rawStatus: "Withdrawn by citizen", normalizedStatus: "withdrawn", source: "citizen", observedAt: nowIso() }] })) })),
        remove: (id) => set((s) => ({ apps: s.apps.filter((a) => a.id !== id) })),
        clearOwner: (ownerId) => set((s) => ({ apps: s.apps.filter((a) => a.ownerId !== ownerId) })),
      }),
      persistOptions<ApplicationsState>("applications"),
    ),
  ),
);

/** Statuses meaning the application is in flight / awaiting an official outcome. */
export const IN_PROGRESS: ApplicationStatus[] = ["submitted", "verification", "department_review", "correction_requested", "disbursement_pending", "handoff_pending", "submission_pending"];
