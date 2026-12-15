import { ok, fail } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getLocalDb } from "@/server/db/local-sqlite";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") {
    return fail(403, "forbidden", "Administrator access required.");
  }
  const db = getLocalDb();
  const rows = db.prepare("SELECT * FROM scheme_sync_logs ORDER BY created_at DESC LIMIT 20").all();
  return ok({
    history: rows.map((r) => ({
      id: String(r.id),
      adapterMode: String(r.adapter_mode),
      status: String(r.status),
      summary: JSON.parse(String(r.summary_json)),
      triggeredBy: String(r.triggered_by),
      createdAt: String(r.created_at),
    })),
  });
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") {
    return fail(403, "forbidden", "Administrator access required.");
  }
  const report = await govProvider.fetchSchemeUpdates(user.id);
  writeAuditEvent(user.id, "schemes.catalogue_sync", report.syncId, {
    newSchemes: report.newSchemes,
    updatedSchemes: report.updatedSchemes,
    retiredSchemes: report.retiredSchemes,
  });
  return ok({ report });
}
