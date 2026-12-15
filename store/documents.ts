"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { DocStatus, DocumentVersion, ExtractedField, VaultDocument, DocType } from "@/lib/types";
import { nowIso, uid } from "@/lib/utils";
import { persistOptions, register } from "./persist";

/**
 * Document vault (PDF §08). Stores METADATA + extraction only; file bytes are never persisted
 * (the demo never keeps real files). Versions are kept; applications reference an exact version id.
 */
interface DocumentsState {
  docs: VaultDocument[];
  /** Adds a document with its first version. Returns the document. */
  addDocument: (d: { ownerId: string; type: DocType; version: Omit<DocumentVersion, "id" | "documentId" | "version" | "createdAt">; status: DocStatus; expiresAt: string | null; source: VaultDocument["source"] }) => VaultDocument;
  /** Replace = new version of the same document (history kept). */
  addVersion: (docId: string, v: Omit<DocumentVersion, "id" | "documentId" | "version" | "createdAt">, status?: DocStatus) => DocumentVersion | null;
  setStatus: (docId: string, status: DocStatus) => void;
  setType: (docId: string, type: DocType) => void;
  /** only ever a date the citizen or the document explicitly states (never inferred) */
  setExpiry: (docId: string, expiresAt: string | null) => void;
  updateExtraction: (docId: string, versionId: string, fields: ExtractedField[]) => void;
  resolveIssue: (docId: string, versionId: string, code: string) => void;
  markReviewed: (docId: string, versionId: string) => void;
  remove: (docId: string) => void;
  clearOwner: (ownerId: string) => void;
}

export const useDocuments = register(
  create<DocumentsState>()(
    persist(
      (set) => ({
        docs: [],
        addDocument: ({ ownerId, type, version, status, expiresAt, source }) => {
          const id = uid("doc");
          const v: DocumentVersion = { ...version, id: uid("dv"), documentId: id, version: 1, createdAt: nowIso() };
          const doc: VaultDocument = { id, ownerId, type, status, expiresAt, currentVersionId: v.id, versions: [v], source, createdAt: nowIso() };
          set((s) => ({ docs: [doc, ...s.docs] }));
          return doc;
        },
        addVersion: (docId, version, status) => {
          let created: DocumentVersion | null = null;
          set((s) => ({
            docs: s.docs.map((d) => {
              if (d.id !== docId) return d;
              created = { ...version, id: uid("dv"), documentId: docId, version: d.versions.length + 1, createdAt: nowIso() };
              return { ...d, versions: [...d.versions, created], currentVersionId: created.id, status: status ?? d.status };
            }),
          }));
          return created;
        },
        setStatus: (docId, status) => set((s) => ({ docs: s.docs.map((d) => (d.id === docId ? { ...d, status } : d)) })),
        setExpiry: (docId, expiresAt) => set((s) => ({ docs: s.docs.map((d) => (d.id === docId ? { ...d, expiresAt } : d)) })),
        setType: (docId, type) => set((s) => ({ docs: s.docs.map((d) => (d.id === docId ? { ...d, type } : d)) })),
        updateExtraction: (docId, versionId, fields) =>
          set((s) => ({ docs: s.docs.map((d) => (d.id !== docId ? d : { ...d, versions: d.versions.map((v) => (v.id === versionId ? { ...v, extraction: fields } : v)) })) })),
        resolveIssue: (docId, versionId, code) =>
          set((s) => ({
            docs: s.docs.map((d) => (d.id !== docId ? d : { ...d, versions: d.versions.map((v) => (v.id !== versionId ? v : { ...v, issues: v.issues.map((i) => (i.code === code ? { ...i, resolved: true } : i)) })) })),
          })),
        markReviewed: (docId, versionId) =>
          set((s) => ({
            docs: s.docs.map((d) => {
              if (d.id !== docId) return d;
              const versions = d.versions.map((v) => (v.id === versionId ? { ...v, reviewStatus: "reviewed" as const } : v));
              const cur = versions.find((v) => v.id === d.currentVersionId);
              const open = cur?.issues.some((i) => !i.resolved && i.severity === "blocking");
              return { ...d, versions, status: d.status === "expired" ? "expired" : open ? "needs_attention" : "reviewed" };
            }),
          })),
        remove: (docId) => set((s) => ({ docs: s.docs.filter((d) => d.id !== docId) })),
        clearOwner: (ownerId) => set((s) => ({ docs: s.docs.filter((d) => d.ownerId !== ownerId) })),
      }),
      persistOptions<DocumentsState>("documents"),
    ),
  ),
);

export const currentVersion = (d: VaultDocument): DocumentVersion => d.versions.find((v) => v.id === d.currentVersionId) ?? d.versions[d.versions.length - 1];
