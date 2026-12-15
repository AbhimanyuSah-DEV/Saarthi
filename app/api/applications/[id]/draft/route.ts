import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { hashObject, nowIso } from "@/lib/utils";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { AnswerValue, ApplicationStatus, Provenance } from "@/lib/types";

const SAFE_EDIT_STATUSES: ApplicationStatus[] = ["draft", "ready_for_review", "consent_recorded", "correction_requested"];

const DraftPatchSchema = z.object({
  expectedRevision: z.number().int().min(1),
  patch: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.array(z.string()), z.null()])).default({}),
  provenance: z.record(z.string(), z.enum(["self-reported", "extracted", "reviewed", "ai-proposed", "manual"])).default({}),
  docRefs: z.record(z.string(), z.string()).optional(),
  mode: z.enum(["manual", "ai"]).optional(),
  grantId: z.string().optional(),
});

export async function PATCH(req: Request, ctx: RouteContext<"/api/applications/[id]/draft">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, DraftPatchSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) {
    const auth = authorizeSubject(user, app.subjectId, "draft_application", parsed.data.grantId);
    if (!auth.ok) return fail(403, "forbidden", "Not authorized to edit this application draft.");
  }

  const cur = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];
  if (cur.locked || !SAFE_EDIT_STATUSES.includes(app.status)) {
    return fail(409, "locked", "This application version is locked and cannot be edited.");
  }

  if (app.draftRevision !== parsed.data.expectedRevision) {
    return fail(409, "conflict", "Draft revision conflict. Refresh and merge.", {
      currentRevision: String(app.draftRevision),
    });
  }

  const nextForm: Record<string, AnswerValue> = { ...cur.form, ...parsed.data.patch };
  const nextDocRefs = parsed.data.docRefs ?? cur.docRefs;
  const changed = hashObject(nextForm) !== hashObject(cur.form) || hashObject(nextDocRefs) !== hashObject(cur.docRefs);

  const now = nowIso();
  const consents = changed
    ? app.consents.map((c) => (c.valid ? { ...c, valid: false, invalidatedAt: now, invalidatedReason: "Application changed after consent" } : c))
    : app.consents;

  const hadValidConsent = app.consents.some((c) => c.valid) && changed;
  const nextStatus: ApplicationStatus =
    hadValidConsent || (changed && (app.status === "ready_for_review" || app.status === "consent_recorded"))
      ? "draft"
      : app.status;

  const nextProv: Record<string, Provenance | "ai-proposed" | "manual"> = {
    ...cur.fieldProvenance,
    ...parsed.data.provenance,
  };

  const nextVer = {
    ...cur,
    form: nextForm,
    docRefs: nextDocRefs,
    fieldProvenance: nextProv,
    snapshotHash: changed ? null : cur.snapshotHash,
  };

  const updated = {
    ...app,
    mode: parsed.data.mode ?? app.mode,
    status: nextStatus,
    consents,
    versions: app.versions.map((v) => (v.id === cur.id ? nextVer : v)),
    draftRevision: app.draftRevision + 1,
    updatedAt: now,
  };

  saveAppToDb(updated);
  if (hadValidConsent) {
    writeAuditEvent(user.id, "consent.invalidated", app.id, { reason: "draft_modified" });
  }
  return ok({ app: updated, consentInvalidated: hadValidConsent });
}
