import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import { nowIso } from "@/lib/utils";

const ReconcileSchema = z.object({ submissionId: z.string().min(1) });

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/reconcile">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, ReconcileSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Access denied.");

  const sub = app.submissions.find((s) => s.id === parsed.data.submissionId && s.status === "uncertain");
  if (!sub) return ok({ result: "invalid" as const });

  const now = nowIso();
  if (sub.note === "sim:received") {
    const sbRow = db.prepare("SELECT id FROM sandbox_applications WHERE application_id = ?").get(app.id);
    const ref = sbRow ? String(sbRow.id) : `DEMO-SUB-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const receiptId = `DEMO-RCPT-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const updatedSub = { ...sub, status: "confirmed" as const, externalRef: ref, receiptId, note: undefined };
    const updated = {
      ...app,
      status: "submitted" as const,
      versions: app.versions.map((v) => (v.id === sub.versionId ? { ...v, locked: true } : v)),
      submissions: app.submissions.map((s) => (s.id === sub.id ? updatedSub : s)),
      statusEvents: [
        ...app.statusEvents,
        {
          id: `se_${crypto.randomBytes(6).toString("hex")}`,
          applicationId: app.id,
          rawStatus: `DEMO sandbox: reconciled — submission confirmed with reference ${ref}`,
          normalizedStatus: "submitted" as const,
          source: "demo" as const,
          observedAt: now,
        },
      ],
      updatedAt: now,
    };
    saveAppToDb(updated);
    writeAuditEvent(user.id, "submission.reconcile.confirmed", app.id);
    return ok({ result: "confirmed" as const, submission: updatedSub, app: updated });
  }

  const failedSub = { ...sub, status: "failed" as const, note: "Reconciled: no record found" };
  const updated = {
    ...app,
    status: "consent_recorded" as const,
    submissions: app.submissions.map((s) => (s.id === sub.id ? failedSub : s)),
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: "DEMO sandbox: reconciliation found no record of this submission. Safe to submit again.",
        normalizedStatus: "consent_recorded" as const,
        source: "demo" as const,
        observedAt: now,
      },
    ],
    updatedAt: now,
  };
  saveAppToDb(updated);
  writeAuditEvent(user.id, "submission.reconcile.not_found", app.id);
  return ok({ result: "not_found" as const, submission: failedSub, app: updated });
}
