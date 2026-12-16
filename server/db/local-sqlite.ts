import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getServerEnv } from "@/lib/env";

export interface SqliteStatement {
  run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
  get: (...params: unknown[]) => Record<string, unknown> | undefined;
  all: (...params: unknown[]) => Record<string, unknown>[];
}

export interface SqliteDatabase {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatement;
  close: () => void;
}

type SqliteModule = { DatabaseSync: new (path: string) => SqliteDatabase };

const globalForDb = globalThis as unknown as {
  __saarthiSqliteDb?: SqliteDatabase;
  __saarthiSqlitePath?: string;
};

function getSqliteModule(): SqliteModule {
  const mod = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule?.("node:sqlite") as SqliteModule | undefined;
  if (!mod?.DatabaseSync) {
    throw new Error("Node built-in node:sqlite DatabaseSync is unavailable in this runtime.");
  }
  return mod;
}

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  mobile TEXT UNIQUE,
  email TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'citizen',
  is_demo INTEGER NOT NULL DEFAULT 0,
  password_salt TEXT,
  password_hash TEXT,
  account_status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id TEXT PRIMARY KEY,
  locale TEXT NOT NULL DEFAULT 'en',
  ui_mode TEXT NOT NULL DEFAULT 'standard',
  text_size TEXT NOT NULL DEFAULT 'md',
  onboarding_mode TEXT NOT NULL DEFAULT 'manual',
  proactive_help INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  purpose TEXT NOT NULL,
  kind TEXT NOT NULL,
  target TEXT NOT NULL,
  name TEXT,
  salt TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  issued_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  resend_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  locked INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS otp_sends (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_key TEXT NOT NULL,
  sent_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS password_fails (
  email TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 0,
  locked_until INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS recovery_grants (
  user_id TEXT PRIMARY KEY,
  until_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS subject_profiles (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'self',
  display_name TEXT NOT NULL,
  answers_json TEXT NOT NULL DEFAULT '{}',
  onboarding_json TEXT NOT NULL DEFAULT '{"currentQuestionId":null,"completedAt":null,"mode":"manual"}',
  consent_to_process INTEGER NOT NULL DEFAULT 0,
  consent_at TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schemes_store (
  id TEXT PRIMARY KEY,
  data_json TEXT NOT NULL,
  publication TEXT NOT NULL DEFAULT 'unverified',
  verified INTEGER NOT NULL DEFAULT 0,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scheme_records_admin (
  scheme_id TEXT PRIMARY KEY,
  record_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scheme_sync_logs (
  id TEXT PRIMARY KEY,
  adapter_mode TEXT NOT NULL,
  status TEXT NOT NULL,
  summary_json TEXT NOT NULL,
  triggered_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  doc_type TEXT NOT NULL,
  status TEXT NOT NULL,
  expires_at TEXT,
  current_version_id TEXT NOT NULL,
  source TEXT NOT NULL,
  versions_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS applications (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  scheme_id TEXT NOT NULL,
  scheme_version INTEGER NOT NULL,
  mode TEXT NOT NULL,
  status TEXT NOT NULL,
  current_version_id TEXT NOT NULL,
  draft_revision INTEGER NOT NULL DEFAULT 1,
  data_json TEXT NOT NULL,
  parent_application_id TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT
);

CREATE TABLE IF NOT EXISTS idempotency_keys (
  idem_key TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  submission_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sandbox_applications (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL UNIQUE,
  scheme_id TEXT NOT NULL,
  department_name TEXT NOT NULL,
  status TEXT NOT NULL,
  escalated INTEGER NOT NULL DEFAULT 0,
  scenario_id TEXT,
  notes TEXT,
  submitted_snapshot_json TEXT NOT NULL,
  events_json TEXT NOT NULL DEFAULT '[]',
  officer_overrides_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS grievances (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL,
  owner_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  letter_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted_sandbox',
  sandbox_response TEXT,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  event_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  title_json TEXT NOT NULL,
  body_json TEXT NOT NULL,
  href TEXT,
  read_at TEXT,
  delivery_json TEXT NOT NULL,
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, event_key)
);

CREATE TABLE IF NOT EXISTS notification_prefs (
  user_id TEXT PRIMARY KEY,
  prefs_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS notification_outbox (
  id TEXT PRIMARY KEY,
  notification_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  channel TEXT NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS access_grants (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  grantor_id TEXT NOT NULL,
  grantee_id TEXT NOT NULL DEFAULT '',
  grantee_kind TEXT NOT NULL,
  grantee_label TEXT NOT NULL,
  grantee_contact TEXT,
  scopes_json TEXT NOT NULL,
  purpose TEXT NOT NULL,
  invite_code TEXT UNIQUE,
  notify_scopes INTEGER NOT NULL DEFAULT 0,
  accepted INTEGER NOT NULL DEFAULT 0,
  accepted_at TEXT,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  checklist_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS bookmarks (
  user_id TEXT NOT NULL,
  scheme_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, scheme_id)
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id TEXT PRIMARY KEY,
  journey_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  stage TEXT NOT NULL,
  reason TEXT,
  detail TEXT,
  scheme_id TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  region TEXT NOT NULL DEFAULT 'Maharashtra',
  source TEXT NOT NULL DEFAULT 'observed',
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_id TEXT,
  meta_json TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_conversations (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  subject_id TEXT,
  locale TEXT NOT NULL DEFAULT 'en',
  channel TEXT NOT NULL DEFAULT 'chat',
  messages_json TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ai_tool_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  args_json TEXT NOT NULL,
  succeeded INTEGER NOT NULL,
  error_code TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS support_tickets (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  kind TEXT NOT NULL,
  category TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en',
  ease_rating INTEGER,
  message TEXT NOT NULL,
  page_route TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admin_config (
  key TEXT PRIMARY KEY,
  value_json TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subjects_owner ON subject_profiles(owner_id);
CREATE INDEX IF NOT EXISTS idx_docs_owner ON documents(owner_id, user_id);
CREATE INDEX IF NOT EXISTS idx_apps_owner ON applications(owner_id, subject_id);
CREATE INDEX IF NOT EXISTS idx_notif_user ON notifications(user_id, read_at);
CREATE INDEX IF NOT EXISTS idx_grants_grantee ON access_grants(grantee_id, accepted);
CREATE INDEX IF NOT EXISTS idx_analytics_source ON analytics_events(source, occurred_at);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_events(created_at);
`;

export function resolveDbPath(overridePath?: string): string {
  if (overridePath) return path.resolve(overridePath);
  const configured = getServerEnv().LOCAL_DB_PATH;
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless && !path.isAbsolute(configured)) {
    return path.join(os.tmpdir(), "saarthi-local", "saarthi.db");
  }
  return path.resolve(configured);
}

export function getLocalDb(overridePath?: string): SqliteDatabase {
  let dbPath = resolveDbPath(overridePath);
  if (globalForDb.__saarthiSqliteDb && globalForDb.__saarthiSqlitePath === dbPath) {
    return globalForDb.__saarthiSqliteDb;
  }
  const dir = path.dirname(dbPath);
  try {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    if ((code === "EROFS" || code === "EACCES" || code === "EPERM") && !overridePath) {
      dbPath = path.join(os.tmpdir(), "saarthi-local", "saarthi.db");
      const tmpDir = path.dirname(dbPath);
      if (!fs.existsSync(tmpDir)) {
        fs.mkdirSync(tmpDir, { recursive: true });
      }
    } else {
      throw err;
    }
  }
  const { DatabaseSync } = getSqliteModule();
  const db = new DatabaseSync(dbPath);
  db.exec(SCHEMA_SQL);
  globalForDb.__saarthiSqliteDb = db;
  globalForDb.__saarthiSqlitePath = dbPath;
  return db;
}

export function resetLocalDbHandle(): void {
  if (globalForDb.__saarthiSqliteDb) {
    try {
      globalForDb.__saarthiSqliteDb.close();
    } catch {
      // ignore close errors during test teardown
    }
    globalForDb.__saarthiSqliteDb = undefined;
    globalForDb.__saarthiSqlitePath = undefined;
  }
}
