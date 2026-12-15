import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { authorizeSubject, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getFormSchema } from "@/data/form-schemas";
import { computePrefill, guardStart } from "@/services/form-core";
import { isRecommendable } from "@/lib/eligibility/engine";
import { rowToVaultDocument } from "@/server/documents/repo";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { Application, ApplicationVersion, ProfileAnswers, VaultDocument } from "@/lib/types";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const url = new URL(req.url);
  const subjectId = url.searchParams.get("subjectId");
  const grantId = url.searchParams.get("grantId");
  const db = getLocalDb();

  if (subjectId && subjectId !== user.id) {
    const subRow = db.prepare("SELECT owner_id FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
    if (!subRow) return fail(404, "not_found", "Subject not found.");
    if (String(subRow.owner_id) !== user.id) {
      const authStatus = authorizeSubject(user, subjectId, "view_status", grantId);
      const authDraft = authorizeSubject(user, subjectId, "draft_application", grantId);
      if (!authStatus.ok && !authDraft.ok) {
        return fail(403, "forbidden", "Access denied to applications for this subject.");
      }
      const rows = db.prepare("SELECT * FROM applications WHERE subject_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC").all(subjectId);
      const apps = rows.map(loadAppFromRow).map((a) =>
        authDraft.ok ? a : { ...a, versions: a.versions.map((v) => ({ ...v, form: {}, docRefs: {} })) },
      );
      return ok({ apps });
    }
  }

  const rows = subjectId
    ? db.prepare("SELECT * FROM applications WHERE owner_id = ? AND subject_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC").all(user.id, subjectId)
    : db.prepare("SELECT * FROM applications WHERE owner_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC").all(user.id);

  return ok({ apps: rows.map(loadAppFromRow) });
}

const CreateAppSchema = z.object({
  schemeId: z.string().min(1).max(60),
  subjectId: z.string().min(1).optional(),
  mode: z.enum(["manual", "ai"]).default("manual"),
  grantId: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, CreateAppSchema);
  if (!parsed.ok) return parsed.response;

  const { schemeId, mode, grantId } = parsed.data;
  const subjectId = parsed.data.subjectId ?? user.id;

  const auth = authorizeSubject(user, subjectId, "draft_application", grantId);
  if (!auth.ok) return fail(403, "forbidden", "Not authorized to start applications for this profile.");

  const scheme = await govProvider.fetchSchemeDetails(schemeId);
  if (!scheme) return fail(404, "no_scheme", "Scheme not found.");
  if (!isRecommendable(scheme)) return fail(400, "expired", "This scheme is expired or retired.");

  const db = getLocalDb();
  const subRow = db.prepare("SELECT owner_id, answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  if (!subRow) return fail(404, "no_subject", "Subject profile not found.");

  const ownerId = String(subRow.owner_id);
  const existingApps = db
    .prepare("SELECT * FROM applications WHERE subject_id = ? AND deleted_at IS NULL")
    .all(subjectId)
    .map(loadAppFromRow);

  const guard = guardStart(existingApps, subjectId, schemeId);
  if (guard.kind === "resume") {
    if (guard.app.mode !== mode) {
      const updated = { ...guard.app, mode, updatedAt: new Date().toISOString() };
      saveAppToDb(updated);
      return ok({ app: updated, resumed: true, prefilled: { profile: 0, documents: 0 } });
    }
    return ok({ app: guard.app, resumed: true, prefilled: { profile: 0, documents: 0 } });
  }
  if (guard.kind === "block") {
    return fail(409, guard.reason, "An active application already exists for this scheme.", { existingId: guard.app.id });
  }

  const answers = JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers;
  const docs: VaultDocument[] = auth.via === "owner"
    ? db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(subjectId).map((r) => rowToVaultDocument(r))
    : [];

  const schema = getFormSchema(scheme.templateId);
  const pre = computePrefill(schema, answers, docs);

  const now = new Date().toISOString();
  const appId = `DEMO-APP-${new Date().getFullYear()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const verId = `av_${crypto.randomBytes(8).toString("hex")}`;
  const version: ApplicationVersion = {
    id: verId,
    version: 1,
    form: pre.form,
    docRefs: {},
    fieldProvenance: pre.provenance,
    createdAt: now,
    reason: "initial",
    supersedes: null,
    locked: false,
    snapshotHash: null,
  };

  const app: Application = {
    id: appId,
    ownerId,
    subjectId,
    schemeId,
    schemeVersion: scheme.version,
    mode,
    status: "draft",
    versions: [version],
    currentVersionId: verId,
    draftRevision: 1,
    consents: [],
    submissions: [],
    statusEvents: [{
      id: `se_${crypto.randomBytes(6).toString("hex")}`,
      applicationId: appId,
      rawStatus: auth.via === "grant" ? "Draft started with assisted access" : "Draft created",
      normalizedStatus: "draft",
      source: "citizen",
      observedAt: now,
    }],
    notices: [],
    benefitRecords: [],
    parentApplicationId: null,
    isDemo: true,
    createdAt: now,
    updatedAt: now,
  };

  saveAppToDb(app);
  writeAuditEvent(user.id, "application.create", app.id, { scheme: schemeId, mode, viaGrant: auth.via === "grant" });

  return ok({
    app,
    resumed: false,
    prefilled: { profile: pre.fromProfile.length, documents: pre.fromDocuments.length },
  }, 201);
}
