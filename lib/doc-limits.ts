/**
 * Upload limits + pure file validation (PRD 4.5): PDF / JPG / PNG, 10 MB per file, configurable batch limit.
 * Validation checks MIME + extension + magic-byte signature + size. Pure (no DOM) so it is unit-tested.
 */
export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const DEFAULT_BATCH_LIMIT = 15;
export const ALLOWED_EXT = ["pdf", "jpg", "jpeg", "png"] as const;
export const ALLOWED_MIME = ["application/pdf", "image/jpeg", "image/png"] as const;
/** value for <input accept>. */
export const ACCEPT_ATTR = ".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png";
/** how many bytes of the head we read for the signature check */
export const HEAD_BYTES = 16;

/** Batch limit is configurable (NEXT_PUBLIC_DOC_BATCH_LIMIT); invalid values fall back to the default. */
export function getBatchLimit(): number {
  const raw = Number(process.env.NEXT_PUBLIC_DOC_BATCH_LIMIT);
  return Number.isFinite(raw) && raw >= 1 && raw <= 100 ? Math.floor(raw) : DEFAULT_BATCH_LIMIT;
}

export type FileKind = "pdf" | "jpg" | "png";
export type RejectReason =
  | "empty" | "too_large" | "bad_extension" | "double_extension" | "bad_mime"
  | "bad_signature" | "type_mismatch" | "active_content" | "batch_limit";

export type ValidationResult = { ok: true; kind: FileKind } | { ok: false; reason: RejectReason };

const DANGEROUS_EXT = new Set([
  "exe", "bat", "cmd", "com", "scr", "js", "jse", "vbs", "ps1", "msi", "jar", "html", "htm", "svg", "sh", "dll", "apk", "lnk", "php",
]);

export function extensionOf(name: string): string {
  const i = name.lastIndexOf(".");
  return i < 0 ? "" : name.slice(i + 1).toLowerCase();
}

/** Detect the real type from magic bytes (never trust name or MIME alone). */
export function detectKind(head: Uint8Array): FileKind | null {
  if (head.length >= 5 && head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46 && head[4] === 0x2d) return "pdf";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (head.length >= 8 && png.every((b, i) => head[i] === b)) return "png";
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpg";
  return null;
}

const kindOfExt = (ext: string): FileKind | null => (ext === "pdf" ? "pdf" : ext === "png" ? "png" : ext === "jpg" || ext === "jpeg" ? "jpg" : null);
const kindOfMime = (mime: string): FileKind | null => (mime === "application/pdf" ? "pdf" : mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : null);

/** PDFs that embed scripts / launch actions are treated as suspicious. */
export function pdfHasActiveContent(text: string): boolean {
  return /\/(JavaScript|JS|Launch|EmbeddedFile)\b/.test(text);
}

export interface ValidationInput {
  name: string;
  type: string;
  size: number;
  head: Uint8Array;
  /** latin-1 text of a PDF (only needed for PDFs) */
  pdfText?: string;
}

export function validateFileMeta(i: ValidationInput): ValidationResult {
  if (i.size <= 0) return { ok: false, reason: "empty" };
  if (i.size > MAX_FILE_BYTES) return { ok: false, reason: "too_large" };
  const ext = extensionOf(i.name);
  const extKind = kindOfExt(ext);
  if (!extKind) return { ok: false, reason: "bad_extension" };
  const parts = i.name.toLowerCase().split(".").slice(1, -1);
  if (parts.some((p) => DANGEROUS_EXT.has(p))) return { ok: false, reason: "double_extension" };
  const mime = i.type.toLowerCase();
  const mimeKind = mime ? kindOfMime(mime) : null;
  if (mime && !mimeKind) return { ok: false, reason: "bad_mime" };
  const real = detectKind(i.head);
  if (!real) return { ok: false, reason: "bad_signature" };
  if (real !== extKind || (mimeKind && mimeKind !== real)) return { ok: false, reason: "type_mismatch" };
  if (real === "pdf" && i.pdfText && pdfHasActiveContent(i.pdfText)) return { ok: false, reason: "active_content" };
  return { ok: true, kind: real };
}

/** Async wrapper for a browser File. Reads only what it needs. */
export async function validateFile(file: File): Promise<ValidationResult> {
  if (file.size <= 0 || file.size > MAX_FILE_BYTES) return validateFileMeta({ name: file.name, type: file.type, size: file.size, head: new Uint8Array() });
  const head = new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer());
  const ext = extensionOf(file.name);
  let pdfText: string | undefined;
  if (ext === "pdf" && detectKind(head) === "pdf") {
    pdfText = new TextDecoder("latin1").decode(await file.arrayBuffer());
  }
  return validateFileMeta({ name: file.name, type: file.type, size: file.size, head, pdfText });
}

/** Approximate PDF page count (counts `/Type /Page` objects). Heuristic only. */
export function estimatePdfPages(pdfText: string): number {
  const m = pdfText.match(/\/Type\s*\/Page(?![s\w])/g);
  return m ? m.length : 1;
}
