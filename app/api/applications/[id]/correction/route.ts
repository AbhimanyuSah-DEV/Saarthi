import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getFormSchema } from "@/data/form-schemas";
import { getScheme } from "@/data/schemes.seed";
import { parseNoticeText } from "@/services/notice";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { ApplicationVersion, Notice } from "@/lib/types";

const CorrectionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("import_notice"),
    rawText: z.string().trim().min(10).max(6000),
  }),
  z.object({
    action: z.literal("start_revision"),
  }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/correction">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, CorrectionActionSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Only the owner can manage corrections.");

  const now = new Date().toISOString();
  if (parsed.data.action === "import_notice") {
    const schema = getFormSchema(getScheme(app.schemeId)?.templateId ?? "generic");
    const ext = parseNoticeText(parsed.data.rawText, schema);
    const notice: Notice = {
      id: `nt_${crypto.randomBytes(6).toString("hex")}`,
      applicationId: app.id,
      rawText: ext.rawText,
      source: "citizen-imported",
      reasonSummary: ext.reasonSummary,
      deadline: ext.deadline,
      missingFields: ext.missingFields,
      receivedAt: now,
    };
    const updated = { ...app, notices: [...app.notices, notice], updatedAt: now };
    saveAppToDb(updated);
    writeAuditEvent(user.id, "notice.import", app.id);
    return ok({ notice, app: updated });
  }

  // start_revision: create linked immutable-history correction version
  const cur = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];
  if (cur.reason === "correction" && !cur.locked) {
    return ok({ created: false, version: cur, app });
  }
  if (app.status !== "correction_requested") {
    return fail(400, "not_in_correction", "Application is not currently awaiting correction.");
  }

  const nextVer: ApplicationVersion = {
    id: `av_${crypto.randomBytes(8).toString("hex")}`,
    version: app.versions.length + 1,
    form: { ...cur.form },
    docRefs: { ...cur.docRefs },
    fieldProvenance: { ...cur.fieldProvenance },
    createdAt: now,
    reason: "correction",
    supersedes: cur.id,
    locked: false,
    snapshotHash: null,
  };

  const updated = {
    ...app,
    versions: [...app.versions, nextVer],
    currentVersionId: nextVer.id,
    draftRevision: app.draftRevision + 1,
    consents: app.consents.map((c) =>
      c.valid ? { ...c, valid: false, invalidatedAt: now, invalidatedReason: "New correction version started" } : c,
    ),
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: `Correction version ${nextVer.version} started by citizen (original version ${cur.version} kept immutable)`,
        normalizedStatus: "correction_requested" as const,
        source: "citizen" as const,
        observedAt: now,
      },
    ],
    updatedAt: now,
  };
  saveAppToDb(updated);
  writeAuditEvent(user.id, "correction.start", app.id, { version: nextVer.version });
  return ok({ created: true, version: nextVer, app: updated });
}

export async function GET(req: Request, ctx: RouteContext<"/api/applications/[id]/correction">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const { id } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT owner_id FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row || String(row.owner_id) !== user.id) return fail(403, "forbidden", "Access denied.");

  const notices = await govProvider.fetchCorrectionRequests(id);
  const rejection = await govProvider.fetchRejectionReasons(id);
  return ok({ notices, rejection });
}
