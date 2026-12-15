"use client";
import { DEMO_USERS, getDemoUser, type DemoUser } from "@/data/demo-users";
import { seedDemoPersona } from "@/lib/demo";
import { ROUTES, safeNext } from "@/lib/routes";
import { hashString, nowIso, sleep, uid } from "@/lib/utils";
import type { Role, SessionUser } from "@/lib/types";
import { STORAGE_PREFIX } from "@/store/persist";
import { useProfile } from "@/store/profile";
import { useSession } from "@/store/session";
import { logAudit } from "@/store/analytics";
import { apiJson, canCallApi } from "./api-client";
import { hydrateFromServer } from "./sync";

/**
 * MOCK authentication service (frontend phase). Same async surface a real backend (Supabase Auth) would expose.
 *
 * What is enforced here (PRD 4.2): OTP expiry, attempt cap, resend cooldown, send-rate limit, password-attempt
 * lockout, role checks and a session that is just a `SessionUser` (no token of any kind lives in the browser).
 *
 * SECURITY NOTES for reviewers
 * - No SMS / e-mail provider is connected, so the one-time code is the fixed DEMO_OTP. The UI says so loudly.
 *   We still store only a salted hash of the issued code, never the code itself.
 * - We NEVER store passwords. For the mock e-mail + password path only `{ salt, hash }` is kept, where
 *   hash = hashString(`${salt}:${password}`). hashString (cyrb53) is NOT a password hash; the real backend uses
 *   argon2/bcrypt behind httpOnly cookies. Demo accounts ship with precomputed salted hashes (data/demo-users.ts).
 * - Real session tokens must be httpOnly cookies, never localStorage (PRD 6.1).
 * - Messages for "no account" are specific for demo usability; a real backend must answer generically.
 */

/* ------------------------------- constants ------------------------------- */
export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_SEND_LIMIT = 3;
export const OTP_SEND_WINDOW_MS = 15 * 60 * 1000;
export const PASSWORD_MAX_FAILS = 5;
export const PASSWORD_LOCK_MS = 15 * 60 * 1000;
export const RECOVERY_GRANT_MS = 10 * 60 * 1000;
/** Fixed demo code: no SMS provider is connected. */
export const DEMO_OTP = "123456";
const LATENCY = 550;

/* --------------------------------- types --------------------------------- */
export type OtpPurpose = "signup" | "login" | "recover";
export type TargetKind = "mobile" | "email";
export type AuthErrorCode =
  | "invalid_name" | "invalid_mobile" | "invalid_email" | "weak_password" | "password_mismatch" | "invalid_code_format"
  | "account_exists" | "no_account" | "cooldown" | "rate_limited" | "no_challenge" | "expired" | "wrong_code"
  | "too_many_attempts" | "bad_credentials" | "locked" | "not_allowed" | "unknown_demo";
export type AuthResult<T> = { ok: true; data: T } | { ok: false; code: AuthErrorCode; retryAfterSec?: number; attemptsLeft?: number };

export interface PendingOtp {
  id: string;
  purpose: OtpPurpose;
  kind: TargetKind;
  maskedTarget: string;
  /** epoch ms */
  expiresAt: number;
  resendAt: number;
  attemptsLeft: number;
  sendsLeft: number;
  locked: boolean;
}
export interface OtpRequest { purpose: OtpPurpose; kind: TargetKind; value: string; name?: string }
export interface SignInData { user: SessionUser; purpose: OtpPurpose | "password" | "demo"; next: string }

interface StoredChallenge {
  id: string; purpose: OtpPurpose; kind: TargetKind; target: string; name?: string;
  salt: string; codeHash: string; issuedAt: number; expiresAt: number; resendAt: number; attempts: number; locked: boolean;
}
interface StoredAccount { user: SessionUser; passwordSalt?: string; passwordHash?: string }
interface Flow {
  challenge: StoredChallenge | null;
  sends: Record<string, number[]>;
  pwFails: Record<string, { count: number; lockedUntil: number }>;
  recovery: { userId: string; until: number } | null;
}

/* ------------------------------ persistence ------------------------------ */
const FLOW_KEY = `${STORAGE_PREFIX}auth-flow`;
const ACCOUNTS_KEY = `${STORAGE_PREFIX}auth-accounts`;
let memFlow: Flow = { challenge: null, sends: {}, pwFails: {}, recovery: null };
let memAccounts: StoredAccount[] = [];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch { return fallback; }
}
function writeJson(key: string, value: unknown): void {
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode / quota: fall back to memory */ }
}
const readFlow = (): Flow => ({ ...memFlow, ...readJson<Partial<Flow>>(FLOW_KEY, memFlow) });
const flowListeners = new Set<() => void>();
const writeFlow = (f: Flow) => { memFlow = f; writeJson(FLOW_KEY, f); flowListeners.forEach((l) => l()); };
/** For useSyncExternalStore: re-render when the pending OTP changes (also across tabs). */
export function subscribeAuthFlow(cb: () => void): () => void {
  flowListeners.add(cb);
  const onStorage = (e: StorageEvent) => { if (e.key === FLOW_KEY || e.key === null) cb(); };
  window.addEventListener("storage", onStorage);
  return () => { flowListeners.delete(cb); window.removeEventListener("storage", onStorage); };
}
const readAccounts = (): StoredAccount[] => readJson<StoredAccount[]>(ACCOUNTS_KEY, memAccounts);
const writeAccounts = (a: StoredAccount[]) => { memAccounts = a; writeJson(ACCOUNTS_KEY, a); };

/* ------------------------------- validators ------------------------------- */
export const normalizeMobile = (v: string): string => v.replace(/[\s-]/g, "").replace(/^\+?91/, "").replace(/^0+/, "");
export const normalizeEmail = (v: string): string => v.trim().toLowerCase();
export const isValidMobile = (v: string): boolean => /^[6-9]\d{9}$/.test(normalizeMobile(v));
export const isValidEmail = (v: string): boolean => /^[^\s@]{1,64}@[^\s@]+\.[^\s@]{2,}$/.test(normalizeEmail(v)) && v.length <= 120;
export const isValidName = (v: string): boolean => v.trim().length >= 2 && v.trim().length <= 80;
export const isStrongEnough = (pw: string): boolean => pw.length >= 8 && /[A-Za-z]/.test(pw) && /\d/.test(pw);
const normalizeTarget = (kind: TargetKind, v: string) => (kind === "mobile" ? normalizeMobile(v) : normalizeEmail(v));

export function maskTarget(kind: TargetKind, value: string): string {
  const v = normalizeTarget(kind, value);
  if (kind === "mobile") return `+91 ${"•".repeat(Math.max(0, v.length - 4))}${v.slice(-4)}`;
  const [local = "", domain = ""] = v.split("@");
  return `${local.slice(0, 1)}•••@${domain}`;
}

/* --------------------------------- lookup --------------------------------- */
interface Found { user: SessionUser; passwordSalt?: string; passwordHash?: string; demo?: DemoUser }
function findAccount(kind: TargetKind, value: string): Found | null {
  const v = normalizeTarget(kind, value);
  const demo = DEMO_USERS.find((d) => (kind === "mobile" ? d.user.mobile === v : d.user.email === v));
  if (demo) return { user: demo.user, passwordSalt: demo.passwordSalt, passwordHash: demo.passwordHash, demo };
  const acc = readAccounts().find((a) => (kind === "mobile" ? a.user.mobile === v : a.user.email === v));
  return acc ?? null;
}
const hashPassword = (salt: string, pw: string) => hashString(`${salt}:${pw}`);

/* ---------------------------------- roles ---------------------------------- */
export const hasRole = (user: SessionUser | null | undefined, ...roles: Role[]): boolean => !!user && roles.includes(user.role);
export const isStaff = (user: SessionUser | null | undefined): boolean => hasRole(user, "operator", "admin", "officer");
export const isOnboarded = (userId: string): boolean => !!useProfile.getState().subjects[userId]?.onboarding.completedAt;

const PUBLIC_PREFIXES = ["/schemes", "/how-it-works", "/impact", "/support"];
const AUTH_PATHS = ["/login", "/signup", "/verify", "/recover", "/language", "/start"];
const under = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}/`) || path.startsWith(`${prefix}?`);

/** Where each role lands after signing in. */
export function homePathFor(user: SessionUser): string {
  if (user.role === "operator") return ROUTES.operator;
  if (user.role === "admin" || user.role === "officer") return ROUTES.admin;
  return isOnboarded(user.id) ? ROUTES.dashboard : ROUTES.start;
}

/** Role-based post-login redirect. `?next=` is honoured only when it is same-origin AND permitted for the role. */
export function postLoginPath(user: SessionUser, next?: string | null): string {
  const home = homePathFor(user);
  const target = safeNext(next, "");
  if (!target || target === "/" || AUTH_PATHS.some((p) => under(target, p))) return home;
  const isPublic = PUBLIC_PREFIXES.some((p) => under(target, p));
  if (user.role === "operator") return under(target, "/operator") || isPublic ? target : home;
  if (user.role === "admin" || user.role === "officer") return under(target, "/admin") || isPublic ? target : home;
  if (under(target, "/admin") || under(target, "/operator")) return home;
  if (!isOnboarded(user.id) && !isPublic) return home;
  return target;
}

/* ------------------------------ session helpers ------------------------------ */
function startSession(user: SessionUser): void {
  if (user.role === "citizen") {
    const demo = getDemoUser(user.id);
    if (demo) seedDemoPersona(user.id);
    else useProfile.getState().ensureSelf(user);
    useProfile.getState().setActive(user.id);
  } else {
    const demo = getDemoUser(user.id);
    if (demo) useSession.getState().setLocale(demo.locale);
  }
  useSession.getState().login(user);
  logAudit({ actorId: user.id, action: "auth.login", meta: { role: user.role, demo: user.isDemo } });
}

export async function logout(): Promise<void> {
  const user = useSession.getState().user;
  if (canCallApi()) {
    await apiJson("/api/auth/logout", { method: "POST" });
  } else {
    await sleep(150);
  }
  if (user) logAudit({ actorId: user.id, action: "auth.logout" });
  useSession.getState().logout();
}

/* ----------------------------------- OTP ----------------------------------- */
const toPending = (c: StoredChallenge, f: Flow, now = Date.now()): PendingOtp => ({
  id: c.id, purpose: c.purpose, kind: c.kind, maskedTarget: maskTarget(c.kind, c.target),
  expiresAt: c.expiresAt, resendAt: c.resendAt, attemptsLeft: Math.max(0, OTP_MAX_ATTEMPTS - c.attempts),
  sendsLeft: sendsLeft(f, c.kind, c.target, now), locked: c.locked,
});
function recentSends(f: Flow, kind: TargetKind, target: string, now: number): number[] {
  return (f.sends[`${kind}:${target}`] ?? []).filter((t) => now - t < OTP_SEND_WINDOW_MS);
}
const sendsLeft = (f: Flow, kind: TargetKind, target: string, now: number) => Math.max(0, OTP_SEND_LIMIT - recentSends(f, kind, target, now).length);

/** The OTP currently awaiting verification on this device (survives refresh), or null. Synchronous read. */
export function getPendingOtp(): PendingOtp | null {
  const f = readFlow();
  return f.challenge ? toPending(f.challenge, f) : null;
}
/** Stable string snapshot of the pending OTP (JSON) for useSyncExternalStore; "" when none. */
export function getPendingSnapshot(): string {
  const p = getPendingOtp();
  return p ? JSON.stringify(p) : "";
}
export function cancelPendingOtp(): void { writeFlow({ ...readFlow(), challenge: null }); }

function issueChallenge(req: OtpRequest, f: Flow, now: number): { flow: Flow; pending: PendingOtp } {
  const target = normalizeTarget(req.kind, req.value);
  const key = `${req.kind}:${target}`;
  const salt = uid("otp");
  const challenge: StoredChallenge = {
    id: uid("ch"), purpose: req.purpose, kind: req.kind, target, name: req.name?.trim(), salt,
    codeHash: hashString(`${salt}:${DEMO_OTP}`), issuedAt: now, expiresAt: now + OTP_TTL_MS, resendAt: now + OTP_RESEND_COOLDOWN_MS, attempts: 0, locked: false,
  };
  const flow: Flow = { ...f, challenge, sends: { ...f.sends, [key]: [...recentSends(f, req.kind, target, now), now] } };
  return { flow, pending: toPending(challenge, flow, now) };
}

function throttle(f: Flow, kind: TargetKind, target: string, now: number): AuthResult<never> | null {
  const sends = recentSends(f, kind, target, now);
  const last = sends[sends.length - 1];
  if (last !== undefined && now - last < OTP_RESEND_COOLDOWN_MS) {
    return { ok: false, code: "cooldown", retryAfterSec: Math.ceil((OTP_RESEND_COOLDOWN_MS - (now - last)) / 1000) };
  }
  if (sends.length >= OTP_SEND_LIMIT) {
    return { ok: false, code: "rate_limited", retryAfterSec: Math.ceil((sends[0] + OTP_SEND_WINDOW_MS - now) / 1000) };
  }
  return null;
}

function validateRequest(req: OtpRequest): AuthErrorCode | null {
  if (req.purpose === "signup" && !isValidName(req.name ?? "")) return "invalid_name";
  if (req.kind === "mobile" && !isValidMobile(req.value)) return "invalid_mobile";
  if (req.kind === "email" && !isValidEmail(req.value)) return "invalid_email";
  const exists = findAccount(req.kind, req.value);
  if (req.purpose === "signup" && exists) return "account_exists";
  if (req.purpose !== "signup" && !exists) return "no_account";
  return null;
}

/** Sends (simulates) an OTP. Enforces cooldown + 3 sends / 15 min per target. */
export async function requestOtp(req: OtpRequest): Promise<AuthResult<PendingOtp>> {
  if (canCallApi()) {
    const res = await apiJson<{ challenge: PendingOtp }>("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify(req),
    });
    if (res.ok) {
      const f = readFlow();
      const target = normalizeTarget(req.kind, req.value);
      const challenge: StoredChallenge = {
        id: res.data.challenge.id,
        purpose: req.purpose,
        kind: req.kind,
        target,
        name: req.name?.trim(),
        salt: "srv",
        codeHash: "srv",
        issuedAt: Date.now(),
        expiresAt: res.data.challenge.expiresAt,
        resendAt: res.data.challenge.resendAt,
        attempts: 0,
        locked: false,
      };
      writeFlow({ ...f, challenge });
      return { ok: true, data: res.data.challenge };
    }
    const errCode = res.error.code as AuthErrorCode;
    return {
      ok: false,
      code: errCode,
      ...(res.error.details?.retryAfterSec ? { retryAfterSec: Number(res.error.details.retryAfterSec) } : {}),
    };
  }
  await sleep(LATENCY);
  const bad = validateRequest(req);
  if (bad) return { ok: false, code: bad };
  const now = Date.now();
  const f = readFlow();
  const blocked = throttle(f, req.kind, normalizeTarget(req.kind, req.value), now);
  if (blocked) return blocked;
  const { flow, pending } = issueChallenge(req, f, now);
  writeFlow(flow);
  return { ok: true, data: pending };
}

/** Re-sends to the same target (same purpose). Counts toward the send-rate limit. */
export async function resendOtp(): Promise<AuthResult<PendingOtp>> {
  const c = readFlow().challenge;
  if (!c) return { ok: false, code: "no_challenge" };
  return requestOtp({ purpose: c.purpose, kind: c.kind, value: c.target, name: c.name });
}

/** Checks the code. Wrong codes burn attempts (cap 5), expired/locked challenges need a new OTP. Signs the user in on success. */
export async function verifyOtp(code: string): Promise<AuthResult<SignInData>> {
  const clean = code.replace(/\s/g, "");
  if (!new RegExp(`^\\d{${OTP_LENGTH}}$`).test(clean)) return { ok: false, code: "invalid_code_format" };
  const f = readFlow();
  const c = f.challenge;
  if (canCallApi() && c) {
    const res = await apiJson<{ user: SessionUser; purpose: OtpPurpose }>("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ challengeId: c.id, code: clean }),
    });
    if (res.ok) {
      const recovery = c.purpose === "recover" ? { userId: res.data.user.id, until: Date.now() + RECOVERY_GRANT_MS } : f.recovery;
      writeFlow({ ...f, challenge: null, recovery });
      startSession(res.data.user);
      await hydrateFromServer();
      return { ok: true, data: { user: res.data.user, purpose: res.data.purpose, next: homePathFor(res.data.user) } };
    }
    const errCode = res.error.code as AuthErrorCode;
    if (errCode === "wrong_code" && res.error.details?.attemptsLeft) {
      const left = Number(res.error.details.attemptsLeft);
      writeFlow({ ...f, challenge: { ...c, attempts: OTP_MAX_ATTEMPTS - left } });
      return { ok: false, code: "wrong_code", attemptsLeft: left };
    }
    if (errCode === "too_many_attempts") {
      writeFlow({ ...f, challenge: { ...c, attempts: OTP_MAX_ATTEMPTS, locked: true } });
    }
    return { ok: false, code: errCode };
  }
  await sleep(LATENCY);
  const now = Date.now();
  if (!c) return { ok: false, code: "no_challenge" };
  if (c.locked || c.attempts >= OTP_MAX_ATTEMPTS) return { ok: false, code: "too_many_attempts", attemptsLeft: 0 };
  if (now > c.expiresAt) return { ok: false, code: "expired" };
  if (hashString(`${c.salt}:${clean}`) !== c.codeHash) {
    const attempts = c.attempts + 1;
    const locked = attempts >= OTP_MAX_ATTEMPTS;
    writeFlow({ ...f, challenge: { ...c, attempts, locked } });
    return locked ? { ok: false, code: "too_many_attempts", attemptsLeft: 0 } : { ok: false, code: "wrong_code", attemptsLeft: OTP_MAX_ATTEMPTS - attempts };
  }
  // success: single-use challenge
  let user: SessionUser | null = null;
  if (c.purpose === "signup") {
    if (findAccount(c.kind, c.target)) return { ok: false, code: "account_exists" };
    user = {
      id: uid("usr"), name: c.name || "Saarthi user", role: "citizen", isDemo: false, createdAt: nowIso(),
      ...(c.kind === "mobile" ? { mobile: c.target } : { email: c.target }),
    };
    writeAccounts([...readAccounts(), { user }]);
  } else {
    user = findAccount(c.kind, c.target)?.user ?? null;
    if (!user) return { ok: false, code: "no_account" };
  }
  const recovery = c.purpose === "recover" ? { userId: user.id, until: now + RECOVERY_GRANT_MS } : f.recovery;
  writeFlow({ ...f, challenge: null, recovery });
  startSession(user);
  return { ok: true, data: { user, purpose: c.purpose, next: homePathFor(user) } };
}

/* --------------------------- e-mail + password --------------------------- */
export async function signupWithPassword(input: { name: string; email: string; password: string; confirm: string }): Promise<AuthResult<SignInData>> {
  if (!isValidName(input.name)) return { ok: false, code: "invalid_name" };
  if (!isValidEmail(input.email)) return { ok: false, code: "invalid_email" };
  if (!isStrongEnough(input.password)) return { ok: false, code: "weak_password" };
  if (input.password !== input.confirm) return { ok: false, code: "password_mismatch" };
  if (canCallApi()) {
    const res = await apiJson<{ user: SessionUser }>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify({ ...input, locale: useSession.getState().locale }),
    });
    if (res.ok) {
      startSession(res.data.user);
      await hydrateFromServer();
      return { ok: true, data: { user: res.data.user, purpose: "password", next: homePathFor(res.data.user) } };
    }
    return { ok: false, code: res.error.code as AuthErrorCode };
  }
  await sleep(LATENCY);
  if (findAccount("email", input.email)) return { ok: false, code: "account_exists" };
  const salt = uid("pw");
  const user: SessionUser = { id: uid("usr"), name: input.name.trim(), email: normalizeEmail(input.email), role: "citizen", isDemo: false, createdAt: nowIso() };
  writeAccounts([...readAccounts(), { user, passwordSalt: salt, passwordHash: hashPassword(salt, input.password) }]);
  startSession(user);
  return { ok: true, data: { user, purpose: "password", next: homePathFor(user) } };
}

export async function loginWithPassword(email: string, password: string): Promise<AuthResult<SignInData>> {
  if (!isValidEmail(email)) return { ok: false, code: "invalid_email" };
  if (canCallApi()) {
    const res = await apiJson<{ user: SessionUser }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      startSession(res.data.user);
      await hydrateFromServer();
      return { ok: true, data: { user: res.data.user, purpose: "password", next: homePathFor(res.data.user) } };
    }
    return {
      ok: false,
      code: res.error.code as AuthErrorCode,
      ...(res.error.details?.retryAfterSec ? { retryAfterSec: Number(res.error.details.retryAfterSec) } : {}),
      ...(res.error.details?.attemptsLeft ? { attemptsLeft: Number(res.error.details.attemptsLeft) } : {}),
    };
  }
  await sleep(LATENCY);
  const key = normalizeEmail(email);
  const now = Date.now();
  const f = readFlow();
  const fail = f.pwFails[key];
  if (fail && fail.lockedUntil > now) return { ok: false, code: "locked", retryAfterSec: Math.ceil((fail.lockedUntil - now) / 1000) };
  const acc = findAccount("email", key);
  const good = !!acc?.passwordSalt && acc.passwordHash === hashPassword(acc.passwordSalt, password);
  if (!acc || !good) {
    const lockExpired = !!fail && fail.lockedUntil !== 0 && fail.lockedUntil <= now;
    const count = (lockExpired ? 0 : fail?.count ?? 0) + 1;
    const lockedUntil = count >= PASSWORD_MAX_FAILS ? now + PASSWORD_LOCK_MS : 0;
    writeFlow({ ...f, pwFails: { ...f.pwFails, [key]: { count, lockedUntil } } });
    if (lockedUntil) return { ok: false, code: "locked", retryAfterSec: Math.ceil(PASSWORD_LOCK_MS / 1000) };
    return { ok: false, code: "bad_credentials", attemptsLeft: PASSWORD_MAX_FAILS - count };
  }
  const { [key]: _gone, ...rest } = f.pwFails;
  void _gone;
  writeFlow({ ...f, pwFails: rest });
  startSession(acc.user);
  return { ok: true, data: { user: acc.user, purpose: "password", next: homePathFor(acc.user) } };
}

/** After a successful "recover" OTP the user may set a new password for 10 minutes. */
export function hasRecoveryGrant(): boolean {
  const f = readFlow();
  const user = useSession.getState().user;
  return !!f.recovery && !!user && f.recovery.userId === user.id && f.recovery.until > Date.now();
}
export function hasPasswordLogin(userId: string): boolean {
  return readAccounts().some((a) => a.user.id === userId && !!a.passwordHash);
}
export function canSetPassword(): boolean {
  const user = useSession.getState().user;
  return !!user && !user.isDemo;
}
export async function resetPassword(newPassword: string, confirm: string): Promise<AuthResult<true>> {
  await sleep(LATENCY);
  const user = useSession.getState().user;
  if (!user || !hasRecoveryGrant() || user.isDemo) return { ok: false, code: "not_allowed" };
  if (!isStrongEnough(newPassword)) return { ok: false, code: "weak_password" };
  if (newPassword !== confirm) return { ok: false, code: "password_mismatch" };
  const salt = uid("pw");
  writeAccounts(readAccounts().map((a) => (a.user.id === user.id ? { ...a, passwordSalt: salt, passwordHash: hashPassword(salt, newPassword) } : a)));
  const f = readFlow();
  writeFlow({ ...f, recovery: null, pwFails: {} });
  logAudit({ actorId: user.id, action: "auth.password_reset" });
  return { ok: true, data: true };
}

/* ---------------------------------- demo ---------------------------------- */
export async function loginDemo(id: string): Promise<AuthResult<SignInData>> {
  if (canCallApi()) {
    const res = await apiJson<{ user: SessionUser; locale: string }>("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({ demoId: id }),
    });
    if (!res.ok) return { ok: false, code: res.error.code as AuthErrorCode };
    startSession(res.data.user);
    await hydrateFromServer();
    return { ok: true, data: { user: res.data.user, purpose: "demo", next: homePathFor(res.data.user) } };
  }
  await sleep(350);
  const demo = getDemoUser(id);
  if (!demo) return { ok: false, code: "unknown_demo" };
  startSession(demo.user);
  return { ok: true, data: { user: demo.user, purpose: "demo", next: homePathFor(demo.user) } };
}
export const listDemoUsers = (): DemoUser[] => DEMO_USERS;
