import { ok, fail } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { rowToVaultDocument } from "@/server/documents/repo";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId") ?? user.id;
  const grantId = url.searchParams.get("grantId");

  const auth = authorizeSubject(user, subjectId, "upload_docs", grantId);
  if (!auth.ok) return fail(403, "forbidden", "Access denied to this document vault.");

  const db = getLocalDb();
  const rows = db
    .prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL ORDER BY created_at DESC")
    .all(subjectId);

  const docs = rows.map((r) => rowToVaultDocument(r, auth.via === "grant"));
  if (auth.via === "grant") {
    writeAuditEvent(user.id, "access.read.documents", grantId ?? subjectId, { scope: "upload_docs", count: docs.length });
  }
  return ok({ docs, subjectId });
}
