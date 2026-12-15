import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { GrantScope, Role, SessionUser } from "@/lib/types";
import { getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";
import { getSupabaseForToken } from "@/server/supabase";
import { checkGrantScope } from "@/lib/access";
import type { AccessGrant } from "@/lib/types";

export const SESSION_COOKIE = "saarthi_session";
const SESSION_TTL_SEC = 60 * 60 * 24 * 7; // 7 days

function getSessionSecret(): string {
  const env = getServerEnv();
  if (env.SAARTHI_SESSION_SECRET && env.SAARTHI_SESSION_SECRET.length >= 16) {
    return env.SAARTHI_SESSION_SECRET;
  }
  const g = globalThis as unknown as { __saarthiSessionSecret?: string };
  if (!g.__saarthiSessionSecret) {
    g.__saarthiSessionSecret = crypto.createHash("sha256").update(`saarthi-dev-cookie:${process.cwd()}`).digest("hex");
  }
  return g.__saarthiSessionSecret;
}

export interface SessionTokenPayload {
  sub: string;
  role: Role;
  isDemo: boolean;
  exp: number;
}

export function signSessionToken(user: Pick<SessionUser, "id" | "role" | "isDemo">): string {
  const payload: SessionTokenPayload = {
    sub: user.id,
    role: user.role,
    isDemo: user.isDemo,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SEC,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionTokenPayload | null {
  if (!token || !token.includes(".")) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = crypto.createHmac("sha256", getSessionSecret()).update(body).digest("base64url");
  try {
    const a = Buffer.from(sig, "utf8");
    const b = Buffer.from(expected, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionTokenPayload;
    if (!payload.sub || !payload.role || typeof payload.exp !== "number") return null;
    if (Math.floor(Date.now() / 1000) > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSessionCookie(user: Pick<SessionUser, "id" | "role" | "isDemo">): Promise<void> {
  const cookieStore = await cookies();
  const token = signSessionToken(user);
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: SESSION_TTL_SEC,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

export function getUserByIdFromDb(userId: string): SessionUser | null {
  ensureRuntimeSeeded();
  const db = getLocalDb();
  const row = db
    .prepare("SELECT id, name, mobile, email, role, is_demo, account_status, created_at FROM users WHERE id = ? AND account_status = 'active'")
    .get(userId);
  if (!row) return null;
  return {
    id: String(row.id),
    name: String(row.name),
    ...(row.mobile ? { mobile: String(row.mobile) } : {}),
    ...(row.email ? { email: String(row.email) } : {}),
    role: String(row.role) as Role,
    isDemo: Boolean(row.is_demo),
    createdAt: String(row.created_at),
  };
}

/**
 * Derives authenticated actor strictly from server-verified httpOnly cookie or Supabase JWT.
 * Never trusts client-supplied userId or role headers/bodies.
 */
export async function getAuthenticatedUser(req?: Request): Promise<SessionUser | null> {
  ensureRuntimeSeeded();

  // 1. Check Bearer token when Supabase Auth is active
  if (req && isSupabaseConfigured()) {
    const authz = req.headers.get("authorization");
    if (authz?.startsWith("Bearer ")) {
      const jwt = authz.slice(7).trim();
      const supa = getSupabaseForToken(jwt);
      if (supa) {
        const { data } = await supa.auth.getUser(jwt);
        if (data.user) {
          const fromDb = getUserByIdFromDb(data.user.id);
          if (fromDb) return fromDb;
        }
      }
    }
  }

  // 2. Check signed httpOnly session cookie
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE)?.value;
  const payload = verifySessionToken(raw);
  if (!payload) return null;
  return getUserByIdFromDb(payload.sub);
}

export function listGrantsFromDb(): AccessGrant[] {
  ensureRuntimeSeeded();
  const db = getLocalDb();
  const rows = db.prepare("SELECT * FROM access_grants ORDER BY created_at DESC").all();
  return rows.map((r) => ({
    id: String(r.id),
    subjectId: String(r.subject_id),
    grantorId: String(r.grantor_id),
    granteeId: String(r.grantee_id ?? ""),
    granteeKind: String(r.grantee_kind) as "operator" | "family",
    granteeLabel: String(r.grantee_label),
    ...(r.grantee_contact ? { granteeContact: String(r.grantee_contact) } : {}),
    scopes: JSON.parse(String(r.scopes_json)) as GrantScope[],
    purpose: String(r.purpose),
    ...(r.invite_code ? { inviteCode: String(r.invite_code) } : {}),
    notifyScopes: Boolean(r.notify_scopes),
    accepted: Boolean(r.accepted),
    acceptedAt: r.accepted_at ? String(r.accepted_at) : null,
    expiresAt: String(r.expires_at),
    revokedAt: r.revoked_at ? String(r.revoked_at) : null,
    createdAt: String(r.created_at),
  }));
}

/**
 * Authorizes access to a subjectId: either the actor owns the subject profile,
 * OR holds an accepted, unexpired, unrevoked AccessGrant covering `requiredScope`.
 */
export function authorizeSubject(
  actor: SessionUser,
  subjectId: string,
  requiredScope: GrantScope,
  grantId?: string | null,
): { ok: true; via: "owner" | "grant"; grant?: AccessGrant } | { ok: false; reason: string } {
  const db = getLocalDb();
  const sub = db.prepare("SELECT owner_id FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  if (!sub) return { ok: false, reason: "subject_not_found" };
  if (String(sub.owner_id) === actor.id) return { ok: true, via: "owner" };

  const grants = listGrantsFromDb();
  if (grantId) {
    const res = checkGrantScope(grants, grantId, actor.id, requiredScope, new Date());
    if (res.ok && res.grant.subjectId === subjectId) return { ok: true, via: "grant", grant: res.grant };
    return { ok: false, reason: res.ok ? "wrong_subject" : res.reason };
  }

  for (const g of grants) {
    if (g.subjectId !== subjectId) continue;
    const res = checkGrantScope(grants, g.id, actor.id, requiredScope, new Date());
    if (res.ok) return { ok: true, via: "grant", grant: res.grant };
  }
  return { ok: false, reason: "forbidden" };
}

export function writeAuditEvent(actorId: string, action: string, resourceId: string | null = null, meta?: Record<string, unknown>): void {
  const db = getLocalDb();
  const id = `aud_${crypto.randomBytes(8).toString("hex")}`;
  db.prepare("INSERT INTO audit_events (id, actor_id, action, resource_id, meta_json, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(id, actorId, action, resourceId, meta ? JSON.stringify(meta) : null, new Date().toISOString());
}
