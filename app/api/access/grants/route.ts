import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, listGrantsFromDb, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { makeInviteCode, normalizeContact } from "@/lib/access-core";

const CreateGrantSchema = z.object({
  subjectId: z.string().min(1),
  kind: z.enum(["operator", "family"]),
  label: z.string().trim().max(80).default("Assisted-service operator"),
  contact: z.string().optional(),
  scopes: z.array(z.enum(["view_profile", "upload_docs", "draft_application", "view_status"])).min(1),
  purpose: z.string().trim().min(3).max(200),
  durationHours: z.number().min(0.5).max(720).default(24),
  notifyScopes: z.boolean().optional(),
});

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const all = listGrantsFromDb();
  const mine = all.filter((g) => g.grantorId === user.id || g.granteeId === user.id);
  const db = getLocalDb();
  const checklists: Record<string, string[]> = {};
  for (const g of mine) {
    const row = db.prepare("SELECT checklist_json FROM access_grants WHERE id = ?").get(g.id);
    if (row?.checklist_json) {
      checklists[g.id] = JSON.parse(String(row.checklist_json));
    }
  }
  return ok({ grants: mine, checklists });
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const parsed = await parseBody(req, CreateGrantSchema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  const db = getLocalDb();
  const sub = db.prepare("SELECT owner_id FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(d.subjectId);
  if (!sub || String(sub.owner_id) !== user.id) {
    return fail(403, "forbidden", "You can only grant access for profiles you own.");
  }

  let contact: string | null = null;
  if (d.kind === "family") {
    contact = normalizeContact(d.contact ?? "") ?? null;
    if (!contact) return fail(400, "invalid_contact", "Valid mobile number or email required for family invitation.");
    if (d.label.length < 2) return fail(400, "invalid_label", "Enter a label for your family member.");
  }

  const id = `grant_${crypto.randomBytes(8).toString("hex")}`;
  const inviteCode = makeInviteCode();
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + d.durationHours * 3_600_000).toISOString();
  const uniqueScopes = [...new Set(d.scopes)];
  const label = d.kind === "operator" ? "Assisted-service operator" : d.label;

  db.prepare(
    `INSERT INTO access_grants
     (id, subject_id, grantor_id, grantee_id, grantee_kind, grantee_label, grantee_contact, scopes_json, purpose, invite_code, notify_scopes, accepted, accepted_at, expires_at, revoked_at, checklist_json, created_at)
     VALUES (?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, NULL, '[]', ?)`,
  ).run(id, d.subjectId, user.id, d.kind, label, contact, JSON.stringify(uniqueScopes), d.purpose, inviteCode, d.notifyScopes ? 1 : 0, expiresAt, now);

  writeAuditEvent(user.id, "access.grant.created", id, { kind: d.kind, scopes: uniqueScopes.join(","), hours: d.durationHours });

  return ok({
    grant: {
      id,
      subjectId: d.subjectId,
      grantorId: user.id,
      granteeId: "",
      granteeKind: d.kind,
      granteeLabel: label,
      ...(contact ? { granteeContact: contact } : {}),
      scopes: uniqueScopes,
      purpose: d.purpose,
      inviteCode,
      notifyScopes: Boolean(d.notifyScopes),
      accepted: false,
      acceptedAt: null,
      expiresAt,
      revokedAt: null,
      createdAt: now,
    },
  }, 201);
}
