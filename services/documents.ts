import type { DocIssue, DocStatus, DocType, DocumentVersion, ExtractedField, LocalText, Locale, VaultDocument, DocRequirement } from "@/lib/types";
import { useDocuments, currentVersion } from "@/store/documents";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { useNotifications } from "@/store/notifications";
import { logAudit, trackBarrier } from "@/store/analytics";
import { apiJson, canCallApi } from "./api-client";
import { translate } from "@/lib/i18n";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { hashString, sleep, uid, formatDate, lt } from "@/lib/utils";
import { clearStuck, reportStuck } from "@/lib/ai/stuck";
import {
  MAX_FILE_BYTES, estimatePdfPages, extensionOf, getBatchLimit, validateFile, type RejectReason,
} from "@/lib/doc-limits";
import {
  BLUR_VARIANCE_THRESHOLD, EXPECTED_PDF_PAGES, MIN_SHORT_SIDE_PX, buildExtraction, classifyDocument, expiryState,
  factsFromAnswers, findMismatches, laplacianVariance, normDate, parseExplicitExpiry, toGray, type Mismatch, type ProfileFacts,
} from "@/lib/doc-analysis";

/**
 * Simulated document processing pipeline (PRD 4.5):
 * quarantine -> validate -> classify -> extract -> quality checks -> compare with profile -> editable review -> vault.
 * Real checks where cheap: SHA-256 duplicate detection, blur (Laplacian variance), signature validation, page heuristics.
 * Extraction is a SYNTHETIC fixture built from the profile (no OCR). File bytes are NEVER persisted: object URLs live in a
 * module map for in-session preview only. Never "verified": results are "Read by Saarthi", not official verification.
 */

export type PipelineStage = "quarantine" | "validate" | "classify" | "extract" | "quality" | "compare" | "review" | "vault";
export const PIPELINE_STAGES: PipelineStage[] = ["quarantine", "validate", "classify", "extract", "quality", "compare", "review", "vault"];

export type FileRunState = "queued" | "running" | "done" | "failed" | "rejected";
export type FileErrorCode = RejectReason | "connection_drop" | "processing" | "forbidden";

export interface UploadItem {
  id: string;
  /** pages of ONE document (camera capture groups several images); a normal upload has one file */
  files: File[];
  source: VaultDocument["source"];
}
export interface FileResult {
  docId: string; versionId: string; docType: DocType; status: DocStatus; issues: DocIssue[]; replaced: boolean;
}
export interface FileProgress {
  itemId: string;
  name: string;
  pages: number;
  size: number;
  state: FileRunState;
  stage: PipelineStage;
  percent: number;
  error?: { code: FileErrorCode; retryable: boolean; simulated?: boolean };
  result?: FileResult;
}
export interface PipelineOptions {
  /** logged-in user id (owner) */
  ownerId: string;
  /** whose vault this is (self or a dependent) */
  subjectId: string;
  onProgress?: (p: FileProgress) => void;
  /** demo: the first attempt of the LAST file in a batch fails once (default true; needs >= 2 files) */
  simulateDrop?: boolean;
  /** per-stage simulated latency in ms (default 140) */
  stageMs?: number;
  /** doc types still missing: used by the deterministic classification fallback */
  missingHint?: DocType[];
}

/* ------------------------------ sample metadata (demo files) ------------------------------ */
export interface SampleMeta {
  docType: DocType;
  fullName?: string;
  dob?: string;
  address?: string;
  /** explicit expiry printed on the synthetic document (ISO date) */
  validTill?: string;
}
const sampleMeta = new WeakMap<File, SampleMeta>();
export function registerSample(file: File, meta: SampleMeta): void { sampleMeta.set(file, meta); }

/* ------------------------------ in-session previews ------------------------------ */
export interface PreviewEntry { url: string; name: string; mime: string }
const previews = new Map<string, PreviewEntry[]>();
const hasUrl = typeof URL !== "undefined" && typeof URL.createObjectURL === "function";
function keepPreviews(versionId: string, files: File[]): void {
  if (!hasUrl) return;
  previews.set(versionId, files.map((f) => ({ url: URL.createObjectURL(f), name: f.name, mime: f.type })));
}
/** Object URLs for the in-session preview. Empty after a reload (bytes are never stored). */
export function getPreviews(versionId: string): PreviewEntry[] { return previews.get(versionId) ?? []; }
function dropPreviews(versionIds: string[]): void {
  for (const id of versionIds) {
    for (const p of previews.get(id) ?? []) if (hasUrl) URL.revokeObjectURL(p.url);
    previews.delete(id);
  }
}

/* ------------------------------ helpers ------------------------------ */
const msg = (key: string, vars?: Record<string, string | number>): LocalText => ({
  en: translate("en", key, vars), hi: translate("hi", key, vars), mr: translate("mr", key, vars),
});
const docLabel = (type: DocType, locale: Locale) => lt(DOC_CATALOG[type].label, locale);
const currentLocale = () => useSession.getState().locale;

export function makeItem(files: File[], source: VaultDocument["source"] = "upload"): UploadItem {
  return { id: uid("up"), files, source };
}
const itemName = (it: UploadItem) => (it.files.length > 1 ? `${it.files[0].name} (+${it.files.length - 1})` : it.files[0]?.name ?? "document");

async function sha256Hex(buf: ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== "undefined" && crypto.subtle) {
      const d = new Uint8Array(await crypto.subtle.digest("SHA-256", buf));
      return Array.from(d, (b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* fall through to the weaker fallback */ }
  const u = new Uint8Array(buf);
  const step = Math.max(1, Math.floor(u.length / 4096));
  let s = `${u.length}:`;
  for (let i = 0; i < u.length; i += step) s += u[i].toString(16);
  return `fb${hashString(s)}${hashString(s, 7)}`;
}
async function hashFiles(files: File[]): Promise<string> {
  const parts: string[] = [];
  for (const f of files) parts.push(f.size <= MAX_FILE_BYTES ? await sha256Hex(await f.arrayBuffer()) : `big${f.size}`);
  if (parts.length === 1) return parts[0];
  return sha256Hex(new TextEncoder().encode(parts.join("|")).buffer as ArrayBuffer);
}

interface ImageInfo { width: number; height: number; variance: number }
/** Blur check on a downscaled greyscale copy (Laplacian variance). Returns null when the image cannot be decoded. */
async function analyseImage(file: File): Promise<ImageInfo | null> {
  if (typeof document === "undefined") return null;
  try {
    let w: number, h: number;
    let source: CanvasImageSource;
    if (typeof createImageBitmap === "function") { const bmp = await createImageBitmap(file); source = bmp; w = bmp.width; h = bmp.height; }
    else {
      const url = URL.createObjectURL(file);
      const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("decode")); i.src = url; });
      URL.revokeObjectURL(url);
      source = img; w = img.naturalWidth; h = img.naturalHeight;
    }
    const scale = Math.min(1, 256 / Math.max(w, h));
    const cw = Math.max(3, Math.round(w * scale)), ch = Math.max(3, Math.round(h * scale));
    const canvas = document.createElement("canvas");
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    return { width: w, height: h, variance: laplacianVariance(toGray(data, cw, ch), cw, ch) };
  } catch { return null; }
}

function factsFor(subjectId: string): ProfileFacts {
  return factsFromAnswers(useProfile.getState().subjects[subjectId]?.answers ?? {});
}
/** Private-vault guard: the subject must belong to the logged-in user. */
function ownsSubject(ownerId: string, subjectId: string): boolean {
  const s = useProfile.getState().subjects[subjectId];
  return !!s && s.ownerId === ownerId;
}
export function vaultDocsFor(subjectId: string): VaultDocument[] {
  return useDocuments.getState().docs.filter((d) => d.ownerId === subjectId);
}
export function findDuplicate(subjectId: string, hash: string, excludeDocId?: string): VaultDocument | null {
  return vaultDocsFor(subjectId).find((d) => d.id !== excludeDocId && d.versions.some((v) => v.hash === hash)) ?? null;
}

function mismatchIssue(m: Mismatch): DocIssue {
  const vars = { doc: m.docValue, profile: m.profileValue };
  return {
    code: m.code, field: m.field, severity: m.code === "address_mismatch" ? "warning" : "blocking",
    message: msg(`documents.issue.${m.code}`, vars),
  };
}

/* ------------------------------ the pipeline for ONE item ------------------------------ */
interface RunCtx extends PipelineOptions {
  /** hashes already claimed in this batch (duplicate detection among files uploaded together) */
  claimed: Set<string>;
  dropId: string | null;
  replaceDocId?: string;
}
const failedOnce = new Set<string>();
const itemStore = new Map<string, UploadItem>();

class PipelineError extends Error {
  constructor(public code: FileErrorCode, public retryable: boolean, public simulated = false) { super(code); }
}

async function runItem(item: UploadItem, ctx: RunCtx): Promise<FileProgress> {
  const name = itemName(item);
  const size = item.files.reduce((n, f) => n + f.size, 0);
  const ms = ctx.stageMs ?? 140;
  const base = { itemId: item.id, name, pages: item.files.length, size };
  let stage: PipelineStage = "quarantine";
  const emit = (st: PipelineStage, state: FileRunState, extra: Partial<FileProgress> = {}) => {
    stage = st;
    const idx = PIPELINE_STAGES.indexOf(st);
    const p: FileProgress = { ...base, state, stage: st, percent: state === "done" ? 100 : Math.round((idx / PIPELINE_STAGES.length) * 100), ...extra };
    ctx.onProgress?.(p);
    return p;
  };
  const locale = currentLocale();
  try {
    if (!ownsSubject(ctx.ownerId, ctx.subjectId)) throw new PipelineError("forbidden", false);
    const replaceDoc = ctx.replaceDocId ? vaultDocsFor(ctx.subjectId).find((d) => d.id === ctx.replaceDocId) : undefined;
    if (ctx.replaceDocId && !replaceDoc) throw new PipelineError("forbidden", false);

    // 1. quarantine: files are held in memory only, a fingerprint is taken, nothing is opened or stored
    emit("quarantine", "running");
    await sleep(ms);
    const hash = await hashFiles(item.files);

    // 2. validate: MIME + extension + magic-byte signature + size
    emit("validate", "running");
    await sleep(ms);
    for (const f of item.files) {
      const v = await validateFile(f);
      if (!v.ok) throw new PipelineError(v.reason, false);
    }

    // 3. classify: filename keywords, then a deterministic fallback
    emit("classify", "running");
    await sleep(ms);
    const first = item.files[0];
    const meta = sampleMeta.get(first);
    const cls = replaceDoc
      ? { type: replaceDoc.type, confidence: 1, method: "filename" as const }
      : meta ? { type: meta.docType, confidence: 0.95, method: "filename" as const }
      : classifyDocument(first.name, hash, ctx.missingHint ?? []);
    const type = cls.type;

    // 4. extract (the simulated connection drop happens here, once)
    emit("extract", "running");
    await sleep(ms);
    if (ctx.dropId === item.id && !failedOnce.has(item.id)) {
      failedOnce.add(item.id);
      throw new PipelineError("connection_drop", true, true);
    }
    const facts = factsFor(ctx.subjectId);
    const explicitExpiry = meta?.validTill ?? parseExplicitExpiry(first.name) ?? undefined;
    const overrides: Record<string, string> = {};
    if (meta?.fullName) overrides.fullName = meta.fullName;
    if (meta?.dob) overrides.dob = meta.dob;
    if (meta?.address) overrides.address = meta.address;
    if (explicitExpiry) overrides.validTill = explicitExpiry;
    const extraction: ExtractedField[] = buildExtraction(type, facts, hash, overrides);

    // 5. quality checks: duplicates, blur, resolution, size and page heuristics, explicit expiry
    emit("quality", "running");
    await sleep(ms);
    const issues: DocIssue[] = [];
    const dup = findDuplicate(ctx.subjectId, hash, undefined);
    if (dup || ctx.claimed.has(hash)) issues.push({ code: "duplicate", severity: "warning", message: msg("documents.issue.duplicate") });
    ctx.claimed.add(hash);
    const isPdf = extensionOf(first.name) === "pdf";
    let pageCount = item.files.length;
    if (isPdf) {
      const text = new TextDecoder("latin1").decode(await first.arrayBuffer());
      pageCount = estimatePdfPages(text);
    } else {
      let blurry = false, small = false;
      for (const f of item.files) {
        const info = await analyseImage(f);
        if (!info) continue;
        if (info.variance < BLUR_VARIANCE_THRESHOLD) blurry = true;
        if (Math.min(info.width, info.height) < MIN_SHORT_SIDE_PX) small = true;
      }
      if (blurry) issues.push({ code: "blur", severity: "warning", message: msg("documents.issue.blur") });
      if (small) issues.push({ code: "low_confidence", severity: "warning", message: msg("documents.issue.lowRes") });
    }
    if (size < 2048) issues.push({ code: "low_confidence", severity: "warning", message: msg("documents.issue.tiny") });
    const expected = EXPECTED_PDF_PAGES[type];
    if (expected && pageCount < expected) issues.push({ code: "missing_page", severity: "warning", message: msg("documents.issue.missingPage", { n: expected, got: pageCount }) });
    if (cls.confidence < 0.5) issues.push({ code: "low_confidence", severity: "warning", field: "type", message: msg("documents.issue.unsureType") });
    const expiresAt = normDate(explicitExpiry ?? null);
    if (expiresAt && expiryState(expiresAt) === "expired") {
      issues.push({ code: "expired", severity: "warning", message: msg("documents.issue.expired", { date: formatDate(expiresAt, locale) }) });
    }

    // 6. compare with the active profile (name / DOB / address)
    emit("compare", "running");
    await sleep(ms);
    for (const m of findMismatches(extraction, facts)) issues.push(mismatchIssue(m));

    // 7. editable review: the document waits in the vault as "uploaded / needs attention" until the citizen reviews it
    emit("review", "running");
    await sleep(ms);

    // 8. vault: persist to server API when running in browser, mirror in Zustand vault store
    emit("vault", "running");
    const status: DocStatus = expiresAt && expiryState(expiresAt) === "expired" ? "expired" : issues.length ? "needs_attention" : "uploaded";
    const mime = first.type || (isPdf ? "application/pdf" : "image/*");

    let serverUpload: { docId: string; versionId: string; docType: DocType; status: DocStatus; issues: DocIssue[] } | null = null;
    if (canCallApi()) {
      try {
        const fd = new FormData();
        fd.append("subjectId", ctx.subjectId);
        fd.append("source", item.source);
        if (ctx.replaceDocId) fd.append("replaceDocId", ctx.replaceDocId);
        if (ctx.missingHint?.length) fd.append("missingHint", ctx.missingHint.join(","));
        for (const f of item.files) fd.append("files", f);
        const upRes = await fetch("/api/documents/upload", { method: "POST", body: fd, credentials: "same-origin" });
        const upJson = (await upRes.json()) as { ok: boolean; data?: { results?: { ok: boolean; docId?: string; versionId?: string; docType?: DocType; status?: DocStatus; issues?: DocIssue[] }[] } };
        const firstRes = upJson.ok ? upJson.data?.results?.[0] : undefined;
        if (firstRes?.ok && firstRes.docId && firstRes.versionId) {
          serverUpload = {
            docId: firstRes.docId,
            versionId: firstRes.versionId,
            docType: firstRes.docType ?? type,
            status: firstRes.status ?? status,
            issues: firstRes.issues ?? issues,
          };
          // Fetch full VaultDocument from server to populate exact extraction (including Gemini extraction!)
          const docRes = await apiJson<{ doc: VaultDocument }>(`/api/documents/${encodeURIComponent(firstRes.docId)}`);
          if (docRes.ok) {
            useDocuments.setState((s) => ({
              docs: [docRes.data.doc, ...s.docs.filter((d) => d.id !== docRes.data.doc.id)],
            }));
          }
        }
      } catch {
        // Offline or network drop: fall back to local store
      }
    }

    let docId: string, versionId: string;
    if (serverUpload) {
      docId = serverUpload.docId;
      versionId = serverUpload.versionId;
    } else {
      const versionInput: Omit<DocumentVersion, "id" | "documentId" | "version" | "createdAt"> = {
        fileName: itemName(item), mime, size, hash, extraction, issues, reviewStatus: "pending", ...(item.files.length > 1 ? { pages: item.files.length } : {}),
      };
      const store = useDocuments.getState();
      if (replaceDoc) {
        const v = store.addVersion(replaceDoc.id, versionInput, status);
        if (!v) throw new PipelineError("processing", true);
        store.setExpiry(replaceDoc.id, expiresAt);
        docId = replaceDoc.id; versionId = v.id;
      } else {
        const d = store.addDocument({ ownerId: ctx.subjectId, type, version: versionInput, status, expiresAt, source: item.source });
        docId = d.id; versionId = d.currentVersionId;
      }
    }
    keepPreviews(versionId, item.files);
    for (const is of (serverUpload?.issues ?? issues)) trackIssueBarrier(is.code);
    const doc = useDocuments.getState().docs.find((d) => d.id === docId);
    if (doc) syncDocumentNotifications(ctx.ownerId, [doc]);
    clearStuck("documents.upload");
    return emit("vault", "done", {
      result: {
        docId,
        versionId,
        docType: serverUpload?.docType ?? type,
        status: serverUpload?.status ?? status,
        issues: serverUpload?.issues ?? issues,
        replaced: !!replaceDoc,
      },
    });
  } catch (e) {
    const err = e instanceof PipelineError ? e : new PipelineError("processing", true);
    const rejected = !err.retryable;
    if (rejected && err.code !== "forbidden") {
      trackBarrier({ stage: "documents", reason: "document_invalid", detail: `reject_${err.code}`, language: locale });
    }
    reportStuck("documents.upload", "upload");
    return emit(stage, rejected ? "rejected" : "failed", { error: { code: err.code, retryable: err.retryable, simulated: err.simulated } });
  }
}

function trackIssueBarrier(code: DocIssue["code"]): void {
  if (code === "name_mismatch" || code === "dob_mismatch" || code === "address_mismatch" || code === "blur" || code === "expired" || code === "missing_page") {
    trackBarrier({ stage: "documents", reason: "document_invalid", detail: `issue_${code}`, language: currentLocale() });
  }
}

/* ------------------------------ public API ------------------------------ */
function normalise(input: (File | UploadItem)[]): UploadItem[] {
  return input.map((x) => (x instanceof File ? makeItem([x]) : x)).filter((i) => i.files.length > 0);
}

/**
 * Processes a batch (no forced one-by-one upload). Two files at a time; per-file progress through `onProgress`.
 * Resolves with the final state of every item (done / failed (retry) / rejected).
 */
export async function processBatch(input: (File | UploadItem)[], opts: PipelineOptions): Promise<FileProgress[]> {
  const items = normalise(input);
  const limit = getBatchLimit();
  const accepted = items.slice(0, limit);
  const out: FileProgress[] = new Array<FileProgress>(items.length);
  items.slice(limit).forEach((it, k) => {
    const p: FileProgress = { itemId: it.id, name: itemName(it), pages: it.files.length, size: 0, state: "rejected", stage: "validate", percent: 0, error: { code: "batch_limit", retryable: false } };
    out[limit + k] = p;
    opts.onProgress?.(p);
    trackBarrier({ stage: "documents", reason: "document_invalid", detail: "reject_batch_limit", language: currentLocale() });
  });
  for (const it of accepted) {
    itemStore.set(it.id, it);
    opts.onProgress?.({ itemId: it.id, name: itemName(it), pages: it.files.length, size: it.files.reduce((n, f) => n + f.size, 0), state: "queued", stage: "quarantine", percent: 0 });
  }
  const dropId = opts.simulateDrop !== false && accepted.length >= 2 ? accepted[accepted.length - 1].id : null;
  const ctx: RunCtx = { ...opts, claimed: new Set<string>(), dropId };
  let next = 0;
  const worker = async () => {
    while (next < accepted.length) {
      const i = next++;
      out[i] = await runItem(accepted[i], ctx);
    }
  };
  await Promise.all(Array.from({ length: Math.min(2, accepted.length) }, worker));
  return out;
}

/** Re-runs one failed item (the simulated drop only ever happens once). */
export async function retryFile(itemId: string, opts: PipelineOptions): Promise<FileProgress> {
  const item = itemStore.get(itemId);
  if (!item) return { itemId, name: "", pages: 0, size: 0, state: "failed", stage: "quarantine", percent: 0, error: { code: "processing", retryable: false } };
  return runItem(item, { ...opts, claimed: new Set<string>(), dropId: null });
}

/** Replace = a NEW VERSION of an existing vault document (history is kept). */
export async function replaceDocument(docId: string, files: File[], opts: PipelineOptions & { source?: VaultDocument["source"] }): Promise<FileProgress> {
  const item = makeItem(files, opts.source ?? "upload");
  itemStore.set(item.id, item);
  return runItem(item, { ...opts, claimed: new Set<string>(), dropId: null, replaceDocId: docId });
}

/** Forget a queued item (removes the in-memory File references). */
export function discardItem(itemId: string): void { itemStore.delete(itemId); }

/* ------------------------------ requirement -> document ------------------------------ */
const STATUS_RANK: Record<DocStatus, number> = { reviewed: 4, uploaded: 3, needs_attention: 2, expired: 1, missing: 0 };

/** The vault document (of THIS subject only) that satisfies a requirement, directly or via an alternative type. */
export function getDocumentForRequirement(
  req: Pick<DocRequirement, "docType" | "alternatives">, docs: VaultDocument[], subjectId: string,
): { doc: VaultDocument; version: DocumentVersion; viaAlternative: boolean } | null {
  const mine = docs.filter((d) => d.ownerId === subjectId);
  const pick = (types: DocType[]) => mine.filter((d) => types.includes(d.type)).sort((a, b) => STATUS_RANK[b.status] - STATUS_RANK[a.status] || b.createdAt.localeCompare(a.createdAt))[0];
  const direct = pick([req.docType]);
  const doc = direct ?? pick(req.alternatives);
  return doc ? { doc, version: currentVersion(doc), viaAlternative: !direct } : null;
}

/* ------------------------------ review ------------------------------ */
export function explainIssue(issue: DocIssue, doc: VaultDocument, locale: Locale): string {
  const v = currentVersion(doc);
  const mm = findMismatches(v.extraction, factsFor(doc.ownerId)).find((m) => m.code === issue.code);
  const vars: Record<string, string | number> = {
    doc: mm?.docValue ?? "", profile: mm?.profileValue ?? "", type: docLabel(doc.type, locale),
  };
  return translate(locale, `documents.explain.${issue.code}`, vars);
}

/** Change the document type; extraction is rebuilt for the new type, keeping values for fields both types share. */
export function changeDocType(docId: string, subjectId: string, type: DocType): void {
  const doc = vaultDocsFor(subjectId).find((d) => d.id === docId);
  if (!doc || doc.type === type) return;
  const v = currentVersion(doc);
  const prev = new Map(v.extraction.map((f) => [f.key, f]));
  const rebuilt = buildExtraction(type, factsFor(subjectId), v.hash).map((f) => (prev.has(f.key) && !f.masked ? { ...prev.get(f.key)!, label: f.label } : f));
  const st = useDocuments.getState();
  st.setType(docId, type);
  st.updateExtraction(docId, v.id, rebuilt);
  // the "unsure type" warning is answered by an explicit choice
  v.issues.filter((i) => i.field === "type").forEach((i) => st.resolveIssue(docId, v.id, i.code));
}

export interface SaveReviewInput {
  docId: string; subjectId: string; ownerId: string;
  fields: ExtractedField[];
  /** explicit validity date printed on the document, entered by the citizen (ISO) or null */
  expiresAt: string | null;
}
/** "Save to vault": stores the edited fields, re-checks name/DOB/address, marks the version reviewed (by the citizen). */
export function saveReview(input: SaveReviewInput): { ok: boolean } {
  const doc = vaultDocsFor(input.subjectId).find((d) => d.id === input.docId);
  if (!doc || !ownsSubject(input.ownerId, input.subjectId)) return { ok: false };
  const v = currentVersion(doc);
  const st = useDocuments.getState();
  const fields = input.fields.map((f) => ({ ...f, confirmed: f.needsConfirmation ? true : f.confirmed, needsConfirmation: false }));
  st.updateExtraction(doc.id, v.id, fields);
  // edits that now agree with the profile resolve the matching issue
  const still = new Set(findMismatches(fields, factsFor(input.subjectId)).map((m) => m.code));
  for (const is of v.issues) {
    if ((is.code === "name_mismatch" || is.code === "dob_mismatch" || is.code === "address_mismatch") && !still.has(is.code)) st.resolveIssue(doc.id, v.id, is.code);
  }
  st.setExpiry(doc.id, input.expiresAt);
  const es = expiryState(input.expiresAt);
  if (es === "expired") st.setStatus(doc.id, "expired");
  else if (doc.status === "expired") st.setStatus(doc.id, "uploaded");
  st.markReviewed(doc.id, v.id);
  const fresh = useDocuments.getState().docs.find((d) => d.id === doc.id);
  if (fresh) syncDocumentNotifications(input.ownerId, [fresh]);
  if (canCallApi()) {
    void apiJson(`/api/documents/${encodeURIComponent(doc.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ docType: doc.type, expiresAt: input.expiresAt, fields, markReviewed: true }),
    });
  }
  return { ok: true };
}

/** Pending-review queue for a subject, oldest first (sequential review after a batch). */
export function reviewQueue(subjectId: string): VaultDocument[] {
  return vaultDocsFor(subjectId)
    .filter((d) => currentVersion(d).reviewStatus === "pending")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/* ------------------------------ delete / view / download ------------------------------ */
export function deleteDocument(actorId: string, subjectId: string, docId: string): boolean {
  const doc = vaultDocsFor(subjectId).find((d) => d.id === docId);
  if (!doc) return false;
  dropPreviews(doc.versions.map((v) => v.id));
  useDocuments.getState().remove(docId);
  logAudit({ actorId, action: "document.delete", resourceId: docId, meta: { type: doc.type } });
  if (canCallApi()) {
    void apiJson(`/api/documents/${encodeURIComponent(docId)}`, { method: "DELETE" });
  }
  return true;
}
export function auditView(actorId: string, docId: string): void { logAudit({ actorId, action: "document.view", resourceId: docId }); }

function recordText(doc: VaultDocument, v: DocumentVersion, locale: Locale): string {
  const lines = [
    `Saarthi vault record (DEMO) - ${docLabel(doc.type, locale)}`,
    translate(locale, "demo.aiNotOfficial"),
    `File: ${v.fileName} (version ${v.version})`,
    ...v.extraction.map((f) => `${f.label}: ${f.value || "-"}`),
    translate(locale, "documents.download.noBytes"),
  ];
  return lines.join("\n");
}
/** Download the original (in-session only) or, after a reload, a masked text record (bytes are never stored). */
export function downloadVersion(actorId: string, doc: VaultDocument, v: DocumentVersion, locale: Locale): "original" | "record" {
  logAudit({ actorId, action: "document.download", resourceId: doc.id, meta: { version: v.version } });
  const files = getPreviews(v.id);
  const save = (url: string, name: string) => { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  if (files.length) { files.forEach((f) => save(f.url, f.name)); return "original"; }
  const url = URL.createObjectURL(new Blob([recordText(doc, v, locale)], { type: "text/plain;charset=utf-8" }));
  save(url, `saarthi-${doc.type}-v${v.version}.txt`);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "record";
}

/* ------------------------------ notifications + barriers ------------------------------ */
/** Mismatch / expiring / expired documents -> deduped in-app notifications (no PII, no identifiers). */
export function syncDocumentNotifications(userId: string, docs: VaultDocument[]): void {
  const push = useNotifications.getState().push;
  for (const d of docs) {
    const v = currentVersion(d);
    const type = (l: Locale) => docLabel(d.type, l);
    if (v.issues.some((i) => !i.resolved && (i.code === "name_mismatch" || i.code === "dob_mismatch" || i.code === "address_mismatch"))) {
      push({
        userId, eventKey: `doc-mismatch:${d.id}:${v.id}`, kind: "document", href: `/documents/${d.id}`,
        title: msg("documents.notify.mismatch.title"),
        body: { en: translate("en", "documents.notify.mismatch.body", { type: type("en") }), hi: translate("hi", "documents.notify.mismatch.body", { type: type("hi") }), mr: translate("mr", "documents.notify.mismatch.body", { type: type("mr") }) },
      });
    }
    const es = expiryState(d.expiresAt);
    if (es === "expiring" || es === "expired") {
      const k = es === "expired" ? "documents.notify.expired" : "documents.notify.expiring";
      push({
        userId, eventKey: `doc-${es}:${d.id}:${d.expiresAt}`, kind: "document", href: `/documents/${d.id}`,
        title: msg(`${k}.title`),
        body: { en: translate("en", `${k}.body`, { type: type("en") }), hi: translate("hi", `${k}.body`, { type: type("hi") }), mr: translate("mr", `${k}.body`, { type: type("mr") }) },
      });
    }
  }
}

const trackedMissing = new Set<string>();
/** Barrier event for a missing required document (once per subject+type per session; taxonomy code only). */
export function trackMissingOnce(subjectId: string, docType: DocType, schemeId?: string): void {
  const k = `${subjectId}:${docType}`;
  if (trackedMissing.has(k)) return;
  trackedMissing.add(k);
  trackBarrier({ stage: "documents", reason: "document_missing", detail: `missing_${docType}`, schemeId: schemeId ?? null, language: currentLocale() });
}

/* ------------------------------ DigiLocker (adapter, NOT connected) ------------------------------ */
export interface DigiLockerAdapter {
  readonly id: "digilocker";
  getStatus(): { available: false; connected: false; reason: LocalText };
  /** Would start the official consent flow. Saarthi never collects DigiLocker credentials or OTPs and never scrapes. */
  startAuthorisation(): Promise<{ ok: false; reason: LocalText }>;
  listIssuedDocuments(): Promise<never[]>;
}
export const digiLockerAdapter: DigiLockerAdapter = {
  id: "digilocker",
  getStatus: () => ({ available: false, connected: false, reason: msg("documents.digilocker.reason") }),
  startAuthorisation: async () => ({ ok: false, reason: msg("documents.digilocker.reason") }),
  listIssuedDocuments: async () => [],
};
