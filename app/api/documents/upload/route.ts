import crypto from "node:crypto";
import { ok, fail } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { buildSafeStoragePath, storePrivateDocumentBytes } from "@/server/storage/private-files";
import { analyzeDocumentWithGemini } from "@/server/ai/orchestrator";
import { validateFileMeta, HEAD_BYTES, estimatePdfPages } from "@/lib/doc-limits";
import { buildExtraction, classifyDocument, expiryState, factsFromAnswers, findMismatches, normDate, parseExplicitExpiry } from "@/lib/doc-analysis";
import { DOC_CATALOG } from "@/data/documents.catalog";
import { translate } from "@/lib/i18n";
import type { DocIssue, DocStatus, DocType, DocumentVersion, LocalText, ProfileAnswers } from "@/lib/types";

export const maxDuration = 60;

const msg = (key: string, vars?: Record<string, string | number>): LocalText => ({
  en: translate("en", key, vars),
  hi: translate("hi", key, vars),
  mr: translate("mr", key, vars),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return fail(400, "invalid_multipart", "Expected multipart/form-data upload.");
  }

  const subjectId = String(formData.get("subjectId") ?? user.id);
  const grantId = formData.get("grantId") ? String(formData.get("grantId")) : null;
  const replaceDocId = formData.get("replaceDocId") ? String(formData.get("replaceDocId")) : null;
  const sourceRaw = String(formData.get("source") ?? "upload");
  const source = sourceRaw === "camera" || sourceRaw === "demo" ? sourceRaw : "upload";
  const hintType = formData.get("docType") ? (String(formData.get("docType")) as DocType) : undefined;
  const missingHintRaw = formData.get("missingHint") ? String(formData.get("missingHint")) : "";
  const missingHint = missingHintRaw ? (missingHintRaw.split(",").filter(Boolean) as DocType[]) : [];

  const auth = authorizeSubject(user, subjectId, "upload_docs", grantId);
  if (!auth.ok) return fail(403, "forbidden", "Not authorized to upload documents for this profile.");

  const files = formData.getAll("files").filter((x): x is File => x instanceof File);
  if (files.length === 0) {
    return fail(400, "no_files", "At least one file is required.");
  }
  if (files.length > 15) {
    return fail(400, "batch_limit", "Too many files in one upload batch.");
  }

  const db = getLocalDb();
  const subRow = db.prepare("SELECT owner_id, answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  if (!subRow) return fail(404, "not_found", "Subject profile not found.");

  const ownerUserId = String(subRow.owner_id);
  const answers = JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers;
  const facts = factsFromAnswers(answers);

  // Load existing docs for duplicate detection & replacement check
  const existingDocs = db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(subjectId);
  const existingHashes = new Set<string>();
  let replaceTarget: Record<string, unknown> | undefined;
  for (const row of existingDocs) {
    if (replaceDocId && String(row.id) === replaceDocId) replaceTarget = row;
    const vers = JSON.parse(String(row.versions_json || "[]")) as DocumentVersion[];
    for (const v of vers) existingHashes.add(v.hash);
  }
  if (replaceDocId && !replaceTarget) {
    return fail(404, "not_found", "Target document to replace was not found.");
  }

  const results: {
    fileName: string;
    ok: boolean;
    reason?: string;
    docId?: string;
    versionId?: string;
    docType?: DocType;
    status?: DocStatus;
    aiProvider?: "gemini-live" | "demo-fallback";
    issues?: DocIssue[];
  }[] = [];

  for (const file of files) {
    const ab = await file.arrayBuffer();
    const bytes = Buffer.from(ab);
    const head = new Uint8Array(bytes.subarray(0, HEAD_BYTES));
    const isPdfExt = file.name.toLowerCase().endsWith(".pdf");
    const pdfText = isPdfExt ? bytes.toString("latin1") : undefined;

    const val = validateFileMeta({
      name: file.name,
      type: file.type,
      size: bytes.length,
      head,
      pdfText,
    });
    if (!val.ok) {
      results.push({ fileName: file.name, ok: false, reason: val.reason });
      continue;
    }

    const sha256 = crypto.createHash("sha256").update(bytes).digest("hex");
    const isDup = existingHashes.has(sha256);
    existingHashes.add(sha256);

    const now = new Date().toISOString();
    const docId = replaceTarget ? String(replaceTarget.id) : `doc_${crypto.randomBytes(8).toString("hex")}`;
    const existingVers = replaceTarget ? (JSON.parse(String(replaceTarget.versions_json || "[]")) as DocumentVersion[]) : [];
    const nextVerNum = existingVers.length + 1;
    const versionId = `dv_${crypto.randomBytes(8).toString("hex")}`;

    // Store raw bytes privately
    const safePath = buildSafeStoragePath(subjectId, docId, nextVerNum, file.name);
    await storePrivateDocumentBytes(safePath, bytes, file.type || (val.kind === "pdf" ? "application/pdf" : "image/jpeg"));

    // Run Gemini Document Intelligence if configured, else deterministic fallback
    const geminiAnalysis = await analyzeDocumentWithGemini({
      bytes,
      mime: file.type || (val.kind === "pdf" ? "application/pdf" : "image/jpeg"),
      fileName: file.name,
      hintType,
    });

    const fallbackCls = classifyDocument(file.name, sha256, missingHint);
    const docType: DocType = replaceTarget
      ? (String(replaceTarget.doc_type) as DocType)
      : hintType && DOC_CATALOG[hintType]
        ? hintType
        : geminiAnalysis?.docType ?? fallbackCls.type;

    const extraction = geminiAnalysis && geminiAnalysis.extraction.length > 0
      ? geminiAnalysis.extraction
      : buildExtraction(docType, facts, sha256);

    const issues: DocIssue[] = [];
    if (isDup && !replaceTarget) {
      issues.push({ code: "duplicate", severity: "warning", message: msg("documents.issue.duplicate") });
    }
    if (geminiAnalysis?.unreadable) {
      issues.push({ code: "blur", severity: "warning", message: msg("documents.issue.blur") });
    }
    if (val.kind === "pdf" && pdfText) {
      const pages = estimatePdfPages(pdfText);
      if (pages < 1) issues.push({ code: "missing_page", severity: "warning", message: msg("documents.issue.missingPage", { n: 1, got: pages }) });
    }
    if (bytes.length < 2048) {
      issues.push({ code: "low_confidence", severity: "warning", message: msg("documents.issue.tiny") });
    }

    const explicitExpiry = geminiAnalysis?.validTill ?? parseExplicitExpiry(file.name) ?? null;
    const expiresAt = normDate(explicitExpiry);
    if (expiresAt && expiryState(expiresAt) === "expired") {
      issues.push({ code: "expired", severity: "warning", message: msg("documents.issue.expired", { date: expiresAt }) });
    }

    for (const m of findMismatches(extraction, facts)) {
      issues.push({
        code: m.code,
        field: m.field,
        severity: m.code === "address_mismatch" ? "warning" : "blocking",
        message: msg(`documents.issue.${m.code}`, { doc: m.docValue, profile: m.profileValue }),
      });
    }

    const status: DocStatus =
      expiresAt && expiryState(expiresAt) === "expired"
        ? "expired"
        : issues.length > 0
          ? "needs_attention"
          : "uploaded";

    const versionObj: DocumentVersion & { storagePath?: string } = {
      id: versionId,
      documentId: docId,
      version: nextVerNum,
      fileName: file.name,
      mime: file.type || (val.kind === "pdf" ? "application/pdf" : "image/jpeg"),
      size: bytes.length,
      hash: sha256,
      extraction,
      issues,
      reviewStatus: "pending",
      createdAt: now,
      storagePath: safePath,
    };

    if (replaceTarget) {
      const updatedVers = [...existingVers, versionObj];
      db.prepare("UPDATE documents SET status = ?, expires_at = ?, current_version_id = ?, versions_json = ?, updated_at = ? WHERE id = ?")
        .run(status, expiresAt, versionId, JSON.stringify(updatedVers), now, docId);
    } else {
      db.prepare(
        `INSERT INTO documents (id, owner_id, user_id, doc_type, status, expires_at, current_version_id, source, versions_json, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(docId, subjectId, ownerUserId, docType, status, expiresAt, versionId, source, JSON.stringify([versionObj]), now, now);
    }

    writeAuditEvent(user.id, "document.upload", docId, {
      docType,
      version: nextVerNum,
      aiProvider: geminiAnalysis ? "gemini-live" : "demo-fallback",
      viaGrant: auth.via === "grant",
    });

    results.push({
      fileName: file.name,
      ok: true,
      docId,
      versionId,
      docType,
      status,
      aiProvider: geminiAnalysis ? "gemini-live" : "demo-fallback",
      issues,
    });
  }

  const allFailed = results.length > 0 && results.every((r) => !r.ok);
  return ok({ results }, allFailed ? 400 : 201);
}
