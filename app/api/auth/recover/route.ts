import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { hashPasswordScrypt } from "@/server/db/seed-runtime";

const RecoverSchema = z.object({
  newPassword: z.string().min(8).max(128).refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Password must contain letters and numbers"),
  confirm: z.string(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  if (user.isDemo) return fail(403, "not_allowed", "Demo account passwords cannot be changed.");

  const parsed = await parseBody(req, RecoverSchema);
  if (!parsed.ok) return parsed.response;
  if (parsed.data.newPassword !== parsed.data.confirm) {
    return fail(400, "password_mismatch", "Passwords do not match.");
  }

  const db = getLocalDb();
  const grant = db.prepare("SELECT until_ms FROM recovery_grants WHERE user_id = ?").get(user.id);
  if (!grant || Number(grant.until_ms) <= Date.now()) {
    return fail(403, "not_allowed", "Recovery session expired or missing. Verify OTP first.");
  }

  const { salt, hash } = hashPasswordScrypt(parsed.data.newPassword);
  db.prepare("UPDATE users SET password_salt = ?, password_hash = ?, updated_at = ? WHERE id = ?")
    .run(salt, hash, new Date().toISOString(), user.id);
  db.prepare("DELETE FROM recovery_grants WHERE user_id = ?").run(user.id);
  if (user.email) db.prepare("DELETE FROM password_fails WHERE email = ?").run(user.email.toLowerCase());
  writeAuditEvent(user.id, "auth.password_reset", user.id);

  return ok({ reset: true });
}
