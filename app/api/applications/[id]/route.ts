import crypto from "node:crypto";
import { ok, fail } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getFormSchema } from "@/data/form-schemas";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import { canWithdraw } from "@/services/tracking";
import { diagnoseDelay } from "@/services/tracking-core";
import { runAudit } from "@/services/audit";
import { rowToVaultDocument } from "@/server/documents/repo";
import type { ProfileAnswers } from "@/lib/types";

export async function GET(req: Request, ctx: RouteContext<"/api/applications/[id]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const url = new URL(req.url);
  const grantId = url.searchParams.get("grantId");

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  const isOwner = app.ownerId === user.id;
  const isOfficer = (user.role === "officer" || user.role === "admin") && app.isDemo;
  const authDraft = !isOwner ? authorizeSubject(user, app.subjectId, "draft_application", grantId) : { ok: true as const };
  const authStatus = !isOwner ? authorizeSubject(user, app.subjectId, "view_status", grantId) : { ok: true as const };

  if (!isOwner && !isOfficer && !authDraft.ok && !authStatus.ok) {
    return fail(403, "forbidden", "Access denied to this application.");
  }

  const scheme = await govProvider.fetchSchemeDetails(app.schemeId);
  const formSchema = scheme ? getFormSchema(scheme.templateId) : getFormSchema("generic");

  let delayDiagnosis = null;
  if (scheme) {
    const subRow = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ?").get(app.subjectId);
    const answers = subRow ? (JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers) : {};
    const docs = db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(app.subjectId).map((r) => rowToVaultDocument(r));
    const curVer = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];
    const allApps = db.prepare("SELECT * FROM applications WHERE subject_id = ? AND deleted_at IS NULL").all(app.subjectId).map(loadAppFromRow);
    const audit = runAudit({ app, scheme, schema: formSchema, form: curVer.form, docRefs: curVer.docRefs, answers, docs, allApps, locale: "en" });
    delayDiagnosis = diagnoseDelay({ app, scheme, audit, locale: "en" });
  }

  const disbursement = await govProvider.fetchDisbursementInfo(app.id);
  const renewal = await govProvider.fetchRenewalRequirements(app.schemeId, app.id);

  return ok({
    app: isOwner || isOfficer || authDraft.ok ? app : { ...app, versions: [] },
    scheme,
    formSchema,
    delayDiagnosis,
    disbursement,
    renewal,
  });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/applications/[id]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Only the owner can withdraw or delete this application.");

  const url = new URL(req.url);
  const action = url.searchParams.get("action") ?? "withdraw";

  if (action === "delete" && app.status === "draft") {
    db.prepare("UPDATE applications SET deleted_at = ?, updated_at = ? WHERE id = ?")
      .run(new Date().toISOString(), new Date().toISOString(), id);
    writeAuditEvent(user.id, "application.delete_draft", id);
    return ok({ deleted: true });
  }

  if (canWithdraw(app) !== "yes") {
    return fail(400, "cannot_withdraw", "This application cannot be withdrawn in its current state.");
  }

  const now = new Date().toISOString();
  const updated: typeof app = {
    ...app,
    status: "withdrawn",
    updatedAt: now,
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: "Withdrawn by citizen",
        normalizedStatus: "withdrawn",
        source: "citizen",
        observedAt: now,
      },
    ],
  };
  saveAppToDb(updated);
  writeAuditEvent(user.id, "status.withdraw", id);
  return ok({ app: updated });
}
