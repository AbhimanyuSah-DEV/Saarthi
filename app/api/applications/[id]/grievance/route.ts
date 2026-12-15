import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { govProvider } from "@/server/gov/sandbox-provider";

const GrievanceSchema = z.object({
  channel: z.enum(["portal", "email", "whatsapp"]).default("portal"),
  letterText: z.string().trim().min(20).max(6000),
});

export async function GET(req: Request, ctx: RouteContext<"/api/applications/[id]/grievance">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const { id } = await ctx.params;
  const db = getLocalDb();
  const appRow = db.prepare("SELECT owner_id FROM applications WHERE id = ?").get(id);
  if (!appRow) return fail(404, "not_found", "Application not found.");
  if (String(appRow.owner_id) !== user.id && user.role !== "admin" && user.role !== "officer") {
    return fail(403, "forbidden", "Access denied.");
  }
  const rows = db.prepare("SELECT * FROM grievances WHERE application_id = ? ORDER BY created_at DESC").all(id);
  return ok({
    grievances: rows.map((r) => ({
      id: String(r.id),
      applicationId: String(r.application_id),
      channel: String(r.channel),
      letterText: String(r.letter_text),
      status: String(r.status),
      sandboxResponse: r.sandbox_response ? String(r.sandbox_response) : null,
      isDemo: Boolean(r.is_demo),
      createdAt: String(r.created_at),
    })),
  });
}

export async function POST(req: Request, ctx: RouteContext<"/api/applications/[id]/grievance">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { id } = await ctx.params;
  const parsed = await parseBody(req, GrievanceSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const appRow = db.prepare("SELECT owner_id FROM applications WHERE id = ? AND deleted_at IS NULL").get(id);
  if (!appRow) return fail(404, "not_found", "Application not found.");
  if (String(appRow.owner_id) !== user.id) return fail(403, "forbidden", "Only the applicant can submit a grievance.");

  const rec = await govProvider.submitGrievance({
    applicationId: id,
    ownerId: user.id,
    channel: parsed.data.channel,
    letterText: parsed.data.letterText,
  });

  writeAuditEvent(user.id, "grievance.send_demo", id, { channel: parsed.data.channel, ref: rec.id });
  return ok({ grievance: rec }, 201);
}
