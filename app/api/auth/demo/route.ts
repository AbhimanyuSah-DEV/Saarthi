import { ok, fail, parseBody } from "@/server/http";
import { clearSessionCookie, getAuthenticatedUser, setSessionCookie, writeAuditEvent } from "@/server/auth/session";
import { DEMO_USERS, getDemoUser } from "@/data/demo-users";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";
import { getLocalDb } from "@/server/db/local-sqlite";
import { z } from "zod";
import type { Role, SessionUser } from "@/lib/types";

const DemoLoginSchema = z.object({
  demoId: z.string().min(1).max(60),
});

export async function GET() {
  ensureRuntimeSeeded();
  return ok({
    personas: DEMO_USERS.map((d) => ({
      id: d.user.id,
      name: d.user.name,
      role: d.user.role,
      kind: d.kind,
      locale: d.locale,
      label: d.label,
      description: d.description,
      photo: d.photo,
    })),
  });
}

export async function POST(req: Request) {
  ensureRuntimeSeeded();
  const parsed = await parseBody(req, DemoLoginSchema);
  if (!parsed.ok) return parsed.response;

  const demo = getDemoUser(parsed.data.demoId);
  if (!demo) return fail(404, "unknown_demo", "Unknown demo persona.");

  const db = getLocalDb();
  const row = db.prepare("SELECT * FROM users WHERE id = ?").get(demo.user.id);
  const user: SessionUser = row
    ? {
        id: String(row.id),
        name: String(row.name),
        ...(row.mobile ? { mobile: String(row.mobile) } : {}),
        ...(row.email ? { email: String(row.email) } : {}),
        role: String(row.role) as Role,
        isDemo: true,
        createdAt: String(row.created_at),
      }
    : demo.user;

  db.prepare("UPDATE user_preferences SET locale = ?, updated_at = ? WHERE user_id = ?").run(
    demo.locale,
    new Date().toISOString(),
    user.id,
  );

  await setSessionCookie(user);
  writeAuditEvent(user.id, "auth.login", user.id, { method: "demo", role: user.role, demo: true });
  return ok({ user, locale: demo.locale });
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (user) writeAuditEvent(user.id, "auth.logout", user.id);
  await clearSessionCookie();
  return ok({ loggedOut: true });
}
