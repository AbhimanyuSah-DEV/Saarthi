import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";

const PatchChecklistSchema = z.object({
  item: z.string().min(1).max(40),
  done: z.boolean(),
});

export async function DELETE(req: Request, ctx: RouteContext<"/api/access/grants/[grantId]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { grantId } = await ctx.params;
  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM access_grants WHERE id = ?").get(grantId);
  if (!row) return fail(404, "not_found", "Access grant not found.");
  if (String(row.grantor_id) !== user.id) return fail(403, "forbidden", "Only the grantor may revoke this access.");
  if (row.revoked_at) return ok({ revoked: true });

  const now = new Date().toISOString();
  db.prepare("UPDATE access_grants SET revoked_at = ? WHERE id = ?").run(now, grantId);
  writeAuditEvent(user.id, "access.grant.revoked", grantId, { kind: String(row.grantee_kind) });
  return ok({ revoked: true, revokedAt: now });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/access/grants/[grantId]">) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const { grantId } = await ctx.params;
  const parsed = await parseBody(req, PatchChecklistSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM access_grants WHERE id = ?").get(grantId);
  if (!row) return fail(404, "not_found", "Access grant not found.");
  if (String(row.grantee_id) !== user.id) return fail(403, "forbidden", "Only the active grantee may update handoff checklist.");

  const cur = new Set(JSON.parse(String(row.checklist_json || "[]")) as string[]);
  if (parsed.data.done) cur.add(parsed.data.item);
  else cur.delete(parsed.data.item);

  const list = [...cur];
  db.prepare("UPDATE access_grants SET checklist_json = ? WHERE id = ?").run(JSON.stringify(list), grantId);
  writeAuditEvent(user.id, "access.handoff.item", grantId, { item: parsed.data.item, done: parsed.data.done });
  return ok({ checklist: list });
}
