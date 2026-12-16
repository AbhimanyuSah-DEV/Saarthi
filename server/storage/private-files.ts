import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { getSupabaseAdmin } from "@/server/supabase";

const BUCKET = "saarthi-documents";

function getLocalStorageRoot(): string {
  if (process.env.LOCAL_STORAGE_PATH?.trim()) {
    return path.resolve(process.env.LOCAL_STORAGE_PATH.trim());
  }
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  return isServerless
    ? path.join(os.tmpdir(), "saarthi-local", "storage")
    : path.resolve(".saarthi-local/storage");
}

function getSigningSecret(): string {
  const env = getServerEnv();
  if (env.SAARTHI_SESSION_SECRET && env.SAARTHI_SESSION_SECRET.length >= 16) {
    return env.SAARTHI_SESSION_SECRET;
  }
  const g = globalThis as unknown as { __saarthiDevSecret?: string };
  if (!g.__saarthiDevSecret) {
    g.__saarthiDevSecret = crypto.createHash("sha256").update(`saarthi-dev-storage:${process.cwd()}`).digest("hex");
  }
  return g.__saarthiDevSecret;
}

/**
 * Sanitizes filenames & builds an ownership-scoped storage path: `<ownerId>/<docId>/v<version>-<safeName>`.
 * Prevents path traversal.
 */
export function buildSafeStoragePath(ownerId: string, docId: string, version: number, fileName: string): string {
  const cleanOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const cleanDoc = docId.replace(/[^a-zA-Z0-9_-]/g, "_");
  const base = path.basename(fileName).replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "document";
  return `${cleanOwner}/${cleanDoc}/v${version}-${base}`;
}

export async function storePrivateDocumentBytes(
  storagePath: string,
  bytes: Buffer,
  mime: string,
): Promise<{ provider: "supabase" | "local-fs"; path: string }> {
  const supa = isSupabaseConfigured() ? getSupabaseAdmin() : null;
  if (supa) {
    const { error } = await supa.storage.from(BUCKET).upload(storagePath, bytes, {
      contentType: mime,
      upsert: true,
    });
    if (!error) return { provider: "supabase", path: storagePath };
  }

  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, storagePath);
  if (!fullPath.startsWith(root)) {
    throw new Error("Invalid storage path");
  }
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, bytes);
  return { provider: "local-fs", path: storagePath };
}

export async function readPrivateDocumentBytes(storagePath: string): Promise<Buffer | null> {
  const supa = isSupabaseConfigured() ? getSupabaseAdmin() : null;
  if (supa) {
    const { data, error } = await supa.storage.from(BUCKET).download(storagePath);
    if (!error && data) {
      return Buffer.from(await data.arrayBuffer());
    }
  }
  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, storagePath);
  if (!fullPath.startsWith(root) || !fs.existsSync(fullPath)) {
    return null;
  }
  return fs.readFileSync(fullPath);
}

export async function deletePrivateDocumentBytes(storagePath: string): Promise<void> {
  const supa = isSupabaseConfigured() ? getSupabaseAdmin() : null;
  if (supa) {
    await supa.storage.from(BUCKET).remove([storagePath]);
  }
  const root = getLocalStorageRoot();
  const fullPath = path.resolve(root, storagePath);
  if (fullPath.startsWith(root) && fs.existsSync(fullPath)) {
    fs.unlinkSync(fullPath);
  }
}

export function createSignedDownloadToken(docId: string, versionId: string, actorId: string, ttlSeconds = 180): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${docId}|${versionId}|${actorId}|${exp}`;
  const sig = crypto.createHmac("sha256", getSigningSecret()).update(payload).digest("hex");
  return Buffer.from(`${payload}|${sig}`, "utf8").toString("base64url");
}

export function verifySignedDownloadToken(
  token: string,
  docId: string,
  versionId: string,
  actorId: string,
): boolean {
  try {
    const raw = Buffer.from(token, "base64url").toString("utf8");
    const [d, v, a, expStr, sig] = raw.split("|");
    if (d !== docId || v !== versionId || a !== actorId) return false;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || Math.floor(Date.now() / 1000) > exp) return false;
    const expected = crypto.createHmac("sha256", getSigningSecret()).update(`${d}|${v}|${a}|${expStr}`).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(sig, "hex"), Buffer.from(expected, "hex"));
  } catch {
    return false;
  }
}

export async function getSignedDocumentUrl(
  docId: string,
  versionId: string,
  actorId: string,
  storagePath: string,
): Promise<{ url: string; expiresInSec: number; provider: "supabase" | "local-fs" }> {
  const supa = isSupabaseConfigured() ? getSupabaseAdmin() : null;
  if (supa) {
    const { data, error } = await supa.storage.from(BUCKET).createSignedUrl(storagePath, 180);
    if (!error && data?.signedUrl) {
      return { url: data.signedUrl, expiresInSec: 180, provider: "supabase" };
    }
  }
  const token = createSignedDownloadToken(docId, versionId, actorId, 180);
  return {
    url: `/api/documents/${encodeURIComponent(docId)}/download?versionId=${encodeURIComponent(versionId)}&token=${encodeURIComponent(token)}`,
    expiresInSec: 180,
    provider: "local-fs",
  };
}
