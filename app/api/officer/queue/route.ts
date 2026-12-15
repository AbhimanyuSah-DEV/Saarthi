import { ok, fail } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { DEMO_QUEUE } from "@/data/demo-queue";
import { buildQueue } from "@/services/officer";
import { loadAppFromRow } from "@/server/applications/repo";
import type { SubjectProfile } from "@/lib/types";
import type { OfficerOverride } from "@/store/admin-config";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || (user.role !== "officer" && user.role !== "admin")) {
    return fail(403, "forbidden", "Sandbox officer or administrator role required.");
  }

  const db = getLocalDb();
  const appRows = db.prepare("SELECT * FROM applications WHERE is_demo = 1 AND deleted_at IS NULL ORDER BY updated_at DESC").all();
  const apps = appRows.map(loadAppFromRow);

  const subRows = db.prepare("SELECT id, owner_id, relationship, display_name FROM subject_profiles WHERE deleted_at IS NULL").all();
  const subjects: Record<string, SubjectProfile> = {};
  for (const r of subRows) {
    const id = String(r.id);
    subjects[id] = {
      id,
      ownerId: String(r.owner_id),
      relationship: String(r.relationship) as SubjectProfile["relationship"],
      displayName: String(r.display_name),
      answers: {},
      onboarding: { currentQuestionId: null, completedAt: null, mode: "manual" },
      consentToProcess: true,
      consentAt: null,
      updatedAt: "",
    };
  }

  const ovRow = db.prepare("SELECT value_json FROM admin_config WHERE key = 'officer_overrides'").get();
  const overrides = ovRow ? (JSON.parse(String(ovRow.value_json)) as Record<string, OfficerOverride>) : {};

  const queue = buildQueue(DEMO_QUEUE, apps, subjects, overrides, "en");
  return ok({ queue, overrides });
}
