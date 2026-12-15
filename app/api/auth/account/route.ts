import { ok, fail } from "@/server/http";
import { clearSessionCookie, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { maskId } from "@/lib/utils";

/**
 * GET /api/auth/account — Export the authenticated user's own account & citizen data snapshot.
 * DELETE /api/auth/account — Soft-delete non-demo account, clear PII and end session.
 */
export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const db = getLocalDb();
  const prefs = db.prepare("SELECT locale, ui_mode, text_size, onboarding_mode, proactive_help, updated_at FROM user_preferences WHERE user_id = ?").get(user.id);
  const subjects = db.prepare("SELECT id, relationship, display_name, answers_json, consent_to_process, consent_at, updated_at FROM subject_profiles WHERE owner_id = ? AND deleted_at IS NULL").all(user.id);
  const docs = db.prepare("SELECT id, subject_id, doc_type, status, current_version_id, expires_at, created_at, updated_at FROM documents WHERE user_id = ? AND deleted_at IS NULL").all(user.id);
  const apps = db.prepare("SELECT id, scheme_id, subject_id, status, submitted_at, created_at, updated_at FROM applications WHERE user_id = ? AND deleted_at IS NULL").all(user.id);

  writeAuditEvent(user.id, "auth.account_exported", user.id);
  return ok({
    exportedAt: new Date().toISOString(),
    user: {
      id: user.id,
      name: user.name,
      role: user.role,
      mobile: user.mobile ? maskId(user.mobile) : undefined,
      email: user.email,
      isDemo: user.isDemo,
    },
    preferences: prefs ?? null,
    subjects: subjects.map((s) => ({
      id: String(s.id),
      relationship: String(s.relationship),
      displayName: String(s.display_name),
      answers: JSON.parse(String(s.answers_json || "{}")),
      consentToProcess: Boolean(s.consent_to_process),
      consentAt: s.consent_at ? String(s.consent_at) : null,
      updatedAt: String(s.updated_at),
    })),
    documentsMetadata: docs,
    applicationsSummary: apps,
  });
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
