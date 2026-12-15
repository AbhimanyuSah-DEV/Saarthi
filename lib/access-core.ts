import type { AccessGrant, GrantScope, SessionUser } from "./types";

/**
 * Consent-scoped access (PRD 4.11). EVERY operator / trusted-family read or write must pass through
 * `hasScope` (or `checkScope` when the reason matters). A grant only counts when it
 *  - exists for exactly this subject + grantee,
 *  - was accepted,
 *  - is NOT revoked,
 *  - is NOT expired at `now`,
 *  - lists the requested scope.
 * The frontend phase keeps this client-side; the real backend enforces the same predicate in RLS.
 */
export const GRANT_SCOPES: GrantScope[] = ["view_profile", "upload_docs", "draft_application", "view_status"];

export type DenyReason = "no_grant" | "not_accepted" | "revoked" | "expired" | "no_scope";
export type ScopeCheck = { ok: true; grant: AccessGrant } | { ok: false; reason: DenyReason };

export type GrantState = "pending" | "active" | "revoked" | "expired";

export function grantState(g: AccessGrant, now: Date = new Date()): GrantState {
  if (g.revokedAt) return "revoked";
  if (new Date(g.expiresAt).getTime() <= now.getTime()) return "expired";
  if (!g.accepted) return "pending";
  return "active";
}

/** Milliseconds left until expiry (0 when over). */
export function msRemaining(g: Pick<AccessGrant, "expiresAt">, now: Date = new Date()): number {
  return Math.max(0, new Date(g.expiresAt).getTime() - now.getTime());
}

/** "2d 4h", "3h 12m", "12m 05s", "0s" (locale neutral so it works in every language). */
export function formatRemaining(ms: number): string {
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m`;
  if (m > 0) return `${m}m ${String(sec).padStart(2, "0")}s`;
  return `${sec}s`;
}

/** Pure check against an explicit grant list (unit-tested). */
export function checkScope(grants: AccessGrant[], subjectId: string, granteeId: string, scope: GrantScope, now: Date = new Date()): ScopeCheck {
  if (!subjectId || !granteeId) return { ok: false, reason: "no_grant" };
  const mine = grants.filter((g) => g.subjectId === subjectId && g.granteeId === granteeId);
  if (mine.length === 0) return { ok: false, reason: "no_grant" };
  let best: DenyReason = "no_scope";
  for (const g of mine) {
    if (!g.accepted) { best = "not_accepted"; continue; }
    if (g.revokedAt) { best = "revoked"; continue; }
    if (new Date(g.expiresAt).getTime() <= now.getTime()) { best = "expired"; continue; }
    if (!g.scopes.includes(scope)) continue;
    return { ok: true, grant: g };
  }
  return { ok: false, reason: best };
}

export const hasScopeIn = (grants: AccessGrant[], subjectId: string, granteeId: string, scope: GrantScope, now: Date = new Date()) =>
  checkScope(grants, subjectId, granteeId, scope, now).ok;

/** Same as `hasScope` but pinned to one grant id (deep links `/operator/session/[grantId]`). */
export function checkGrantScope(grants: AccessGrant[], grantId: string, granteeId: string, scope: GrantScope, now: Date = new Date()): ScopeCheck {
  const g = grants.find((x) => x.id === grantId);
  if (!g || g.granteeId !== granteeId) return { ok: false, reason: "no_grant" };
  return checkScope([g], g.subjectId, granteeId, scope, now);
}

/** Why a whole grant is unusable (null = usable now). Drives the "access ended" state. */
export function grantDenyReason(g: AccessGrant | undefined, granteeId: string, now: Date = new Date()): DenyReason | null {
  if (!g || g.granteeId !== granteeId) return "no_grant";
  if (!g.accepted) return "not_accepted";
  if (g.revokedAt) return "revoked";
  if (new Date(g.expiresAt).getTime() <= now.getTime()) return "expired";
  return null;
}

/* ---------------- invitation codes (NOT Aadhaar) ---------------- */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no 0/O/1/I/L to avoid mistakes when read aloud
export function makeInviteCode(): string {
  const out: string[] = [];
  while (out.length < 8) {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    for (const b of bytes) {
      if (b < 248 && out.length < 8) out.push(ALPHABET[b % ALPHABET.length]); // 248 = 8 * 31: unbiased
    }
  }
  return `SAR-${out.slice(0, 4).join("")}-${out.slice(4).join("")}`;
}
export const normalizeCode = (raw: string): string => {
  const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const body = c.startsWith("SAR") ? c.slice(3) : c;
  return body.length === 8 ? `SAR-${body.slice(0, 4)}-${body.slice(4)}` : raw.trim().toUpperCase();
};
export const isInviteCodeShape = (raw: string) => /^SAR-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(normalizeCode(raw));

/* ---------------- verified contact matching ---------------- */
/** Digits of a mobile (last 10) or lower-case e-mail; "" when it is neither. */
export function normalizeContact(raw: string): string {
  const v = raw.trim();
  if (v.includes("@")) return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v.toLowerCase() : "";
  const digits = v.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : "";
}
export const contactMatches = (contact: string | undefined, user: Pick<SessionUser, "mobile" | "email">): boolean => {
  if (!contact) return false;
  return normalizeContact(user.mobile ?? "") === contact || normalizeContact(user.email ?? "") === contact;
};
/** Masked display of a contact: 90XXXXXX03 / p***@demo.example. Never show full contacts in lists. */
export function maskContact(contact: string): string {
  if (contact.includes("@")) { const [n, d] = contact.split("@"); return `${n.slice(0, 1)}***@${d}`; }
  return contact.length >= 10 ? `${contact.slice(0, 2)}XXXXXX${contact.slice(-2)}` : contact;
}

/** Duration presets (hours). */
export const DURATION_OPTIONS = [1, 4, 24, 72, 168] as const;
export type DurationHours = (typeof DURATION_OPTIONS)[number];
