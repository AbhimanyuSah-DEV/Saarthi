import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { observedKpis } from "@/services/admin-stats";
import { loadAppFromRow } from "@/server/applications/repo";
import { govProvider } from "@/server/gov/sandbox-provider";
import type { SubjectProfile } from "@/lib/types";

export async function GET(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") {
    return fail(403, "forbidden", "Administrator access required.");
  }

  const db = getLocalDb();
  const appRows = db.prepare("SELECT * FROM applications WHERE deleted_at IS NULL").all();
  const apps = appRows.map(loadAppFromRow);
  const subRows = db.prepare("SELECT * FROM subject_profiles WHERE deleted_at IS NULL").all();
  const subjects: Record<string, SubjectProfile> = {};
  for (const r of subRows) {
    const id = String(r.id);
    subjects[id] = {
      id,
      ownerId: String(r.owner_id),
      relationship: String(r.relationship) as SubjectProfile["relationship"],
      displayName: String(r.display_name),
      answers: JSON.parse(String(r.answers_json || "{}")),
      onboarding: JSON.parse(String(r.onboarding_json || "{}")),
      consentToProcess: Boolean(r.consent_to_process),
      consentAt: r.consent_at ? String(r.consent_at) : null,
      updatedAt: String(r.updated_at),
    };
  }

  const schemes = await govProvider.fetchSchemes();
  const kpis = observedKpis(subjects, apps);
  const auditRows = db.prepare("SELECT * FROM audit_events ORDER BY created_at DESC LIMIT 200").all();
  const docCount = db.prepare("SELECT COUNT(*) AS cnt FROM documents WHERE deleted_at IS NULL").get();
  const ticketCount = db.prepare("SELECT COUNT(*) AS cnt FROM support_tickets").get();

  const schemeRecords: Record<string, unknown> = {};
  for (const r of db.prepare("SELECT scheme_id, record_json FROM scheme_records_admin").all()) {
    schemeRecords[String(r.scheme_id)] = JSON.parse(String(r.record_json));
  }

  const tmplRow = db.prepare("SELECT value_json FROM admin_config WHERE key = 'notification_templates'").get();
  const roleRow = db.prepare("SELECT value_json FROM admin_config WHERE key = 'role_overrides'").get();

  return ok({
    kpis: {
      ...kpis,
      totalSchemes: schemes.length,
      documentsCount: Number(docCount?.cnt ?? 0),
      supportRequestsCount: Number(ticketCount?.cnt ?? 0),
    },
    schemeRecords,
    templates: tmplRow ? JSON.parse(String(tmplRow.value_json)) : {},
    roleOverrides: roleRow ? JSON.parse(String(roleRow.value_json)) : {},
    audit: auditRows.map((a) => ({
      id: String(a.id),
      actorId: String(a.actor_id),
      action: String(a.action),
      resourceId: a.resource_id ? String(a.resource_id) : null,
      timestamp: String(a.created_at),
      meta: a.meta_json ? JSON.parse(String(a.meta_json)) : undefined,
    })),
  });
}

const AdminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("save_scheme_record"), schemeId: z.string(), record: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("save_templates"), templates: z.record(z.string(), z.unknown()) }),
  z.object({ action: z.literal("save_roles"), roleOverrides: z.record(z.string(), z.boolean()) }),
]);

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user || user.role !== "admin") {
    return fail(403, "forbidden", "Administrator access required.");
  }

  const parsed = await parseBody(req, AdminActionSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const now = new Date().toISOString();
  const d = parsed.data;

  if (d.action === "save_scheme_record") {
    db.prepare(
      `INSERT INTO scheme_records_admin (scheme_id, record_json, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(scheme_id) DO UPDATE SET record_json=excluded.record_json, updated_at=excluded.updated_at`,
    ).run(d.schemeId, JSON.stringify(d.record), now);
    writeAuditEvent(user.id, "admin.scheme_updated", d.schemeId);
  } else if (d.action === "save_templates") {
    db.prepare(
      `INSERT INTO admin_config (key, value_json, updated_at) VALUES ('notification_templates', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    ).run(JSON.stringify(d.templates), now);
    writeAuditEvent(user.id, "admin.templates_updated", null);
  } else if (d.action === "save_roles") {
    db.prepare(
      `INSERT INTO admin_config (key, value_json, updated_at) VALUES ('role_overrides', ?, ?)
       ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json, updated_at=excluded.updated_at`,
    ).run(JSON.stringify(d.roleOverrides), now);
    writeAuditEvent(user.id, "admin.roles_updated", null);
  }

  return ok({ saved: true });
}
