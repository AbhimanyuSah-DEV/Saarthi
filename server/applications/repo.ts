import { getLocalDb } from "@/server/db/local-sqlite";
import type { Application } from "@/lib/types";

export function loadAppFromRow(row: Record<string, unknown>): Application {
  return JSON.parse(String(row.data_json)) as Application;
}

export function saveAppToDb(app: Application): void {
  const db = getLocalDb();
  db.prepare(
    `INSERT INTO applications
     (id, owner_id, subject_id, scheme_id, scheme_version, mode, status, current_version_id, draft_revision, data_json, parent_application_id, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       mode=excluded.mode, status=excluded.status, current_version_id=excluded.current_version_id,
       draft_revision=excluded.draft_revision, data_json=excluded.data_json, updated_at=excluded.updated_at`,
  ).run(
    app.id,
    app.ownerId,
    app.subjectId,
    app.schemeId,
    app.schemeVersion,
    app.mode,
    app.status,
    app.currentVersionId,
    app.draftRevision,
    JSON.stringify(app),
    app.parentApplicationId,
    app.isDemo ? 1 : 0,
    app.createdAt,
    app.updatedAt,
  );
}
