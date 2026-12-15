-- ============================================================================
-- SAARTHI — Row-Level Security, Private Storage Bucket, and Transactional RPCs
-- ============================================================================

-- Helper functions (security definer so policies avoid recursive lookups)
CREATE OR REPLACE FUNCTION public.has_role(uid UUID, target_role public.saarthi_role)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = uid AND role = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(uid, 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_officer(uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.has_role(uid, 'officer') OR public.has_role(uid, 'admin');
$$;

CREATE OR REPLACE FUNCTION public.has_active_grant(target_subject_id TEXT, required_scope TEXT, uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.access_grants g
    WHERE g.subject_id = target_subject_id
      AND g.grantee_id = uid
      AND g.accepted = TRUE
      AND g.revoked_at IS NULL
      AND g.expires_at > now()
      AND required_scope = ANY(g.scopes)
  );
$$;

CREATE OR REPLACE FUNCTION public.owns_subject(target_subject_id TEXT, uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.citizen_profiles cp
    WHERE cp.id = target_subject_id AND cp.owner_id = uid AND cp.deleted_at IS NULL
  );
$$;

-- Enable RLS on all citizen, grant, document, application, AI, and admin tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.citizen_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.household_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_relationships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trusted_access_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.operator_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_security_audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questionnaire_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_field_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligibility_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligibility_criterion_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_extractions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_field_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_validation_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_conflicts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_processing_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_draft_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_field_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_document_associations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_validation_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pre_submission_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_rejection_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grievances_appeals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.benefit_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disbursement_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.renewal_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assistance_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.government_sandbox_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.government_sandbox_status_events ENABLE ROW LEVEL SECURITY;

-- Public catalogue tables: read-only for everyone, writable only by admin
ALTER TABLE public.schemes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheme_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheme_translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scheme_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eligibility_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_form_schemas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read schemes" ON public.schemes FOR SELECT USING (deleted_at IS NULL);
CREATE POLICY "Admin write schemes" ON public.schemes FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read scheme versions" ON public.scheme_versions FOR SELECT USING (TRUE);
CREATE POLICY "Admin write scheme versions" ON public.scheme_versions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read scheme translations" ON public.scheme_translations FOR SELECT USING (TRUE);
CREATE POLICY "Admin write scheme translations" ON public.scheme_translations FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read scheme sources" ON public.scheme_sources FOR SELECT USING (TRUE);
CREATE POLICY "Admin write scheme sources" ON public.scheme_sources FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read rules" ON public.eligibility_rules FOR SELECT USING (TRUE);
CREATE POLICY "Admin write rules" ON public.eligibility_rules FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read doc reqs" ON public.document_requirements FOR SELECT USING (TRUE);
CREATE POLICY "Admin write doc reqs" ON public.document_requirements FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public read form schemas" ON public.application_form_schemas FOR SELECT USING (TRUE);
CREATE POLICY "Admin write form schemas" ON public.application_form_schemas FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Profiles & user preferences (owner only)
CREATE POLICY "Own profile select" ON public.profiles FOR SELECT USING (id = auth.uid() OR public.is_admin());
CREATE POLICY "Own profile update" ON public.profiles FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());
CREATE POLICY "Own prefs" ON public.user_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Roles: users can read their own role; only admins can manage roles (never self-escalate)
CREATE POLICY "Read own roles" ON public.user_roles FOR SELECT USING (user_id = auth.uid() OR public.is_admin());
CREATE POLICY "Admin manage roles" ON public.user_roles FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY "Admin manage role permissions" ON public.role_permissions FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Citizen profiles & answers (owner OR active view_profile grant)
CREATE POLICY "Citizen profile owner or granted" ON public.citizen_profiles
  FOR SELECT USING (owner_id = auth.uid() OR public.has_active_grant(id, 'view_profile'));
CREATE POLICY "Citizen profile owner write" ON public.citizen_profiles
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "Profile values owner or granted" ON public.profile_field_values
  FOR SELECT USING (public.owns_subject(subject_id) OR public.has_active_grant(subject_id, 'view_profile'));
CREATE POLICY "Profile values owner write" ON public.profile_field_values
  FOR ALL USING (public.owns_subject(subject_id)) WITH CHECK (public.owns_subject(subject_id));

CREATE POLICY "Onboarding owner" ON public.onboarding_sessions
  FOR ALL USING (public.owns_subject(subject_id)) WITH CHECK (public.owns_subject(subject_id));

-- Access grants & invitations
CREATE POLICY "Grants grantor or grantee" ON public.access_grants
  FOR SELECT USING (grantor_id = auth.uid() OR grantee_id = auth.uid());
CREATE POLICY "Grants grantor insert/revoke" ON public.access_grants
  FOR ALL USING (grantor_id = auth.uid()) WITH CHECK (grantor_id = auth.uid());

-- Documents & versions (owner OR active upload_docs grant for metadata/upload; citizen retains review control)
CREATE POLICY "Documents owner or granted" ON public.documents
  FOR SELECT USING (user_id = auth.uid() OR public.has_active_grant(owner_id, 'upload_docs'));
CREATE POLICY "Documents owner write" ON public.documents
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Documents granted insert" ON public.documents
  FOR INSERT WITH CHECK (public.has_active_grant(owner_id, 'upload_docs'));

CREATE POLICY "Doc versions owner or granted" ON public.document_versions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND (d.user_id = auth.uid() OR public.has_active_grant(d.owner_id, 'upload_docs')))
  );

-- Applications (owner OR active draft/status grant OR sandbox officer on synthetic demo apps)
CREATE POLICY "Applications access" ON public.applications
  FOR SELECT USING (
    owner_id = auth.uid()
    OR public.has_active_grant(subject_id, 'view_status')
    OR public.has_active_grant(subject_id, 'draft_application')
    OR (is_demo = TRUE AND public.is_officer())
  );
CREATE POLICY "Applications owner write" ON public.applications
  FOR ALL USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "App versions access" ON public.application_draft_versions
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.applications a WHERE a.id = application_id AND (
        a.owner_id = auth.uid()
        OR public.has_active_grant(a.subject_id, 'draft_application')
        OR (a.is_demo = TRUE AND public.is_officer())
      )
    )
  );

-- Consents & submissions: citizen owner ONLY (operators/family CANNOT consent or submit)
CREATE POLICY "Consents owner only" ON public.application_consents
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND a.owner_id = auth.uid())
  ) WITH CHECK (actor_id = auth.uid());

CREATE POLICY "Submissions owner or officer read" ON public.application_submissions
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.applications a WHERE a.id = application_id AND (a.owner_id = auth.uid() OR (a.is_demo = TRUE AND public.is_officer())))
  );

-- Notifications (owner only)
CREATE POLICY "Notifications owner" ON public.notifications FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "Notification prefs owner" ON public.notification_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- AI conversations & messages (owner only)
CREATE POLICY "AI conv owner" ON public.ai_conversations FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "AI msg owner" ON public.ai_messages FOR ALL USING (
  EXISTS (SELECT 1 FROM public.ai_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
);

-- Sandbox officer queue (officers & admins only, synthetic apps only)
CREATE POLICY "Sandbox officer read/write" ON public.government_sandbox_applications
  FOR ALL USING (public.is_officer()) WITH CHECK (public.is_officer());
CREATE POLICY "Sandbox status events officer" ON public.government_sandbox_status_events
  FOR ALL USING (public.is_officer()) WITH CHECK (public.is_officer());

-- Audit events (admins read all; actors read own)
CREATE POLICY "Audit read" ON public.access_security_audit_events
  FOR SELECT USING (actor_id = auth.uid()::text OR public.is_admin());

-- Private Storage bucket for citizen documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'saarthi-documents',
  'saarthi-documents',
  FALSE,
  10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Citizen private doc upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'saarthi-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Citizen private doc read" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'saarthi-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Citizen private doc delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'saarthi-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- Transactional RPC: Idempotent Sandbox Application Submission
-- ============================================================================
CREATE OR REPLACE FUNCTION public.submit_sandbox_application_tx(
  p_application_id TEXT,
  p_version_id TEXT,
  p_idempotency_key TEXT,
  p_external_ref TEXT,
  p_receipt_id TEXT,
  p_snapshot JSONB,
  p_department_name TEXT
) RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing RECORD;
  v_sub_id TEXT;
BEGIN
  SELECT * INTO v_existing FROM public.application_submissions WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('deduped', TRUE, 'submission_id', v_existing.id, 'external_ref', v_existing.external_ref, 'receipt_id', v_existing.receipt_id);
  END IF;

  v_sub_id := 'sub_' || replace(gen_random_uuid()::text, '-', '');

  INSERT INTO public.application_submissions(id, application_id, version_id, mode, idempotency_key, external_ref, status, receipt_id)
  VALUES (v_sub_id, p_application_id, p_version_id, 'sandbox', p_idempotency_key, p_external_ref, 'confirmed', p_receipt_id);

  UPDATE public.application_draft_versions SET locked = TRUE WHERE id = p_version_id;
  UPDATE public.applications SET status = 'submitted', updated_at = now() WHERE id = p_application_id;

  INSERT INTO public.application_receipts(id, application_id, submission_id, external_ref, is_demo, snapshot)
  VALUES (p_receipt_id, p_application_id, v_sub_id, p_external_ref, TRUE, p_snapshot);

  INSERT INTO public.application_status_history(id, application_id, raw_status, normalized_status, source)
  VALUES ('se_' || replace(gen_random_uuid()::text, '-', ''), p_application_id, 'DEMO sandbox: application received. Reference ' || p_external_ref, 'submitted', 'demo');

  INSERT INTO public.government_sandbox_applications(id, application_id, scheme_id, department_name, status, submitted_snapshot)
  SELECT p_external_ref, a.id, a.scheme_id, p_department_name, 'submitted', p_snapshot
  FROM public.applications a WHERE a.id = p_application_id
  ON CONFLICT (application_id) DO UPDATE SET status = 'submitted', submitted_snapshot = EXCLUDED.submitted_snapshot, updated_at = now();

  RETURN jsonb_build_object('deduped', FALSE, 'submission_id', v_sub_id, 'external_ref', p_external_ref, 'receipt_id', p_receipt_id);
END;
$$;
