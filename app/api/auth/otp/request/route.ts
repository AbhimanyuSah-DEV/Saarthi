import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";
import { hashString } from "@/lib/utils";
import { getServerEnv } from "@/lib/env";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
const OTP_SEND_LIMIT = 3;
const OTP_SEND_WINDOW_MS = 15 * 60 * 1000;
const DEMO_OTP = "123456";

const RequestOtpSchema = z.object({
  purpose: z.enum(["signup", "login", "recover"]),
  kind: z.enum(["mobile", "email"]),
  value: z.string().trim().min(3).max(120),
  name: z.string().trim().max(80).optional(),
});

const normMobile = (v: string) => v.replace(/[\s-]/g, "").replace(/^\+?91/, "").replace(/^0+/, "");
const normEmail = (v: string) => v.trim().toLowerCase();

function maskTarget(kind: "mobile" | "email", target: string): string {
  if (kind === "mobile") return `+91 ${"•".repeat(Math.max(0, target.length - 4))}${target.slice(-4)}`;
  const [local = "", domain = ""] = target.split("@");
  return `${local.slice(0, 1)}•••@${domain}`;
}

export async function POST(req: Request) {
  ensureRuntimeSeeded();
  const parsed = await parseBody(req, RequestOtpSchema);
  if (!parsed.ok) return parsed.response;

  const { purpose, kind, name } = parsed.data;
  const target = kind === "mobile" ? normMobile(parsed.data.value) : normEmail(parsed.data.value);

  if (purpose === "signup" && (!name || name.trim().length < 2)) {
    return fail(400, "invalid_name", "Please enter a valid full name.");
  }
  if (kind === "mobile" && !/^[6-9]\d{9}$/.test(target)) {
    return fail(400, "invalid_mobile", "Enter a valid 10-digit Indian mobile number.");
  }
  if (kind === "email" && !/^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(target)) {
    return fail(400, "invalid_email", "Enter a valid email address.");
  }

  const db = getLocalDb();
  const existing = kind === "mobile"
    ? db.prepare("SELECT id FROM users WHERE mobile = ? AND account_status = 'active'").get(target)
    : db.prepare("SELECT id FROM users WHERE lower(email) = ? AND account_status = 'active'").get(target);

  if (purpose === "signup" && existing) {
    return fail(409, "account_exists", "An account with this contact already exists.");
  }
  if (purpose !== "signup" && !existing) {
    return fail(404, "no_account", "No account found for this contact.");
  }

  const now = Date.now();
  const targetKey = `${kind}:${target}`;
  const recent = db
    .prepare("SELECT sent_at FROM otp_sends WHERE target_key = ? AND sent_at > ? ORDER BY sent_at ASC")
    .all(targetKey, now - OTP_SEND_WINDOW_MS)
    .map((r) => Number(r.sent_at));

  const last = recent[recent.length - 1];
  if (last !== undefined && now - last < OTP_RESEND_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - last)) / 1000);
    return fail(429, "cooldown", "Please wait before requesting another code.", { retryAfterSec: String(retryAfterSec) });
  }
  if (recent.length >= OTP_SEND_LIMIT) {
    const retryAfterSec = Math.ceil((recent[0] + OTP_SEND_WINDOW_MS - now) / 1000);
    return fail(429, "rate_limited", "Too many OTP requests. Try again later.", { retryAfterSec: String(retryAfterSec) });
  }

  const env = getServerEnv();
  const smsConfigured = Boolean(env.SMS_API_KEY);
  const emailConfigured = Boolean(env.RESEND_API_KEY);
  const externalConfigured = kind === "mobile" ? smsConfigured : emailConfigured;

  const id = `ch_${crypto.randomBytes(8).toString("hex")}`;
  const salt = `otp_${crypto.randomBytes(6).toString("hex")}`;
  const codeHash = hashString(`${salt}:${DEMO_OTP}`);
  const expiresAt = now + OTP_TTL_MS;
  const resendAt = now + OTP_RESEND_COOLDOWN_MS;

  db.prepare(
    `INSERT INTO otp_challenges (id, purpose, kind, target, name, salt, code_hash, issued_at, expires_at, resend_at, attempts, locked)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
  ).run(id, purpose, kind, target, name?.trim() ?? null, salt, codeHash, now, expiresAt, resendAt);

  db.prepare("INSERT INTO otp_sends (target_key, sent_at) VALUES (?, ?)").run(targetKey, now);

  return ok({
    challenge: {
      id,
      purpose,
      kind,
      maskedTarget: maskTarget(kind, target),
      expiresAt,
      resendAt,
      attemptsLeft: OTP_MAX_ATTEMPTS,
      sendsLeft: Math.max(0, OTP_SEND_LIMIT - (recent.length + 1)),
      locked: false,
    },
    deliveryMode: externalConfigured ? "provider" : "demo_on_screen",
    providerConfigured: externalConfigured,
    ...(externalConfigured ? {} : { demoCodeHint: DEMO_OTP, notice: "No external SMS/email OTP provider is configured; use demo code 123456." }),
  });
}
