import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getFormSchema } from "@/data/form-schemas";
import { runAudit } from "@/services/audit";
import { rowToVaultDocument } from "@/server/documents/repo";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { ProfileAnswers } from "@/lib/types";

const AuditReqSchema = z.object({
  locale: z.enum(["en", "hi", "mr"]).default("en"),
});

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/audit">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, AuditReqSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Only the owner can audit this application.");

  const scheme = await govProvider.fetchSchemeDetails(app.schemeId);
  if (!scheme) return fail(404, "scheme_not_found", "Scheme not found.");

  const subRow = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ?").get(app.subjectId);
  const answers = subRow ? (JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers) : {};
  const docs = db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(app.subjectId).map((r) => rowToVaultDocument(r));
  const allApps = db.prepare("SELECT * FROM applications WHERE subject_id = ? AND deleted_at IS NULL").all(app.subjectId).map(loadAppFromRow);
  const curVer = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];

  const audit = runAudit({
    app,
    scheme,
    schema: getFormSchema(scheme.templateId),
    form: curVer.form,
    docRefs: curVer.docRefs,
    answers,
    docs,
    allApps,
    locale: parsed.data.locale,
  });

  if (audit.canProceed && app.status === "draft") {
    const updated = {
      ...app,
      status: "ready_for_review" as const,
      versions: app.versions.map((v) => (v.id === curVer.id ? { ...v, snapshotHash: audit.snapshotHash } : v)),
      updatedAt: new Date().toISOString(),
    };
    saveAppToDb(updated);
  }

  writeAuditEvent(user.id, "application.audit", app.id, { readiness: audit.readiness, canProceed: audit.canProceed });
  return ok({ audit });
}
