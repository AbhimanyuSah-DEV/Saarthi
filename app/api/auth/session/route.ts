import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { clearSessionCookie, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ensureRuntimeSeeded } from "@/server/db/seed-runtime";

const PrefPatchSchema = z.object({
  locale: z.enum(["en", "hi", "mr"]).optional(),
  uiMode: z.enum(["easy", "standard"]).optional(),
  textSize: z.enum(["sm", "md", "lg", "xl"]).optional(),
  onboardingMode: z.enum(["manual", "voice"]).optional(),
  proactiveHelp: z.boolean().optional(),
});

export async function GET(req: Request) {
  ensureRuntimeSeeded();
  const user = await getAuthenticatedUser(req);
  if (!user) {
    return ok({ user: null, preferences: null });
  }
  const db = getLocalDb();
  const pref = db.prepare("SELECT * FROM user_preferences WHERE user_id = ?").get(user.id);
  return ok({
    user,
    preferences: pref
      ? {
          locale: String(pref.locale),
          uiMode: String(pref.ui_mode),
          textSize: String(pref.text_size),
          onboardingMode: String(pref.onboarding_mode),
          proactiveHelp: Boolean(pref.proactive_help),
        }
      : { locale: "en", uiMode: "standard", textSize: "md", onboardingMode: "manual", proactiveHelp: true },
  });
}

export async function PATCH(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  const parsed = await parseBody(req, PrefPatchSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const cur = db.prepare("SELECT * FROM user_preferences WHERE user_id = ?").get(user.id);
  const d = parsed.data;
  const now = new Date().toISOString();
  const next = {
    locale: d.locale ?? (cur ? String(cur.locale) : "en"),
    uiMode: d.uiMode ?? (cur ? String(cur.ui_mode) : "standard"),
    textSize: d.textSize ?? (cur ? String(cur.text_size) : "md"),
    onboardingMode: d.onboardingMode ?? (cur ? String(cur.onboarding_mode) : "manual"),
    proactiveHelp: d.proactiveHelp ?? (cur ? Boolean(cur.proactive_help) : true),
  };

  db.prepare(
    `INSERT INTO user_preferences (user_id, locale, ui_mode, text_size, onboarding_mode, proactive_help, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       locale=excluded.locale, ui_mode=excluded.ui_mode, text_size=excluded.text_size,
       onboarding_mode=excluded.onboarding_mode, proactive_help=excluded.proactive_help, updated_at=excluded.updated_at`,
  ).run(user.id, next.locale, next.uiMode, next.textSize, next.onboardingMode, next.proactiveHelp ? 1 : 0, now);

  return ok({ preferences: next });
}

export async function DELETE(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");
  if (user.isDemo) return fail(403, "demo_protected", "Use Reset Demo to reset synthetic demo accounts.");

  const db = getLocalDb();
  const now = new Date().toISOString();
  db.exec("BEGIN");
  try {
    db.prepare("UPDATE users SET account_status = 'deleted', mobile = NULL, email = NULL, name = 'Deleted User', updated_at = ? WHERE id = ?").run(now, user.id);
    db.prepare("UPDATE subject_profiles SET deleted_at = ?, answers_json = '{}' WHERE owner_id = ?").run(now, user.id);
    db.prepare("UPDATE documents SET deleted_at = ? WHERE user_id = ?").run(now, user.id);
    db.prepare("DELETE FROM notifications WHERE user_id = ?").run(user.id);
    writeAuditEvent(user.id, "auth.account_deleted", user.id);
    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
  await clearSessionCookie();
  return ok({ deleted: true });
}
