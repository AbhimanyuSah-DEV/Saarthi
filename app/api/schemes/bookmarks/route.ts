import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";

const BookmarkSchema = z.object({ schemeId: z.string().min(1).max(60) });

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const db = getLocalDb();
  const rows = db.prepare("SELECT scheme_id FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC").all(user.id);
  return ok({ schemeIds: rows.map((r) => String(r.scheme_id)) });
}

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, BookmarkSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  db.prepare("INSERT OR IGNORE INTO bookmarks (user_id, scheme_id, created_at) VALUES (?, ?, ?)")
    .run(user.id, parsed.data.schemeId, new Date().toISOString());
  const rows = db.prepare("SELECT scheme_id FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC").all(user.id);
  return ok({ schemeIds: rows.map((r) => String(r.scheme_id)) });
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, BookmarkSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  db.prepare("DELETE FROM bookmarks WHERE user_id = ? AND scheme_id = ?").run(user.id, parsed.data.schemeId);
  const rows = db.prepare("SELECT scheme_id FROM bookmarks WHERE user_id = ? ORDER BY created_at DESC").all(user.id);
  return ok({ schemeIds: rows.map((r) => String(r.scheme_id)) });
}
