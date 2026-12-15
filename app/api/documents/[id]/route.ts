import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { deletePrivateDocumentBytes, getSignedDocumentUrl } from "@/server/storage/private-files";
import { rowToVaultDocument } from "@/server/documents/repo";
import { expiryState, factsFromAnswers, findMismatches, buildExtraction } from "@/lib/doc-analysis";
import type { DocType, DocumentVersion, ExtractedField, ProfileAnswers } from "@/lib/types";

export async function GET(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Document not found.");

  const subjectId = String(row.owner_id);
  const auth = authorizeSubject(user, subjectId, "upload_docs");
  if (!auth.ok) return fail(403, "forbidden", "Access denied to this document.");

  const doc = rowToVaultDocument(row, auth.via === "grant");
  const cur = doc.versions.find((v) => v.id === doc.currentVersionId) as (DocumentVersion & { storagePath?: string }) | undefined;
  let signedUrl: { url: string; expiresInSec: number; provider: string } | null = null;
  if (auth.via === "owner" && cur?.storagePath) {
    signedUrl = await getSignedDocumentUrl(doc.id, cur.id, user.id, cur.storagePath);
  }

  writeAuditEvent(user.id, "document.view", doc.id);
  return ok({ doc, signedDownload: signedUrl });
}

const ReviewSchema = z.object({
  docType: z.string().optional(),
  expiresAt: z.string().nullable().optional(),
  fields: z.array(z.object({
    key: z.string(),
    label: z.string(),
    value: z.string(),
    confidence: z.number(),
    masked: z.boolean().optional(),
    needsConfirmation: z.boolean().optional(),
    confirmed: z.boolean().optional(),
  })).optional(),
  markReviewed: z.boolean().optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Document not found.");

  // Only the citizen owner (never an operator/grantee) can confirm/review extracted values!
  const subjectId = String(row.owner_id);
  const sub = db.prepare("SELECT owner_id, answers_json FROM subject_profiles WHERE id = ?").get(subjectId);
  if (!sub || String(sub.owner_id) !== user.id) {
    return fail(403, "forbidden", "Only the citizen owner may review or modify extracted document fields.");
  }

  const parsed = await parseBody(req, ReviewSchema);
  if (!parsed.ok) return parsed.response;

  const versions = JSON.parse(String(row.versions_json || "[]")) as DocumentVersion[];
  const curId = String(row.current_version_id);
  const curIdx = versions.findIndex((v) => v.id === curId);
  if (curIdx < 0) return fail(404, "not_found", "Document version missing.");

  const answers = JSON.parse(String(sub.answers_json || "{}")) as ProfileAnswers;
  const facts = factsFromAnswers(answers);
  let docType = String(row.doc_type) as DocType;
  let expiresAt = row.expires_at ? String(row.expires_at) : null;
  const cur = { ...versions[curIdx] };

  if (parsed.data.docType && parsed.data.docType !== docType) {
    docType = parsed.data.docType as DocType;
    const prevMap = new Map(cur.extraction.map((f) => [f.key, f]));
    cur.extraction = buildExtraction(docType, facts, cur.hash).map((f) =>
      prevMap.has(f.key) && !f.masked ? { ...prevMap.get(f.key)!, label: f.label } : f,
    );
    cur.issues = cur.issues.map((is) => (is.field === "type" ? { ...is, resolved: true } : is));
  }

  if (parsed.data.fields) {
    const edited: ExtractedField[] = parsed.data.fields.map((f) => ({
      ...f,
      confirmed: f.needsConfirmation ? true : f.confirmed,
      needsConfirmation: false,
    }));
    cur.extraction = edited;
    const stillMismatch = new Set(findMismatches(edited, facts).map((m) => m.code));
    cur.issues = cur.issues.map((is) =>
      (is.code === "name_mismatch" || is.code === "dob_mismatch" || is.code === "address_mismatch") && !stillMismatch.has(is.code)
        ? { ...is, resolved: true }
        : is,
    );
  }

  if (parsed.data.expiresAt !== undefined) {
    expiresAt = parsed.data.expiresAt;
  }

  if (parsed.data.markReviewed) {
    cur.reviewStatus = "reviewed";
  }

  versions[curIdx] = cur;
  const es = expiryState(expiresAt);
  const openBlocking = cur.issues.some((i) => !i.resolved && i.severity === "blocking");
  const nextStatus = es === "expired" ? "expired" : openBlocking ? "needs_attention" : cur.reviewStatus === "reviewed" ? "reviewed" : "uploaded";

  db.prepare("UPDATE documents SET doc_type = ?, status = ?, expires_at = ?, versions_json = ?, updated_at = ? WHERE id = ?")
    .run(docType, nextStatus, expiresAt, JSON.stringify(versions), new Date().toISOString(), id);

  writeAuditEvent(user.id, "document.reviewed", id, { docType, status: nextStatus });
  const updated = db.prepare("SELECT * FROM documents WHERE id = ?").get(id)!;
  return ok({ doc: rowToVaultDocument(updated) });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/documents/[id]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Document not found.");
  if (String(row.user_id) !== user.id) {
    return fail(403, "forbidden", "Only the owner can delete this document.");
  }

  const versions = JSON.parse(String(row.versions_json || "[]")) as (DocumentVersion & { storagePath?: string })[];
  for (const v of versions) {
    if (v.storagePath) await deletePrivateDocumentBytes(v.storagePath);
  }

  db.prepare("UPDATE documents SET deleted_at = ?, updated_at = ? WHERE id = ?")
    .run(new Date().toISOString(), new Date().toISOString(), id);

  writeAuditEvent(user.id, "document.delete", id, { type: String(row.doc_type) });
  return ok({ deleted: true });
}
