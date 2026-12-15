import { NextResponse } from "next/server";
import { fail } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { readPrivateDocumentBytes, verifySignedDownloadToken } from "@/server/storage/private-files";
import type { DocumentVersion } from "@/lib/types";

export async function GET(req: Request, ctx: RouteContext<"/api/documents/[id]/download">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const url = new URL(req.url);
  const versionId = url.searchParams.get("versionId") ?? "";
  const token = url.searchParams.get("token") ?? "";

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM documents WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Document not found.");
  if (String(row.user_id) !== user.id) {
    return fail(403, "forbidden", "Only the document owner can download private document bytes.");
  }

  const versions = JSON.parse(String(row.versions_json || "[]")) as (DocumentVersion & { storagePath?: string })[];
  const targetId = versionId || String(row.current_version_id);
  const ver = versions.find((v) => v.id === targetId);
  if (!ver) return fail(404, "not_found", "Document version not found.");

  if (token && !verifySignedDownloadToken(token, id, ver.id, user.id)) {
    return fail(403, "invalid_or_expired_token", "Download link expired or invalid.");
  }

  let bytes: Buffer | null = null;
  if (ver.storagePath) {
    bytes = await readPrivateDocumentBytes(ver.storagePath);
  }
  if (!bytes) {
    const fallbackText = [
      `Saarthi Vault Record (${String(row.doc_type)})`,
      `File: ${ver.fileName} (v${ver.version})`,
      ...ver.extraction.map((f) => `${f.label}: ${f.value}`),
    ].join("\n");
    bytes = Buffer.from(fallbackText, "utf8");
    writeAuditEvent(user.id, "document.download", id, { version: ver.version, mode: "metadata_record" });
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="saarthi-${String(row.doc_type)}-v${ver.version}.txt"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  writeAuditEvent(user.id, "document.download", id, { version: ver.version, mode: "original_bytes" });
  const safeName = ver.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": ver.mime || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${safeName}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
