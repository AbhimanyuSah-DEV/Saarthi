import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getFormSchema } from "@/data/form-schemas";
import { runAudit } from "@/services/audit";
import { rowToVaultDocument } from "@/server/documents/repo";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import { hashObject, nowIso } from "@/lib/utils";
import type { Consent, ProfileAnswers } from "@/lib/types";

const ConsentSchema = z.object({
  purpose: z.string().trim().min(10).max(500),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
});

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/consent">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, ConsentSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  // Hard security rule: ONLY the citizen owner (never an operator or family member) can record submission consent!
  if (app.ownerId !== user.id || user.role !== "citizen") {
    return fail(403, "forbidden", "Only the citizen applicant may record explicit submission consent.");
  }

  const curVer = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];
  const correctionOpen = curVer.reason === "correction" && !curVer.locked;
  if (!["draft", "ready_for_review", "consent_recorded"].includes(app.status) && !(correctionOpen && app.status === "correction_requested")) {
    return fail(409, "locked", "Application is not in a consentable state.");
  }

  const scheme = await govProvider.fetchSchemeDetails(app.schemeId);
  if (!scheme) return fail(404, "scheme_not_found", "Scheme not found.");

  const subRow = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ?").get(app.subjectId);
  const answers = subRow ? (JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers) : {};
  const docs = db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(app.subjectId).map((r) => rowToVaultDocument(r));
  const allApps = db.prepare("SELECT * FROM applications WHERE subject_id = ? AND deleted_at IS NULL").all(app.subjectId).map(loadAppFromRow);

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

  if (!audit.canProceed) {
    return fail(400, "blocking_issues", "Resolve blocking audit findings before recording consent.");
  }

  const snapshotHash = hashObject({ form: curVer.form, docRefs: curVer.docRefs, scheme: app.schemeId, ver: app.schemeVersion });
  const now = nowIso();
  const consent: Consent = {
    id: `cons_${crypto.randomBytes(8).toString("hex")}`,
    applicationId: app.id,
    versionId: curVer.id,
    actorId: user.id,
    purpose: parsed.data.purpose,
    snapshotHash,
    timestamp: now,
    valid: true,
    invalidatedAt: null,
  };

  const prevConsents = app.consents.map((c) =>
    c.valid ? { ...c, valid: false, invalidatedAt: now, invalidatedReason: "Superseded by new consent" } : c,
  );
  const updated = {
    ...app,
    status: "consent_recorded" as const,
    consents: [...prevConsents, consent],
    versions: app.versions.map((v) => (v.id === curVer.id ? { ...v, snapshotHash } : v)),
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: "Consent recorded by citizen",
        normalizedStatus: "consent_recorded" as const,
        source: "citizen" as const,
        observedAt: now,
      },
    ],
    updatedAt: now,
  };

  saveAppToDb(updated);
  writeAuditEvent(user.id, "consent.record", app.id, { snapshot: snapshotHash.slice(0, 8), version: curVer.version });
  return ok({ consent, app: updated });
}
