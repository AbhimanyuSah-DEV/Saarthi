import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded, verifyPasswordScrypt } from "@/server/db/seed-runtime";
import { setSessionCookie, writeAuditEvent } from "@/server/auth/session";
import { getSupabaseForToken } from "@/server/supabase";
import { isSupabaseConfigured } from "@/lib/env";
import type { Role, SessionUser } from "@/lib/types";

const PASSWORD_MAX_FAILS = 5;
const PASSWORD_LOCK_MS = 15 * 60 * 1000;

const LoginSchema = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

export async function POST(req: Request) {
  ensureRuntimeSeeded();
  const parsed = await parseBody(req, LoginSchema);
  if (!parsed.ok) return parsed.response;

  const email = parsed.data.email.toLowerCase();
  const password = parsed.data.password;
  const db = getLocalDb();
  const nowMs = Date.now();

  const failRow = db.prepare("SELECT count, locked_until FROM password_fails WHERE email = ?").get(email);
  if (failRow && Number(failRow.locked_until) > nowMs) {
    const retryAfterSec = Math.ceil((Number(failRow.locked_until) - nowMs) / 1000);
    return fail(429, "locked", "Too many failed login attempts. Try again later.", { retryAfterSec: String(retryAfterSec) });
  }

  const userRow = db.prepare("SELECT * FROM users WHERE lower(email) = ? AND account_status = 'active'").get(email);
  let valid = false;

  if (userRow && userRow.password_salt && userRow.password_hash) {
    valid = verifyPasswordScrypt(password, String(userRow.password_salt), String(userRow.password_hash));
  } else if (isSupabaseConfigured()) {
    const supa = getSupabaseForToken();
    if (supa) {
      const { data, error } = await supa.auth.signInWithPassword({ email, password });
      if (!error && data.user) valid = true;
    }
  }

  if (!userRow || !valid) {
    const lockExpired = failRow && Number(failRow.locked_until) !== 0 && Number(failRow.locked_until) <= nowMs;
    const count = (lockExpired ? 0 : Number(failRow?.count ?? 0)) + 1;
    const lockedUntil = count >= PASSWORD_MAX_FAILS ? nowMs + PASSWORD_LOCK_MS : 0;
    db.prepare(
      `INSERT INTO password_fails (email, count, locked_until) VALUES (?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET count=excluded.count, locked_until=excluded.locked_until`,
    ).run(email, count, lockedUntil);

    if (lockedUntil > 0) {
      return fail(429, "locked", "Account temporarily locked due to failed login attempts.", {
        retryAfterSec: String(Math.ceil(PASSWORD_LOCK_MS / 1000)),
      });
    }
    return fail(401, "bad_credentials", "Invalid email or password.", {
      attemptsLeft: String(PASSWORD_MAX_FAILS - count),
    });
  }

  db.prepare("DELETE FROM password_fails WHERE email = ?").run(email);

  const user: SessionUser = {
    id: String(userRow.id),
    name: String(userRow.name),
    ...(userRow.mobile ? { mobile: String(userRow.mobile) } : {}),
    ...(userRow.email ? { email: String(userRow.email) } : {}),
    role: String(userRow.role) as Role,
    isDemo: Boolean(userRow.is_demo),
    createdAt: String(userRow.created_at),
  };

  await setSessionCookie(user);
  writeAuditEvent(user.id, "auth.login", user.id, { method: "password", role: user.role, demo: user.isDemo });
  return ok({ user });
}
