import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";
import { setSessionCookie, writeAuditEvent } from "@/server/auth/session";
import { hashString } from "@/lib/utils";
import type { Role, SessionUser } from "@/lib/types";

const OTP_MAX_ATTEMPTS = 5;
const RECOVERY_GRANT_MS = 10 * 60 * 1000;

const VerifySchema = z.object({
  challengeId: z.string().min(1),
  code: z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits"),
});

export async function POST(req: Request) {
  ensureRuntimeSeeded();
  const parsed = await parseBody(req, VerifySchema);
  if (!parsed.ok) return parsed.response;

  const { challengeId, code } = parsed.data;
  const db = getLocalDb();
  const ch = db.prepare("SELECT * FROM otp_challenges WHERE id = ?").get(challengeId);
  if (!ch) return fail(404, "no_challenge", "No pending verification challenge found.");

  const now = Date.now();
  const attempts = Number(ch.attempts);
  if (Boolean(ch.locked) || attempts >= OTP_MAX_ATTEMPTS) {
    return fail(429, "too_many_attempts", "Too many wrong attempts. Request a new code.");
  }
  if (now > Number(ch.expires_at)) {
    return fail(400, "expired", "Verification code expired. Request a new code.");
  }

  if (hashString(`${String(ch.salt)}:${code}`) !== String(ch.code_hash)) {
    const nextAttempts = attempts + 1;
    const locked = nextAttempts >= OTP_MAX_ATTEMPTS ? 1 : 0;
    db.prepare("UPDATE otp_challenges SET attempts = ?, locked = ? WHERE id = ?").run(nextAttempts, locked, challengeId);
    if (locked) return fail(429, "too_many_attempts", "Too many wrong attempts. Request a new code.");
    return fail(400, "wrong_code", "Incorrect verification code.", { attemptsLeft: String(OTP_MAX_ATTEMPTS - nextAttempts) });
  }

  const purpose = String(ch.purpose);
  const kind = String(ch.kind);
  const target = String(ch.target);
  const nowIso = new Date().toISOString();

  let user: SessionUser;
  if (purpose === "signup") {
    const exists = kind === "mobile"
      ? db.prepare("SELECT id FROM users WHERE mobile = ? AND account_status = 'active'").get(target)
      : db.prepare("SELECT id FROM users WHERE lower(email) = ? AND account_status = 'active'").get(target);
    if (exists) return fail(409, "account_exists", "Account already exists.");

    const userId = `usr_${crypto.randomBytes(8).toString("hex")}`;
    const name = ch.name ? String(ch.name) : "Saarthi citizen";
    db.exec("BEGIN");
    try {
      db.prepare(
        `INSERT INTO users (id, name, mobile, email, role, is_demo, account_status, created_at, updated_at)
         VALUES (?, ?, ?, ?, 'citizen', 0, 'active', ?, ?)`,
      ).run(userId, name, kind === "mobile" ? target : null, kind === "email" ? target : null, nowIso, nowIso);
      db.prepare(
        `INSERT INTO user_preferences (user_id, locale, ui_mode, text_size, onboarding_mode, proactive_help, updated_at)
         VALUES (?, 'en', 'standard', 'md', 'manual', 1, ?)`,
      ).run(userId, nowIso);
      const answers = {
        fullName: { value: name, status: "known", provenance: "self-reported", updatedAt: nowIso },
        ...(kind === "mobile" ? { mobile: { value: target, status: "known", provenance: "self-reported", updatedAt: nowIso } } : {}),
      };
      db.prepare(
        `INSERT INTO subject_profiles (id, owner_id, relationship, display_name, answers_json, onboarding_json, consent_to_process, is_demo, updated_at)
         VALUES (?, ?, 'self', ?, ?, ?, 0, 0, ?)`,
      ).run(userId, userId, name, JSON.stringify(answers), JSON.stringify({ currentQuestionId: null, completedAt: null, mode: "manual" }), nowIso);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
    user = {
      id: userId,
      name,
      ...(kind === "mobile" ? { mobile: target } : { email: target }),
      role: "citizen",
      isDemo: false,
      createdAt: nowIso,
    };
  } else {
    const row = kind === "mobile"
      ? db.prepare("SELECT * FROM users WHERE mobile = ? AND account_status = 'active'").get(target)
      : db.prepare("SELECT * FROM users WHERE lower(email) = ? AND account_status = 'active'").get(target);
    if (!row) return fail(404, "no_account", "No account found.");
    user = {
      id: String(row.id),
      name: String(row.name),
      ...(row.mobile ? { mobile: String(row.mobile) } : {}),
      ...(row.email ? { email: String(row.email) } : {}),
      role: String(row.role) as Role,
      isDemo: Boolean(row.is_demo),
      createdAt: String(row.created_at),
    };
  }

  db.prepare("DELETE FROM otp_challenges WHERE id = ?").run(challengeId);
  if (purpose === "recover") {
    db.prepare(
      `INSERT INTO recovery_grants (user_id, until_ms) VALUES (?, ?)
       ON CONFLICT(user_id) DO UPDATE SET until_ms = excluded.until_ms`,
    ).run(user.id, now + RECOVERY_GRANT_MS);
  }

  await setSessionCookie(user);
  writeAuditEvent(user.id, "auth.otp_verified", user.id, { purpose, kind });
  return ok({ user, purpose });
}
