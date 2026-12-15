import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";
import { getServerEnv } from "@/lib/env";
import { hashObject, nowIso } from "@/lib/utils";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import type { Submission } from "@/lib/types";

const SubmitSchema = z.object({
  mode: z.enum(["sandbox", "handoff", "live"]).default("sandbox"),
  idempotencyKey: z.string().min(6).max(120).optional(),
  simulate: z.enum(["ok", "timeout_received", "timeout_lost"]).optional(),
});

const HandoffRefSchema = z.object({
  submissionId: z.string().min(1),
  externalRef: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9\-/_. ]{3,59}$/),
});

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/submit">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, SubmitSchema);
  if (!parsed.ok) return parsed.response;

  const env = getServerEnv();
  if (parsed.data.mode === "live" && !env.GOV_API_TOKEN) {
    return fail(501, "live_unavailable", "Live government portal credentials are not configured. Use sandbox or handoff mode.");
  }

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id || user.role !== "citizen") {
    return fail(403, "forbidden", "Only the citizen applicant may submit this application.");
  }

  const curVer = app.versions.find((v) => v.id === app.currentVersionId) ?? app.versions[app.versions.length - 1];
  const consent = app.consents.find((c) => c.valid && c.versionId === curVer.id);
  const currentHash = hashObject({ form: curVer.form, docRefs: curVer.docRefs, scheme: app.schemeId, ver: app.schemeVersion });
  const idemKey = parsed.data.idempotencyKey ?? `idem_${hashObject({ app: app.id, version: curVer.id, snapshot: consent?.snapshotHash ?? currentHash, mode: parsed.data.mode })}`;

  // Idempotency guard: duplicate clicks return the existing submission without creating a second record
  const existingSub = app.submissions.find((s) => s.idempotencyKey === idemKey && s.status !== "failed");
  if (existingSub) {
    return ok({
      kind: existingSub.status === "confirmed" ? "confirmed" : existingSub.status === "uncertain" ? "uncertain" : "handoff",
      submission: existingSub,
      deduped: true,
      app,
    });
  }

  if (!consent) return fail(400, "no_consent", "Explicit citizen consent is required before submission.");
  if (consent.snapshotHash !== currentHash) return fail(409, "stale_consent", "Application changed after consent. Please re-confirm consent.");
  if (app.status !== "consent_recorded") return fail(409, "locked", "Application is not ready for submission.");

  const now = nowIso();
  if (parsed.data.mode === "handoff") {
    const sub: Submission = {
      id: `sub_${crypto.randomBytes(8).toString("hex")}`,
      applicationId: app.id,
      versionId: curVer.id,
      mode: "handoff",
      idempotencyKey: idemKey,
      externalRef: null,
      status: "pending",
      receiptId: null,
      createdAt: now,
    };
    const updated = {
      ...app,
      status: "handoff_pending" as const,
      submissions: [...app.submissions, sub],
      statusEvents: [
        ...app.statusEvents,
        {
          id: `se_${crypto.randomBytes(6).toString("hex")}`,
          applicationId: app.id,
          rawStatus: "Handoff pack prepared. Waiting for citizen submission on official site.",
          normalizedStatus: "handoff_pending" as const,
          source: "citizen" as const,
          observedAt: now,
        },
      ],
      updatedAt: now,
    };
    saveAppToDb(updated);
    writeAuditEvent(user.id, "submission.handoff", app.id);
    return ok({ kind: "handoff", submission: sub, deduped: false, app: updated });
  }

  // Sandbox submission via SandboxGovernmentProvider
  const sbRes = await govProvider.submitApplication({
    application: app,
    snapshot: { form: curVer.form, docRefs: curVer.docRefs, consentId: consent.id, snapshotHash: currentHash },
    idempotencyKey: idemKey,
    actorId: user.id,
    simulate: parsed.data.simulate,
  });

  if (sbRes.status === "uncertain") {
    const sub: Submission = {
      id: `sub_${crypto.randomBytes(8).toString("hex")}`,
      applicationId: app.id,
      versionId: curVer.id,
      mode: "sandbox",
      idempotencyKey: idemKey,
      externalRef: null,
      status: "uncertain",
      receiptId: null,
      note: parsed.data.simulate === "timeout_received" ? "sim:received" : "sim:lost",
      createdAt: now,
    };
    const updated = {
      ...app,
      status: "submission_pending" as const,
      submissions: [...app.submissions, sub],
      statusEvents: [
        ...app.statusEvents,
        {
          id: `se_${crypto.randomBytes(6).toString("hex")}`,
          applicationId: app.id,
          rawStatus: sbRes.message,
          normalizedStatus: "submission_pending" as const,
          source: "demo" as const,
          observedAt: now,
        },
      ],
      updatedAt: now,
    };
    saveAppToDb(updated);
    return ok({ kind: "uncertain", submission: sub, deduped: false, app: updated });
  }

  const sub: Submission = {
    id: `sub_${crypto.randomBytes(8).toString("hex")}`,
    applicationId: app.id,
    versionId: curVer.id,
    mode: "sandbox",
    idempotencyKey: idemKey,
    externalRef: sbRes.externalRef,
    status: "confirmed",
    receiptId: sbRes.receiptId,
    createdAt: now,
  };

  const updated = {
    ...app,
    status: "submitted" as const,
    versions: app.versions.map((v) => (v.id === curVer.id ? { ...v, locked: true } : v)),
    submissions: [...app.submissions, sub],
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: sbRes.message,
        normalizedStatus: "submitted" as const,
        source: "demo" as const,
        observedAt: now,
      },
    ],
    updatedAt: now,
  };

  db.exec("BEGIN");
  try {
    saveAppToDb(updated);
    // In-app notification
    db.prepare(
      `INSERT OR IGNORE INTO notifications (id, user_id, event_key, kind, title_json, body_json, href, delivery_json, is_demo, created_at)
       VALUES (?, ?, ?, 'receipt', ?, ?, ?, ?, 1, ?)`,
    ).run(
      `ntf_${crypto.randomBytes(8).toString("hex")}`,
      app.ownerId,
      `receipt:${app.id}:${sub.id}`,
      JSON.stringify({ en: "Demo receipt ready", hi: "डेमो रसीद तैयार", mr: "डेमो पावती तयार" }),
      JSON.stringify({
        en: `Your DEMO application (${sbRes.externalRef}) was received in the sandbox. This is not an official submission.`,
        hi: `आपका डेमो आवेदन (${sbRes.externalRef}) सैंडबॉक्स में प्राप्त हुआ। यह आधिकारिक जमा नहीं है।`,
        mr: `तुमचा डेमो अर्ज (${sbRes.externalRef}) सँडबॉक्समध्ये मिळाला. हे अधिकृत सादरीकरण नाही.`,
      }),
      `/applications/${app.id}`,
      JSON.stringify({ inapp: "delivered" }),
      now,
    );
    // Record funnel analytics event
    db.prepare(
      `INSERT INTO analytics_events (id, journey_id, kind, stage, scheme_id, language, region, source, occurred_at)
       VALUES (?, ?, 'stage', 'submitted', ?, 'en', 'Maharashtra', 'observed', ?)`,
    ).run(`ev_${crypto.randomBytes(8).toString("hex")}`, `obs-${app.ownerId}`, app.schemeId, now);

    writeAuditEvent(user.id, "submission.confirmed", app.id, { mode: "sandbox", ref: sbRes.externalRef });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  return ok({ kind: "confirmed", submission: sub, deduped: sbRes.deduped, app: updated });
}

/** Record citizen-supplied official portal reference for handoff mode */
export async function PATCH(req: Request, ctx: RouteContext<"/api/applications/[id]/submit">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, HandoffRefSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Access denied.");

  const sub = app.submissions.find((s) => s.id === parsed.data.submissionId && s.mode === "handoff");
  if (!sub) return fail(404, "not_found", "Handoff submission record not found.");

  const now = nowIso();
  const ref = parsed.data.externalRef;
  const updated = {
    ...app,
    status: "submitted" as const,
    versions: app.versions.map((v) => (v.id === sub.versionId ? { ...v, locked: true } : v)),
    submissions: app.submissions.map((s) =>
      s.id === sub.id ? { ...s, status: "confirmed" as const, externalRef: ref, receiptId: ref, note: "citizen-reported" } : s,
    ),
    statusEvents: [
      ...app.statusEvents,
      {
        id: `se_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawStatus: `Citizen recorded official reference ${ref}`,
        normalizedStatus: "submitted" as const,
        source: "citizen" as const,
        observedAt: now,
      },
    ],
    updatedAt: now,
  };
  saveAppToDb(updated);
  writeAuditEvent(user.id, "submission.handoff.reference", app.id);
  return ok({ app: updated });
}
