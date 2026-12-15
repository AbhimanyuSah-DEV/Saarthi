-- ============================================================================
-- SAARTHI — Comprehensive Normalized PostgreSQL Schema (Supabase Ready)
-- Covers Identity & Access, Citizen Onboarding, Scheme Management,
-- Document Intelligence, Application Management, Communication & AI,
-- and Root-Cause Analytics & Government Sandbox.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.saarthi_role AS ENUM ('citizen', 'trusted_family', 'operator', 'admin', 'officer');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_locale AS ENUM ('en', 'hi', 'mr');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_ui_mode AS ENUM ('easy', 'standard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_answer_status AS ENUM ('known', 'unknown', 'skipped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_provenance AS ENUM ('self-reported', 'extracted', 'reviewed', 'ai-proposed', 'manual');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_scheme_pub AS ENUM ('unverified', 'published', 'expired', 'retired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_submission_mode AS ENUM ('live', 'handoff', 'sandbox');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_doc_status AS ENUM ('uploaded', 'processing', 'review_required', 'reviewed', 'accepted_for_reuse', 'needs_attention', 'needs_replacement', 'expired', 'missing', 'processing_failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_app_status AS ENUM (
    'draft', 'ready_for_review', 'consent_recorded', 'handoff_pending', 'submission_pending',
    'submitted', 'verification', 'department_review', 'correction_requested', 'resubmitted',
    'approved', 'rejected', 'disbursement_pending', 'benefit_received', 'closed', 'withdrawn'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_channel AS ENUM ('inapp', 'sms', 'whatsapp', 'email', 'push', 'voice');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.saarthi_delivery_status AS ENUM ('queued', 'sent', 'delivered', 'failed', 'simulated', 'disabled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 1. IDENTITY AND ACCESS
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL CHECK (char_length(full_name) BETWEEN 2 AND 120),
  mobile TEXT UNIQUE,
  email TEXT UNIQUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  demo_persona_id TEXT,
  account_status TEXT NOT NULL DEFAULT 'active' CHECK (account_status IN ('active', 'suspended', 'deletion_requested', 'deleted')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  locale public.saarthi_locale NOT NULL DEFAULT 'en',
  ui_mode public.saarthi_ui_mode NOT NULL DEFAULT 'standard',
  text_size TEXT NOT NULL DEFAULT 'md' CHECK (text_size IN ('sm', 'md', 'lg', 'xl')),
  onboarding_mode TEXT NOT NULL DEFAULT 'manual' CHECK (onboarding_mode IN ('manual', 'voice')),
  proactive_help BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role public.saarthi_role NOT NULL DEFAULT 'citizen',
  assigned_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.saarthi_role NOT NULL,
  permission_id TEXT NOT NULL,
  allowed BOOLEAN NOT NULL DEFAULT FALSE,
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (role, permission_id)
);

CREATE TABLE IF NOT EXISTS public.citizen_profiles (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  relationship TEXT NOT NULL DEFAULT 'self' CHECK (relationship IN ('self', 'spouse', 'child', 'parent', 'sibling', 'other')),
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 120),
  consent_to_process BOOLEAN NOT NULL DEFAULT FALSE,
  consent_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.household_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  citizen_profile_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  member_profile_id TEXT REFERENCES public.citizen_profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  relationship TEXT NOT NULL,
  dob DATE,
  is_dependent BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.family_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  related_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  relationship TEXT NOT NULL,
  verified_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.trusted_access_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grantor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  grantee_kind TEXT NOT NULL CHECK (grantee_kind IN ('operator', 'family')),
  grantee_label TEXT NOT NULL,
  grantee_contact TEXT,
  invite_code TEXT NOT NULL UNIQUE,
  scopes TEXT[] NOT NULL CHECK (cardinality(scopes) > 0),
  purpose TEXT NOT NULL CHECK (char_length(purpose) >= 3),
  expires_at TIMESTAMPTZ NOT NULL,
  claimed_by UUID REFERENCES public.profiles(id),
  claimed_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.access_grants (
  id TEXT PRIMARY KEY,
  invitation_id UUID REFERENCES public.trusted_access_invitations(id) ON DELETE SET NULL,
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  grantor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  grantee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  grantee_kind TEXT NOT NULL CHECK (grantee_kind IN ('operator', 'family')),
  grantee_label TEXT NOT NULL,
  grantee_contact TEXT,
  scopes TEXT[] NOT NULL CHECK (cardinality(scopes) > 0),
  purpose TEXT NOT NULL,
  invite_code TEXT UNIQUE,
  notify_scopes BOOLEAN NOT NULL DEFAULT FALSE,
  accepted BOOLEAN NOT NULL DEFAULT FALSE,
  accepted_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.operator_profiles (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  centre_name TEXT NOT NULL DEFAULT 'Saarthi Assisted Service Desk',
  region TEXT NOT NULL DEFAULT 'Maharashtra',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.operator_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grant_id TEXT NOT NULL REFERENCES public.access_grants(id) ON DELETE CASCADE,
  operator_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended', 'revoked', 'expired')),
  handoff_checklist TEXT[] NOT NULL DEFAULT '{}',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.consent_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL CHECK (consent_type IN ('profile_processing', 'document_analysis', 'application_submission', 'assisted_access', 'family_access')),
  purpose TEXT NOT NULL,
  snapshot_hash TEXT,
  granted BOOLEAN NOT NULL DEFAULT TRUE,
  invalidated_at TIMESTAMPTZ,
  invalidated_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.access_security_audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT NOT NULL,
  action TEXT NOT NULL,
  resource_id TEXT,
  ip_hash TEXT,
  request_id TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. CITIZEN ONBOARDING
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.questionnaire_definitions (
  id TEXT PRIMARY KEY,
  title JSONB NOT NULL,
  active_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.questionnaire_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  questionnaire_id TEXT NOT NULL REFERENCES public.questionnaire_definitions(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  questions JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (questionnaire_id, version)
);

CREATE TABLE IF NOT EXISTS public.onboarding_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  questionnaire_id TEXT NOT NULL DEFAULT 'citizen-adaptive-v1',
  questionnaire_version INTEGER NOT NULL DEFAULT 1,
  current_question_id TEXT,
  mode TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'voice')),
  completed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subject_id)
);

CREATE TABLE IF NOT EXISTS public.questionnaire_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES public.onboarding_sessions(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL,
  field_key TEXT NOT NULL,
  raw_value JSONB,
  status public.saarthi_answer_status NOT NULL DEFAULT 'known',
  answered_via TEXT NOT NULL DEFAULT 'manual' CHECK (answered_via IN ('manual', 'voice', 'ai')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (session_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.profile_field_definitions (
  field_key TEXT PRIMARY KEY,
  label JSONB NOT NULL,
  is_core BOOLEAN NOT NULL DEFAULT FALSE,
  is_sensitive BOOLEAN NOT NULL DEFAULT FALSE,
  purpose_text JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.profile_field_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  value JSONB,
  status public.saarthi_answer_status NOT NULL DEFAULT 'known',
  provenance public.saarthi_provenance NOT NULL DEFAULT 'self-reported',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (subject_id, field_key)
);

CREATE TABLE IF NOT EXISTS public.profile_verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  verification_source TEXT NOT NULL DEFAULT 'citizen-confirmed',
  verified_status TEXT NOT NULL DEFAULT 'confirmed_by_citizen',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 3. SCHEME MANAGEMENT
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.government_departments (
  id TEXT PRIMARY KEY,
  name JSONB NOT NULL,
  jurisdiction TEXT NOT NULL CHECK (jurisdiction IN ('central', 'maharashtra')),
  portal_url TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.scheme_categories (
  id TEXT PRIMARY KEY,
  label JSONB NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.schemes (
  id TEXT PRIMARY KEY,
  department_id TEXT REFERENCES public.government_departments(id),
  category_id TEXT NOT NULL REFERENCES public.scheme_categories(id),
  jurisdiction TEXT NOT NULL CHECK (jurisdiction IN ('central', 'maharashtra')),
  publication public.saarthi_scheme_pub NOT NULL DEFAULT 'unverified',
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  current_version INTEGER NOT NULL DEFAULT 1,
  capability public.saarthi_submission_mode NOT NULL DEFAULT 'sandbox',
  template_id TEXT NOT NULL DEFAULT 'generic',
  deadline TEXT NOT NULL DEFAULT 'rolling',
  processing_days INTEGER,
  official_apply_url TEXT NOT NULL,
  image_url TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.scheme_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  benefit JSONB NOT NULL,
  how_to_apply JSONB NOT NULL,
  reviewer TEXT NOT NULL,
  verification_note TEXT NOT NULL,
  checked_at DATE NOT NULL,
  publication public.saarthi_scheme_pub NOT NULL DEFAULT 'unverified',
  change_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scheme_id, version)
);

CREATE TABLE IF NOT EXISTS public.scheme_translations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  locale public.saarthi_locale NOT NULL,
  title TEXT NOT NULL,
  short_description TEXT NOT NULL,
  detailed_description TEXT,
  department_name TEXT NOT NULL,
  UNIQUE (scheme_id, version, locale)
);

CREATE TABLE IF NOT EXISTS public.scheme_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL,
  source_date DATE,
  checked_at DATE NOT NULL,
  is_demo_reference BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.eligibility_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  rule_tree JSONB NOT NULL,
  exclusion_scheme_ids TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (scheme_id, version)
);

CREATE TABLE IF NOT EXISTS public.document_requirements (
  id TEXT NOT NULL,
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL DEFAULT 1,
  doc_type TEXT NOT NULL,
  necessity TEXT NOT NULL CHECK (necessity IN ('required', 'optional', 'conditional')),
  alternatives TEXT[] NOT NULL DEFAULT '{}',
  reason JSONB NOT NULL,
  condition_text JSONB,
  PRIMARY KEY (scheme_id, version, id)
);

CREATE TABLE IF NOT EXISTS public.application_form_schemas (
  id TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  title JSONB NOT NULL,
  recipient_authority JSONB NOT NULL,
  sections JSONB NOT NULL,
  fields JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (id, version)
);

CREATE TABLE IF NOT EXISTS public.scheme_synchronization_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  adapter_mode TEXT NOT NULL DEFAULT 'sandbox',
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  new_schemes_count INTEGER NOT NULL DEFAULT 0,
  updated_schemes_count INTEGER NOT NULL DEFAULT 0,
  retired_schemes_count INTEGER NOT NULL DEFAULT 0,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  triggered_by TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.eligibility_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  scheme_version INTEGER NOT NULL,
  overall TEXT NOT NULL CHECK (overall IN ('DOES_NOT_MATCH', 'APPEARS_TO_MATCH', 'NEEDS_INFO')),
  provisional BOOLEAN NOT NULL DEFAULT TRUE,
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.eligibility_criterion_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES public.eligibility_assessments(id) ON DELETE CASCADE,
  condition_id TEXT NOT NULL,
  field_key TEXT NOT NULL,
  result TEXT NOT NULL CHECK (result IN ('MET', 'UNMET', 'UNKNOWN')),
  observed JSONB,
  observed_label TEXT,
  mandatory BOOLEAN NOT NULL DEFAULT TRUE,
  rule_text JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS public.saved_schemes (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, scheme_id)
);

-- ----------------------------------------------------------------------------
-- 4. DOCUMENT INTELLIGENCE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_types (
  id TEXT PRIMARY KEY,
  label JSONB NOT NULL,
  masked BOOLEAN NOT NULL DEFAULT FALSE,
  official_url TEXT,
  expected_fields TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS public.documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL REFERENCES public.document_types(id),
  status public.saarthi_doc_status NOT NULL DEFAULT 'uploaded',
  expires_at DATE,
  current_version_id TEXT,
  source TEXT NOT NULL DEFAULT 'upload' CHECK (source IN ('upload', 'camera', 'demo')),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_versions (
  id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  file_name TEXT NOT NULL,
  mime TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 10485760),
  sha256_hash TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  pages INTEGER,
  review_status TEXT NOT NULL DEFAULT 'pending' CHECK (review_status IN ('pending', 'reviewed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, version)
);

CREATE TABLE IF NOT EXISTS public.document_extractions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id TEXT NOT NULL REFERENCES public.document_versions(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'demo-fallback',
  model TEXT,
  confidence NUMERIC(4,3),
  raw_structured JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_field_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id TEXT NOT NULL REFERENCES public.document_versions(id) ON DELETE CASCADE,
  field_key TEXT NOT NULL,
  label TEXT NOT NULL,
  field_value TEXT NOT NULL,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.5,
  masked BOOLEAN NOT NULL DEFAULT FALSE,
  needs_confirmation BOOLEAN NOT NULL DEFAULT FALSE,
  confirmed BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.document_validation_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id TEXT NOT NULL REFERENCES public.document_versions(id) ON DELETE CASCADE,
  check_name TEXT NOT NULL,
  passed BOOLEAN NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id TEXT NOT NULL REFERENCES public.document_versions(id) ON DELETE CASCADE,
  issue_code TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('warning', 'blocking')),
  field_key TEXT,
  message JSONB NOT NULL,
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.document_processing_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id TEXT REFERENCES public.document_versions(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  stage TEXT NOT NULL DEFAULT 'quarantine',
  state TEXT NOT NULL DEFAULT 'queued' CHECK (state IN ('queued', 'running', 'done', 'failed', 'rejected')),
  error_code TEXT,
  attempts INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 5. APPLICATION MANAGEMENT
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.applications (
  id TEXT PRIMARY KEY,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.citizen_profiles(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id),
  scheme_version INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'manual' CHECK (mode IN ('manual', 'ai')),
  status public.saarthi_app_status NOT NULL DEFAULT 'draft',
  current_version_id TEXT,
  draft_revision INTEGER NOT NULL DEFAULT 1,
  parent_application_id TEXT REFERENCES public.applications(id),
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_draft_versions (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  form_values JSONB NOT NULL DEFAULT '{}'::jsonb,
  doc_refs JSONB NOT NULL DEFAULT '{}'::jsonb,
  field_provenance JSONB NOT NULL DEFAULT '{}'::jsonb,
  reason TEXT NOT NULL DEFAULT 'initial' CHECK (reason IN ('initial', 'correction', 'renewal')),
  supersedes_version_id TEXT,
  locked BOOLEAN NOT NULL DEFAULT FALSE,
  snapshot_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_id, version)
);

CREATE TABLE IF NOT EXISTS public.application_field_values (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE CASCADE,
  field_id TEXT NOT NULL,
  field_value JSONB,
  provenance public.saarthi_provenance NOT NULL DEFAULT 'manual',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_version_id, field_id)
);

CREATE TABLE IF NOT EXISTS public.application_document_associations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE CASCADE,
  requirement_id TEXT NOT NULL,
  document_version_id TEXT NOT NULL REFERENCES public.document_versions(id) ON DELETE RESTRICT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (application_version_id, requirement_id)
);

CREATE TABLE IF NOT EXISTS public.application_validation_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  application_version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE CASCADE,
  check_id TEXT NOT NULL,
  category TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('blocking', 'warning')),
  status TEXT NOT NULL CHECK (status IN ('pass', 'fail')),
  title TEXT NOT NULL,
  evidence TEXT NOT NULL,
  next_step TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pre_submission_audits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  application_version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE CASCADE,
  readiness_pct INTEGER NOT NULL CHECK (readiness_pct BETWEEN 0 AND 100),
  applicable_count INTEGER NOT NULL,
  completed_count INTEGER NOT NULL,
  can_proceed BOOLEAN NOT NULL,
  snapshot_hash TEXT NOT NULL,
  checks JSONB NOT NULL,
  audited_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_consents (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE CASCADE,
  actor_id UUID NOT NULL REFERENCES public.profiles(id),
  purpose TEXT NOT NULL,
  snapshot_hash TEXT NOT NULL,
  valid BOOLEAN NOT NULL DEFAULT TRUE,
  invalidated_at TIMESTAMPTZ,
  invalidated_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_submissions (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  version_id TEXT NOT NULL REFERENCES public.application_draft_versions(id) ON DELETE RESTRICT,
  mode public.saarthi_submission_mode NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  external_ref TEXT,
  status TEXT NOT NULL CHECK (status IN ('pending', 'confirmed', 'uncertain', 'failed')),
  receipt_id TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_receipts (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  submission_id TEXT NOT NULL REFERENCES public.application_submissions(id) ON DELETE CASCADE,
  external_ref TEXT NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  snapshot JSONB NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_status_history (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  raw_status TEXT NOT NULL,
  normalized_status public.saarthi_app_status NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('official', 'citizen', 'demo')),
  reason TEXT,
  observed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_corrections (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  source TEXT NOT NULL CHECK (source IN ('demo-official', 'citizen-imported')),
  raw_text TEXT NOT NULL,
  reason_summary TEXT NOT NULL,
  deadline DATE,
  missing_fields TEXT[] NOT NULL DEFAULT '{}',
  resolved_version_id TEXT REFERENCES public.application_draft_versions(id),
  received_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.application_rejection_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  reason_code TEXT NOT NULL,
  raw_reason TEXT NOT NULL,
  plain_explanation JSONB,
  can_reapply BOOLEAN NOT NULL DEFAULT TRUE,
  can_appeal BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.grievances_appeals (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel TEXT NOT NULL CHECK (channel IN ('portal', 'email', 'whatsapp')),
  letter_text TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'submitted_sandbox' CHECK (status IN ('draft', 'submitted_sandbox', 'acknowledged_sandbox', 'resolved_sandbox')),
  sandbox_response TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.benefit_records (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('receipt', 'instalment', 'renewal', 'reverification')),
  amount NUMERIC(12,2),
  record_date DATE NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('official', 'citizen', 'demo')),
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.disbursement_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  instalment_number INTEGER NOT NULL DEFAULT 1,
  expected_amount NUMERIC(12,2),
  disbursed_amount NUMERIC(12,2),
  status TEXT NOT NULL CHECK (status IN ('pending', 'disbursed_sandbox', 'citizen_confirmed')),
  scheduled_date DATE,
  disbursed_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.renewal_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id TEXT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL REFERENCES public.schemes(id),
  due_date DATE,
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'reminded', 'completed', 'overdue')),
  reverification_requirements TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 6. COMMUNICATION AND AI
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL,
  kind TEXT NOT NULL,
  title JSONB NOT NULL,
  body JSONB NOT NULL,
  href TEXT,
  read_at TIMESTAMPTZ,
  delivery JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, event_key)
);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  channels JSONB NOT NULL DEFAULT '{"inapp":true,"sms":false,"whatsapp":false,"email":false,"push":false,"voice":false}'::jsonb,
  quiet_hours JSONB NOT NULL DEFAULT '{"enabled":false,"from":"21:00","to":"07:00"}'::jsonb,
  frequency TEXT NOT NULL DEFAULT 'instant' CHECK (frequency IN ('instant', 'daily')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_templates (
  kind TEXT PRIMARY KEY,
  title JSONB NOT NULL,
  body JSONB NOT NULL,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id TEXT NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  channel public.saarthi_channel NOT NULL,
  dedupe_key TEXT NOT NULL UNIQUE,
  status public.saarthi_delivery_status NOT NULL DEFAULT 'queued',
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notification_delivery_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  outbox_id UUID NOT NULL REFERENCES public.notification_outbox(id) ON DELETE CASCADE,
  status public.saarthi_delivery_status NOT NULL,
  provider TEXT NOT NULL,
  provider_response JSONB,
  attempted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_id TEXT REFERENCES public.citizen_profiles(id) ON DELETE SET NULL,
  locale public.saarthi_locale NOT NULL DEFAULT 'en',
  channel TEXT NOT NULL DEFAULT 'chat' CHECK (channel IN ('chat', 'voice', 'form', 'onboarding')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  structured_reply JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_interaction_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id UUID REFERENCES public.ai_messages(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('gemini-live', 'demo-fallback')),
  model TEXT,
  latency_ms INTEGER,
  prompt_tokens INTEGER,
  completion_tokens INTEGER,
  fallback_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ai_tool_execution_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  actor_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  validated_args JSONB NOT NULL,
  succeeded BOOLEAN NOT NULL,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.assistance_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  preferred_locale public.saarthi_locale NOT NULL DEFAULT 'en',
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.support_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id UUID REFERENCES public.assistance_requests(id) ON DELETE SET NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ease_rating INTEGER CHECK (ease_rating BETWEEN 1 AND 5),
  locale public.saarthi_locale NOT NULL DEFAULT 'en',
  comment TEXT,
  page_route TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. ANALYTICS AND SANDBOX
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.root_cause_taxonomy (
  code TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  label JSONB NOT NULL,
  description JSONB
);

CREATE TABLE IF NOT EXISTS public.analytics_events (
  id TEXT PRIMARY KEY,
  journey_id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('stage', 'barrier')),
  stage TEXT NOT NULL,
  reason TEXT,
  detail TEXT,
  scheme_id TEXT,
  language public.saarthi_locale NOT NULL DEFAULT 'en',
  region TEXT NOT NULL DEFAULT 'Maharashtra',
  source TEXT NOT NULL DEFAULT 'observed' CHECK (source IN ('observed', 'demo')),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.root_cause_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  taxonomy_code TEXT REFERENCES public.root_cause_taxonomy(code),
  stage TEXT NOT NULL,
  scheme_id TEXT,
  observation_source TEXT NOT NULL CHECK (observation_source IN ('citizen_reported', 'system_observed', 'sandbox_department')),
  locale public.saarthi_locale NOT NULL DEFAULT 'en',
  region TEXT NOT NULL DEFAULT 'Maharashtra',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.resolution_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  observation_id UUID REFERENCES public.root_cause_observations(id) ON DELETE SET NULL,
  application_id TEXT REFERENCES public.applications(id) ON DELETE SET NULL,
  resolution_type TEXT NOT NULL,
  resolved_in_hours INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.demo_workspaces (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  last_reset_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.demo_scenarios (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  target_status public.saarthi_app_status NOT NULL,
  reason_code TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.government_sandbox_applications (
  id TEXT PRIMARY KEY,
  application_id TEXT NOT NULL UNIQUE REFERENCES public.applications(id) ON DELETE CASCADE,
  scheme_id TEXT NOT NULL,
  scenario_id TEXT REFERENCES public.demo_scenarios(id),
  department_name TEXT NOT NULL,
  status public.saarthi_app_status NOT NULL DEFAULT 'submitted',
  escalated BOOLEAN NOT NULL DEFAULT FALSE,
  assigned_officer_id TEXT,
  notes TEXT,
  submitted_snapshot JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.government_sandbox_status_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sandbox_app_id TEXT NOT NULL REFERENCES public.government_sandbox_applications(id) ON DELETE CASCADE,
  status public.saarthi_app_status NOT NULL,
  raw_message TEXT NOT NULL,
  reason_code TEXT,
  actor_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- INDEXES
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_citizen_profiles_owner ON public.citizen_profiles(owner_id);
CREATE INDEX IF NOT EXISTS idx_profile_field_values_subject ON public.profile_field_values(subject_id);
CREATE INDEX IF NOT EXISTS idx_schemes_category_jur ON public.schemes(category_id, jurisdiction, publication);
CREATE INDEX IF NOT EXISTS idx_documents_owner ON public.documents(owner_id, user_id);
CREATE INDEX IF NOT EXISTS idx_applications_owner_status ON public.applications(owner_id, status);
CREATE INDEX IF NOT EXISTS idx_applications_subject_scheme ON public.applications(subject_id, scheme_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, read_at);
CREATE INDEX IF NOT EXISTS idx_access_grants_grantee ON public.access_grants(grantee_id, accepted, revoked_at);
CREATE INDEX IF NOT EXISTS idx_analytics_events_source_time ON public.analytics_events(source, occurred_at);
CREATE INDEX IF NOT EXISTS idx_audit_events_actor_time ON public.access_security_audit_events(actor_id, created_at);
CREATE INDEX IF NOT EXISTS idx_sandbox_apps_status ON public.government_sandbox_applications(status, escalated);

-- Full-text search index for schemes translations
CREATE INDEX IF NOT EXISTS idx_scheme_translations_fts
  ON public.scheme_translations
  USING GIN (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(short_description, '') || ' ' || coalesce(department_name, '')));
