import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { loadAppFromRow, saveAppToDb } from "@/server/applications/repo";
import { DEMO_NOTICE_TEXT, parseNoticeText } from "@/services/notice";
import { getFormSchema } from "@/data/form-schemas";
import { getScheme } from "@/data/schemes.seed";
import type { ApplicationStatus } from "@/lib/types";

const ALLOWED_SIM_TRANSITIONS: Partial<Record<ApplicationStatus, ApplicationStatus[]>> = {
  submitted: ["verification"],
  verification: ["department_review"],
  department_review: ["correction_requested", "approved", "rejected"],
  approved: ["disbursement_pending"],
  disbursement_pending: ["benefit_received"],
  benefit_received: ["closed"],
};

const StatusActionSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("simulate"),
    to: z.enum(["verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending", "benefit_received", "closed"]),
  }),
  z.object({
    kind: z.literal("citizen_report"),
    status: z.enum(["submitted", "verification", "department_review", "correction_requested", "approved", "rejected", "disbursement_pending", "benefit_received", "closed"]),
    rawText: z.string().trim().min(3).max(400),
    reason: z.string().trim().max(200).optional(),
  }),
  z.object({
    kind: z.literal("benefit_record"),
    recordKind: z.enum(["receipt", "instalment", "renewal", "reverification"]),
    amount: z.number().min(0).nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    source: z.enum(["official", "citizen"]),
    note: z.string().max(200).optional(),
  }),
]);

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/status">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, StatusActionSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!row) return fail(404, "not_found", "Application not found.");

  const app = loadAppFromRow(row);
  if (app.ownerId !== user.id && user.role !== "admin" && user.role !== "officer") {
    return fail(403, "forbidden", "Not authorized to update application status.");
  }

  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.kind === "simulate") {
    if (!app.isDemo || !app.submissions.some((s) => s.mode === "sandbox" && s.status === "confirmed")) {
      return fail(400, "not_sandbox", "Status simulation is only allowed on confirmed sandbox applications.");
    }
    const allowed = ALLOWED_SIM_TRANSITIONS[app.status] ?? [];
    if (!allowed.includes(d.to)) {
      return fail(400, "invalid_transition", `Cannot transition from ${app.status} to ${d.to}.`);
    }

    const notices = [...app.notices];
    if (d.to === "correction_requested") {
      const deadline = new Date(Date.now() + 15 * 86_400_000).toISOString().slice(0, 10);
      const rawText = DEMO_NOTICE_TEXT(deadline);
      const schema = getFormSchema(getScheme(app.schemeId)?.templateId ?? "generic");
      const p = parseNoticeText(rawText, schema);
      notices.push({
        id: `nt_${crypto.randomBytes(6).toString("hex")}`,
        applicationId: app.id,
        rawText,
        source: "demo-official",
        reasonSummary: p.reasonSummary,
        deadline,
        missingFields: p.missingFields,
        receivedAt: now,
      });
    }

    const updated = {
      ...app,
      status: d.to,
      notices,
      statusEvents: [
        ...app.statusEvents,
        {
          id: `se_${crypto.randomBytes(6).toString("hex")}`,
          applicationId: app.id,
          rawStatus: `Department status updated: ${d.to}`,
          normalizedStatus: d.to,
          source: "demo" as const,
          observedAt: now,
          ...(d.to === "rejected" ? { reason: "synthetic" } : {}),
        },
      ],
      updatedAt: now,
    };
    saveAppToDb(updated);
    db.prepare("UPDATE sandbox_applications SET status = ?, updated_at = ? WHERE application_id = ?").run(d.to, now, app.id);
    writeAuditEvent(user.id, "status.simulate", app.id, { to: d.to });
    return ok({ app: updated });
  }

  if (d.kind === "citizen_report") {
    if (app.ownerId !== user.id) return fail(403, "forbidden", "Only the owner can record citizen-reported updates.");
    const updated = {
      ...app,
      status: d.status,
      statusEvents: [
        ...app.statusEvents,
        {
          id: `se_${crypto.randomBytes(6).toString("hex")}`,
          applicationId: app.id,
          rawStatus: d.rawText,
          normalizedStatus: d.status,
          source: "citizen" as const,
          observedAt: now,
          ...(d.reason ? { reason: d.reason } : {}),
        },
      ],
      updatedAt: now,
    };
    saveAppToDb(updated);
    writeAuditEvent(user.id, "status.citizen_reported", app.id, { status: d.status });
    return ok({ app: updated });
  }

  // benefit_record
  if (app.ownerId !== user.id) return fail(403, "forbidden", "Only the owner can record benefit receipts.");
  const rec = {
    id: `ben_${crypto.randomBytes(6).toString("hex")}`,
    kind: d.recordKind,
    amount: d.amount,
    date: d.date,
    source: d.source,
    ...(d.note ? { note: d.note } : {}),
  };
  const updated = {
    ...app,
    benefitRecords: [...app.benefitRecords, rec],
    updatedAt: now,
  };
  saveAppToDb(updated);
  writeAuditEvent(user.id, "benefit.record", app.id, { kind: d.recordKind, source: d.source });
  return ok({ app: updated, record: rec });
}
