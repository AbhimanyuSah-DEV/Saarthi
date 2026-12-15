import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody, checkRateLimit, clientIp } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { contactMatches, isInviteCodeShape, normalizeCode } from "@/lib/access-core";
import type { GrantScope } from "@/lib/types";

const ClaimSchema = z.object({
  code: z.string().min(3).max(40),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const rl = checkRateLimit(`claim:${user.id}:${clientIp(req)}`, 5, 60_000);
  if (!rl.allowed) return fail(429, "too_many", "Too many invite attempts. Please wait a minute.");

  const parsed = await parseBody(req, ClaimSchema);
  if (!parsed.ok) return parsed.response;

  if (!isInviteCodeShape(parsed.data.code)) {
    return fail(400, "bad_format", "Invalid invitation code format.");
  }

  const code = normalizeCode(parsed.data.code);
  const db = getLocalDb();
  const g = db.prepare("SELECT * FROM access_grants WHERE invite_code = ?").get(code);
  if (!g) {
    writeAuditEvent(user.id, "access.invite.rejected", null, { reason: "not_found" });
    return fail(404, "not_found", "Invitation code not found.");
  }
  if (g.revoked_at) {
    writeAuditEvent(user.id, "access.invite.rejected", String(g.id), { reason: "revoked" });
    return fail(403, "revoked", "This access invitation was revoked.");
  }
  if (new Date(String(g.expires_at)).getTime() <= Date.now()) {
    writeAuditEvent(user.id, "access.invite.rejected", String(g.id), { reason: "expired" });
    return fail(403, "expired", "This access invitation has expired.");
  }
  if (Boolean(g.accepted) && String(g.grantee_id) !== user.id) {
    return fail(409, "already_used", "This invitation code has already been redeemed.");
  }

  const kind = String(g.grantee_kind) as "operator" | "family";
  if (kind === "operator" && user.role !== "operator") {
    return fail(403, "wrong_role", "Only an operator account can redeem an operator code.");
  }
  if (kind === "family") {
    if (user.role !== "citizen") return fail(403, "wrong_role", "Only a citizen account can accept a family invite.");
    if (String(g.grantor_id) === user.id) return fail(400, "own_grant", "You cannot redeem your own invitation.");
    if (!contactMatches(g.grantee_contact ? String(g.grantee_contact) : undefined, user)) {
      return fail(403, "wrong_recipient", "This family invitation was issued for a different mobile number or email.");
    }
  }

  const now = new Date().toISOString();
  const acceptedAt = g.accepted_at ? String(g.accepted_at) : now;
  const label = kind === "operator" ? user.name : String(g.grantee_label);

  db.prepare("UPDATE access_grants SET accepted = 1, accepted_at = ?, grantee_id = ?, grantee_label = ? WHERE id = ?")
    .run(acceptedAt, user.id, label, String(g.id));

  db.prepare(
    `INSERT OR IGNORE INTO notifications (id, user_id, event_key, kind, title_json, body_json, href, delivery_json, is_demo, created_at)
     VALUES (?, ?, ?, 'system', ?, ?, '/access', ?, 1, ?)`,
  ).run(
    `ntf_${crypto.randomBytes(8).toString("hex")}`,
    String(g.grantor_id),
    `access:accepted:${String(g.id)}`,
    JSON.stringify({ en: "Your invitation was accepted", hi: "आपका निमंत्रण स्वीकार हुआ", mr: "तुमचे आमंत्रण स्वीकारले गेले" }),
    JSON.stringify({ en: "The person you invited can now use only the scopes you allowed.", hi: "आपके बुलाए व्यक्ति केवल अनुमत हिस्से देख सकते हैं।", mr: "तुम्ही परवानगी दिलेले भागच ते पाहू शकतात." }),
    JSON.stringify({ inapp: "delivered" }),
    now,
  );

  writeAuditEvent(user.id, "access.grant.accepted", String(g.id), { kind });

  return ok({
    grant: {
      id: String(g.id),
      subjectId: String(g.subject_id),
      grantorId: String(g.grantor_id),
      granteeId: user.id,
      granteeKind: kind,
      granteeLabel: label,
      scopes: JSON.parse(String(g.scopes_json)) as GrantScope[],
      purpose: String(g.purpose),
      inviteCode: String(g.invite_code),
      accepted: true,
      acceptedAt,
      expiresAt: String(g.expires_at),
      revokedAt: null,
      createdAt: String(g.created_at),
    },
  });
}
