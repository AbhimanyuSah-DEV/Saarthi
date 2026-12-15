import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody, checkRateLimit, clientIp } from "@/server/http";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded, hashPasswordScrypt } from "@/server/db/seed-runtime";
import { setSessionCookie, writeAuditEvent } from "@/server/auth/session";
import { getSupabaseAdmin, getSupabaseAnon } from "@/server/supabase";
import { isSupabaseClientConfigured, isSupabaseConfigured } from "@/lib/env";
import type { SessionUser } from "@/lib/types";

const SignupSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(120),
  password: z.string().min(8).max(128).refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Password must contain letters and numbers"),
  confirm: z.string(),
  locale: z.enum(["en", "hi", "mr"]).optional(),
});

export async function POST(req: Request) {
  ensureRuntimeSeeded();
  const rl = checkRateLimit(`signup:${clientIp(req)}`, 10, 15 * 60_000);
  if (!rl.allowed) return fail(429, "rate_limited", "Too many signup attempts. Please wait.", { retryAfterSec: String(rl.retryAfterSec) });

  const parsed = await parseBody(req, SignupSchema);
  if (!parsed.ok) return parsed.response;

  const { name, password, confirm, locale = "en" } = parsed.data;
  const email = parsed.data.email.toLowerCase();
  if (password !== confirm) return fail(400, "password_mismatch", "Passwords do not match.");

  const db = getLocalDb();
  const existing = db.prepare("SELECT id FROM users WHERE lower(email) = ?").get(email);
  if (existing) return fail(409, "account_exists", "An account with this email already exists.");

  let userId = `usr_${crypto.randomBytes(8).toString("hex")}`;

  let supabaseAuthSynced = false;
  // If Supabase is configured, also register user in Supabase Auth (always citizen role; never trust client role)
  if (isSupabaseConfigured()) {
    const supa = getSupabaseAdmin();
    if (supa) {
      const { data, error } = await supa.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name, role: "citizen" },
      });
      if (error && error.message.toLowerCase().includes("already")) {
        return fail(409, "account_exists", "An account with this email already exists.");
      }
      if (data.user) { userId = data.user.id; supabaseAuthSynced = true; }
    }
  } else if (isSupabaseClientConfigured()) {
    const supa = getSupabaseAnon();
    if (supa) {
      const { data, error } = await supa.auth.signUp({
        email,
        password,
        options: { data: { full_name: name, role: "citizen" } },
      });
      if (error && error.message.toLowerCase().includes("already")) {
        return fail(409, "account_exists", "An account with this email already exists.");
      }
      if (data.user) { userId = data.user.id; supabaseAuthSynced = true; }
    }
  }

  const now = new Date().toISOString();
  const { salt, hash } = hashPasswordScrypt(password);

  db.exec("BEGIN");
  try {
    db.prepare(
      `INSERT INTO users (id, name, mobile, email, role, is_demo, password_salt, password_hash, account_status, created_at, updated_at)
       VALUES (?, ?, NULL, ?, 'citizen', 0, ?, ?, 'active', ?, ?)`,
    ).run(userId, name, email, salt, hash, now, now);

    db.prepare(
      `INSERT INTO user_preferences (user_id, locale, ui_mode, text_size, onboarding_mode, proactive_help, updated_at)
       VALUES (?, ?, 'standard', 'md', 'manual', 1, ?)`,
    ).run(userId, locale, now);

    const answers = {
      fullName: { value: name, status: "known", provenance: "self-reported", updatedAt: now },
    };
    db.prepare(
      `INSERT INTO subject_profiles (id, owner_id, relationship, display_name, answers_json, onboarding_json, consent_to_process, is_demo, updated_at)
       VALUES (?, ?, 'self', ?, ?, ?, 0, 0, ?)`,
    ).run(userId, userId, name, JSON.stringify(answers), JSON.stringify({ currentQuestionId: null, completedAt: null, mode: "manual" }), now);

    writeAuditEvent(userId, "auth.signup", userId, { method: "password" });
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const user: SessionUser = { id: userId, name, email, role: "citizen", isDemo: false, createdAt: now };
  await setSessionCookie(user);
  return ok({ user, supabaseAuthSynced }, 201);
}
