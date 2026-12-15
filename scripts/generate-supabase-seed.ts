import fs from "node:fs";
import path from "node:path";
import { SCHEMES } from "@/data/schemes.seed";
import { DEMO_USERS } from "@/data/demo-users";
import { PERSONA_ANSWERS, buildDemoApplications } from "@/server/db/seed-runtime";

const sqlStr = (v: string): string => `'${v.replace(/'/g, "''")}'`;
const sqlJsonb = (v: unknown): string => `${sqlStr(JSON.stringify(v))}::jsonb`;
const sqlTextArray = (arr: string[]): string =>
  arr.length ? `ARRAY[${arr.map(sqlStr).join(",")}]::TEXT[]` : `ARRAY[]::TEXT[]`;

const USER_UUIDS: Record<string, string> = {};
DEMO_USERS.forEach((d, idx) => {
  const hex = String(idx + 1).padStart(12, "0");
  USER_UUIDS[d.user.id] = `00000000-0000-4000-8000-${hex}`;
});

const ROLE_MAP: Record<string, string> = {
  citizen: "citizen",
  operator: "operator",
  admin: "admin",
  officer: "officer",
};

const lines: string[] = [];

lines.push(`-- ============================================================================`);
lines.push(`-- SAARTHI — Complete Reproducible Supabase PostgreSQL Seed`);
lines.push(`-- Includes: Categories, Document Types, Root-Cause Taxonomy, System Config,`);
lines.push(`-- 76 Diverse Welfare Schemes (with rules, docs, en/hi/mr translations),`);
lines.push(`-- and 10 Dynamic Demo Users (7 completed citizens + 3 staff roles).`);
lines.push(`-- Run AFTER 202612150001_saarthi_schema.sql and 202612150002_rls_and_storage.sql.`);
lines.push(`-- ============================================================================`);
lines.push(``);

lines.push(`INSERT INTO public.scheme_categories (id, label, sort_order) VALUES`);
lines.push(`  ('pension', '{"en":"Pension","hi":"पेंशन","mr":"निवृत्तिवेतन"}', 1),`);
lines.push(`  ('education', '{"en":"Education & Scholarships","hi":"शिक्षा एवं छात्रवृत्ति","mr":"शिक्षण व शिष्यवृत्ती"}', 2),`);
lines.push(`  ('farming', '{"en":"Agriculture & Farmers","hi":"कृषि एवं किसान","mr":"कृषी व शेतकरी"}', 3),`);
lines.push(`  ('healthcare', '{"en":"Healthcare","hi":"स्वास्थ्य सेवा","mr":"आरोग्य सेवा"}', 4),`);
lines.push(`  ('housing', '{"en":"Housing","hi":"आवास","mr":"गृहनिर्माण"}', 5),`);
lines.push(`  ('disability', '{"en":"Persons with Disabilities","hi":"दिव्यांगजन","mr":"दिव्यांग व्यक्ती"}', 6),`);
lines.push(`  ('women-child', '{"en":"Women & Child Welfare","hi":"महिला एवं बाल कल्याण","mr":"महिला व बाल कल्याण"}', 7),`);
lines.push(`  ('employment', '{"en":"Employment & Skill Development","hi":"रोज़गार एवं कौशल विकास","mr":"रोजगार व कौशल्य विकास"}', 8)`);
lines.push(`ON CONFLICT (id) DO NOTHING;`);
lines.push(``);

lines.push(`INSERT INTO public.document_types (id, label, masked, official_url, expected_fields) VALUES`);
lines.push(`  ('aadhaar', '{"en":"Aadhaar card","hi":"आधार कार्ड","mr":"आधार कार्ड"}', TRUE, 'https://uidai.gov.in/', ARRAY['fullName','dob','idNumber','address']),`);
lines.push(`  ('age_proof', '{"en":"Age proof","hi":"आयु प्रमाण","mr":"वय पुरावा"}', FALSE, NULL, ARRAY['fullName','dob']),`);
lines.push(`  ('address_proof', '{"en":"Address proof","hi":"पते का प्रमाण","mr":"पत्त्याचा पुरावा"}', FALSE, NULL, ARRAY['fullName','address']),`);
lines.push(`  ('income_certificate', '{"en":"Income certificate","hi":"आय प्रमाणपत्र","mr":"उत्पन्नाचा दाखला"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','annualIncome','issueDate','validTill']),`);
lines.push(`  ('bank_passbook', '{"en":"Bank passbook","hi":"बैंक पासबुक","mr":"बँक पासबुक"}', TRUE, NULL, ARRAY['fullName','accountNumber','ifsc']),`);
lines.push(`  ('caste_certificate', '{"en":"Caste certificate","hi":"जाति प्रमाणपत्र","mr":"जात प्रमाणपत्र"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','category','issueDate']),`);
lines.push(`  ('disability_certificate', '{"en":"Disability certificate","hi":"दिव्यांगता प्रमाणपत्र","mr":"दिव्यांग प्रमाणपत्र"}', FALSE, 'https://www.swavlambancard.gov.in/', ARRAY['fullName','disabilityPercent','issueDate']),`);
lines.push(`  ('land_record', '{"en":"Land record (7/12)","hi":"भूमि अभिलेख (7/12)","mr":"जमीन अभिलेख (७/१२)"}', FALSE, 'https://bhulekh.mahabhumi.gov.in/', ARRAY['fullName','surveyNumber','area']),`);
lines.push(`  ('ration_card', '{"en":"Ration card","hi":"राशन कार्ड","mr":"रेशन कार्ड"}', FALSE, 'https://rcms.mahafood.gov.in/', ARRAY['fullName','cardNumber','cardType']),`);
lines.push(`  ('bpl_card', '{"en":"BPL card","hi":"बीपीएल कार्ड","mr":"बीपीएल कार्ड"}', FALSE, NULL, ARRAY['fullName','cardNumber']),`);
lines.push(`  ('photo', '{"en":"Photograph","hi":"फ़ोटो","mr":"फोटो"}', FALSE, NULL, ARRAY[]::TEXT[]),`);
lines.push(`  ('marksheet', '{"en":"Marksheet","hi":"अंकतालिका","mr":"गुणपत्रिका"}', FALSE, NULL, ARRAY['fullName','percentage','year']),`);
lines.push(`  ('admission_proof', '{"en":"Admission proof","hi":"प्रवेश प्रमाण","mr":"प्रवेश पुरावा"}', FALSE, NULL, ARRAY['fullName','institution','course']),`);
lines.push(`  ('domicile', '{"en":"Domicile certificate","hi":"अधिवास प्रमाणपत्र","mr":"अधिवास प्रमाणपत्र"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','address']),`);
lines.push(`  ('death_certificate', '{"en":"Death certificate","hi":"मृत्यु प्रमाणपत्र","mr":"मृत्यू दाखला"}', FALSE, NULL, ARRAY['fullName','issueDate']),`);
lines.push(`  ('birth_certificate', '{"en":"Birth certificate","hi":"जन्म प्रमाणपत्र","mr":"जन्म दाखला"}', FALSE, NULL, ARRAY['fullName','dob']),`);
lines.push(`  ('other', '{"en":"Other document","hi":"अन्य दस्तावेज़","mr":"इतर कागदपत्र"}', FALSE, NULL, ARRAY[]::TEXT[])`);
lines.push(`ON CONFLICT (id) DO NOTHING;`);
lines.push(``);

lines.push(`INSERT INTO public.root_cause_taxonomy (code, category, label, description) VALUES`);
lines.push(`  ('awareness_barrier', 'Awareness barrier', '{"en":"Lack of scheme awareness","hi":"योजना की जानकारी का अभाव","mr":"योजनेच्या माहितीचा अभाव"}', '{"en":"Citizen was unaware of applicable welfare programs"}'),`);
lines.push(`  ('language_barrier', 'Language barrier', '{"en":"Language or script difficulty","hi":"भाषा या लिपि की कठिनाई","mr":"भाषा किंवा लिपीची अडचण"}', '{"en":"Difficulty understanding forms or guidelines in regional languages"}'),`);
lines.push(`  ('eligibility_uncertainty', 'Eligibility uncertainty', '{"en":"Unclear eligibility threshold","hi":"पात्रता मानदंड अस्पष्ट","mr":"पात्रतेचे निकष अस्पष्ट"}', '{"en":"Profile fields missing or approximate income straddles threshold"}'),`);
lines.push(`  ('document_missing', 'Missing documentation', '{"en":"Required document missing","hi":"आवश्यक दस्तावेज़ अनुपलब्ध","mr":"आवश्यक कागदपत्र उपलब्ध नाही"}', '{"en":"Required supporting certificate not uploaded yet"}'),`);
lines.push(`  ('document_invalid', 'Document inconsistency', '{"en":"Document mismatch or quality issue","hi":"दस्तावेज़ में विसंगति या गुणवत्ता समस्या","mr":"कागदपत्रात विसंगती किंवा अस्पष्टता"}', '{"en":"Name mismatch, expiry, blur, or missing pages"}'),`);
lines.push(`  ('validation_failure', 'Form complexity', '{"en":"Form format or field error","hi":"फ़ॉर्म प्रारूप त्रुटि","mr":"अर्ज भरताना तांत्रिक चूक"}', '{"en":"Repeated validation errors on structured fields like IFSC or Aadhaar"}'),`);
lines.push(`  ('digital_access_barrier', 'Digital access barrier', '{"en":"Digital literacy or connectivity barrier","hi":"डिजिटल पहुँच की बाधा","mr":"डिजिटल साधनांची अडचण"}', '{"en":"Assisted operator or voice mode requested"}'),`);
lines.push(`  ('verification_delay', 'Verification delay', '{"en":"Verification backlog","hi":"सत्यापन लंबित","mr":"पडताळणी प्रलंबित"}', '{"en":"Application waiting beyond published timeline"}'),`);
lines.push(`  ('department_backlog', 'Department backlog', '{"en":"Simulated department queue backlog","hi":"विभागीय समीक्षा कतार","mr":"विभागीय पुनरावलोकन रांग"}', '{"en":"Sandbox application awaiting officer review"}'),`);
lines.push(`  ('communication_gap', 'Communication gap', '{"en":"Unclear notice or status update","hi":"अस्पष्ट नोटिस या स्थिति","mr":"अस्पष्ट नोटीस किंवा स्थिती"}', '{"en":"Citizen needed plain-language explanation of notice"}')`);
lines.push(`ON CONFLICT (code) DO NOTHING;`);
lines.push(``);

lines.push(`INSERT INTO public.demo_workspaces (id, name, is_default) VALUES ('demo-root-probe', 'Root Probe 2026 Default Demo Workspace', TRUE) ON CONFLICT (id) DO NOTHING;`);
lines.push(`INSERT INTO public.demo_scenarios (id, title, description, target_status, reason_code) VALUES`);
lines.push(`  ('scn-approve', 'Smooth approval & disbursement', 'Advances synthetic application through verification, approval, and sandbox benefit receipt.', 'approved', NULL),`);
lines.push(`  ('scn-doc-verify', 'Awaiting document verification', 'Places synthetic application in verification stage pending income certificate review.', 'verification', 'income_certificate_pending'),`);
lines.push(`  ('scn-delay', 'Delayed beyond timeline', 'Simulates an overdue department review for delay diagnosis testing.', 'department_review', 'department_backlog'),`);
lines.push(`  ('scn-correction', 'Correction requested (name/doc mismatch)', 'Returns application with a synthetic correction notice and 15-day deadline.', 'correction_requested', 'name_mismatch'),`);
lines.push(`  ('scn-reject', 'Rejected for unmet criterion', 'Simulates a sandbox rejection with actionable recovery alternatives.', 'rejected', 'unmet_income_criterion'),`);
lines.push(`  ('scn-benefit', 'Completed benefit receipt & renewal', 'Marks sandbox disbursement complete and schedules a renewal reminder.', 'benefit_received', NULL)`);
lines.push(`ON CONFLICT (id) DO NOTHING;`);
lines.push(`INSERT INTO public.system_settings (key, value) VALUES ('gov_adapter_mode', '"sandbox"'), ('small_cell_suppression_k', '5'), ('max_upload_bytes', '10485760'), ('demo_disclaimer_enabled', 'true') ON CONFLICT (key) DO NOTHING;`);
lines.push(``);

lines.push(`-- ----------------------------------------------------------------------------`);
lines.push(`-- SEED ALL ${SCHEMES.length} SYNTHETIC SCHEMES`);
lines.push(`-- ----------------------------------------------------------------------------`);
for (const s of SCHEMES) {
  lines.push(
    `INSERT INTO public.schemes (id, category_id, jurisdiction, publication, verified, current_version, capability, template_id, deadline, processing_days, official_apply_url, image_url, tags, is_demo) VALUES (${sqlStr(s.id)}, ${sqlStr(s.category)}, ${sqlStr(s.jurisdiction)}, ${sqlStr(s.publication)}, ${s.verified ? "TRUE" : "FALSE"}, ${s.version}, ${sqlStr(s.capability)}, ${sqlStr(s.templateId)}, ${sqlStr(s.deadline)}, ${s.processingDays ?? "NULL"}, ${sqlStr(s.officialApplyUrl)}, ${sqlStr(s.image)}, ${sqlTextArray(s.tags)}, TRUE) ON CONFLICT (id) DO NOTHING;`,
  );
  lines.push(
    `INSERT INTO public.scheme_versions (scheme_id, version, benefit, how_to_apply, reviewer, verification_note, checked_at, publication) VALUES (${sqlStr(s.id)}, ${s.version}, ${sqlJsonb(s.benefit)}, ${sqlJsonb(s.howToApply)}, ${sqlStr(s.reviewer)}, ${sqlStr(s.verificationNote)}, ${sqlStr(s.checkedAt)}::DATE, ${sqlStr(s.publication)}) ON CONFLICT (scheme_id, version) DO NOTHING;`,
  );
  for (const loc of ["en", "hi", "mr"] as const) {
    const title = s.title[loc] || s.title.en;
    const summary = s.summary[loc] || s.summary.en;
    const dept = s.department[loc] || s.department.en;
    lines.push(
      `INSERT INTO public.scheme_translations (scheme_id, version, locale, title, short_description, detailed_description, department_name) VALUES (${sqlStr(s.id)}, ${s.version}, ${sqlStr(loc)}, ${sqlStr(title)}, ${sqlStr(summary)}, ${sqlStr(summary)}, ${sqlStr(dept)}) ON CONFLICT (scheme_id, version, locale) DO NOTHING;`,
    );
  }
  lines.push(
    `INSERT INTO public.eligibility_rules (scheme_id, version, rule_tree, exclusion_scheme_ids) VALUES (${sqlStr(s.id)}, ${s.version}, ${sqlJsonb(s.rules)}, ${sqlTextArray(s.benefit.exclusiveWith ?? [])}) ON CONFLICT (scheme_id, version) DO NOTHING;`,
  );
  for (const d of s.documents) {
    lines.push(
      `INSERT INTO public.document_requirements (id, scheme_id, version, doc_type, necessity, alternatives, reason, condition_text) VALUES (${sqlStr(d.id)}, ${sqlStr(s.id)}, ${s.version}, ${sqlStr(d.docType)}, ${sqlStr(d.necessity)}, ${sqlTextArray(d.alternatives)}, ${sqlJsonb(d.reason)}, ${d.conditionText ? sqlJsonb(d.conditionText) : "NULL"}) ON CONFLICT (scheme_id, version, id) DO NOTHING;`,
    );
  }
}
lines.push(``);

lines.push(`-- ----------------------------------------------------------------------------`);
lines.push(`-- SEED ALL ${DEMO_USERS.length} DYNAMIC DEMO USERS & COMPLETED CITIZEN PROFILES`);
lines.push(`-- ----------------------------------------------------------------------------`);
for (const d of DEMO_USERS) {
  const uuid = USER_UUIDS[d.user.id];
  const role = ROLE_MAP[d.user.role] ?? "citizen";
  const email = d.user.email ?? `${d.user.id}@demo.example`;
  const p = PERSONA_ANSWERS[d.user.id];

  lines.push(
    `INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at) VALUES (${sqlStr(uuid)}::UUID, '00000000-0000-0000-0000-000000000000'::UUID, 'authenticated', 'authenticated', ${sqlStr(email)}, '', now(), '{"provider":"email","providers":["email"]}'::jsonb, ${sqlJsonb({ full_name: d.user.name, demo_id: d.user.id })}, now(), now()) ON CONFLICT (id) DO NOTHING;`,
  );
  lines.push(
    `INSERT INTO public.profiles (id, full_name, mobile, email, is_demo, demo_persona_id, account_status) VALUES (${sqlStr(uuid)}::UUID, ${sqlStr(d.user.name)}, ${d.user.mobile ? sqlStr(d.user.mobile) : "NULL"}, ${sqlStr(email)}, TRUE, ${sqlStr(d.user.id)}, 'active') ON CONFLICT (id) DO NOTHING;`,
  );
  lines.push(
    `INSERT INTO public.user_roles (user_id, role) VALUES (${sqlStr(uuid)}::UUID, ${sqlStr(role)}::public.saarthi_role) ON CONFLICT (user_id, role) DO NOTHING;`,
  );
  lines.push(
    `INSERT INTO public.user_preferences (user_id, locale, ui_mode, text_size, onboarding_mode, proactive_help) VALUES (${sqlStr(uuid)}::UUID, ${sqlStr(d.locale)}::public.saarthi_locale, 'standard', 'md', ${sqlStr(p?.mode ?? "manual")}, TRUE) ON CONFLICT (user_id) DO NOTHING;`,
  );

  if (d.user.role === "citizen" && p) {
    lines.push(
      `INSERT INTO public.citizen_profiles (id, owner_id, relationship, display_name, consent_to_process, consent_at, is_demo) VALUES (${sqlStr(d.user.id)}, ${sqlStr(uuid)}::UUID, 'self', ${sqlStr(d.user.name)}, TRUE, now(), TRUE) ON CONFLICT (id) DO NOTHING;`,
    );
    lines.push(
      `INSERT INTO public.onboarding_sessions (subject_id, current_question_id, mode, completed_at) VALUES (${sqlStr(d.user.id)}, NULL, ${sqlStr(p.mode)}, now()) ON CONFLICT (subject_id) DO NOTHING;`,
    );
    for (const [k, val] of Object.entries(p.answers)) {
      lines.push(
        `INSERT INTO public.profile_field_values (subject_id, field_key, value, status, provenance) VALUES (${sqlStr(d.user.id)}, ${sqlStr(k)}, ${sqlJsonb(val)}, 'known'::public.saarthi_answer_status, 'self-reported'::public.saarthi_provenance) ON CONFLICT (subject_id, field_key) DO UPDATE SET value = EXCLUDED.value, updated_at = now();`,
      );
    }
  }
}

const demoApps = buildDemoApplications();
lines.push(``);
lines.push(`-- ----------------------------------------------------------------------------`);
lines.push(`-- SEED ${demoApps.length} MULTI-STEP DEMO APPLICATIONS (4-5 CHRONOLOGICAL STEPS EACH)`);
lines.push(`-- ----------------------------------------------------------------------------`);
for (const app of demoApps) {
  const ownerUuid = USER_UUIDS[app.ownerId];
  const ver = app.versions[0];
  const consent = app.consents[0];
  const sub = app.submissions[0];

  lines.push(
    `INSERT INTO public.applications (id, owner_id, subject_id, scheme_id, scheme_version, mode, status, current_version_id, draft_revision, is_demo, created_at, updated_at) VALUES (${sqlStr(app.id)}, ${sqlStr(ownerUuid)}::UUID, ${sqlStr(app.subjectId)}, ${sqlStr(app.schemeId)}, ${app.schemeVersion}, ${sqlStr(app.mode)}, ${sqlStr(app.status)}::public.saarthi_app_status, ${sqlStr(app.currentVersionId)}, ${app.draftRevision}, TRUE, ${sqlStr(app.createdAt)}::TIMESTAMPTZ, ${sqlStr(app.updatedAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
  );
  lines.push(
    `INSERT INTO public.application_draft_versions (id, application_id, version, form_values, doc_refs, field_provenance, reason, locked, snapshot_hash, created_at) VALUES (${sqlStr(ver.id)}, ${sqlStr(app.id)}, ${ver.version}, ${sqlJsonb(ver.form)}, ${sqlJsonb(ver.docRefs)}, ${sqlJsonb(ver.fieldProvenance)}, ${sqlStr(ver.reason)}, TRUE, ${ver.snapshotHash ? sqlStr(ver.snapshotHash) : "NULL"}, ${sqlStr(ver.createdAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
  );
  if (consent) {
    lines.push(
      `INSERT INTO public.application_consents (id, application_id, version_id, actor_id, purpose, snapshot_hash, valid, created_at) VALUES (${sqlStr(consent.id)}, ${sqlStr(app.id)}, ${sqlStr(consent.versionId)}, ${sqlStr(ownerUuid)}::UUID, ${sqlStr(consent.purpose)}, ${sqlStr(consent.snapshotHash)}, TRUE, ${sqlStr(consent.timestamp)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
  }
  if (sub && sub.externalRef && sub.receiptId) {
    lines.push(
      `INSERT INTO public.application_submissions (id, application_id, version_id, mode, idempotency_key, external_ref, status, receipt_id, created_at) VALUES (${sqlStr(sub.id)}, ${sqlStr(app.id)}, ${sqlStr(sub.versionId)}, 'sandbox'::public.saarthi_submission_mode, ${sqlStr(sub.idempotencyKey)}, ${sqlStr(sub.externalRef)}, ${sqlStr(sub.status)}, ${sqlStr(sub.receiptId)}, ${sqlStr(sub.createdAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
    lines.push(
      `INSERT INTO public.application_receipts (id, application_id, submission_id, external_ref, is_demo, snapshot, issued_at) VALUES (${sqlStr(sub.receiptId)}, ${sqlStr(app.id)}, ${sqlStr(sub.id)}, ${sqlStr(sub.externalRef)}, TRUE, ${sqlJsonb(ver.form)}, ${sqlStr(sub.createdAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
    lines.push(
      `INSERT INTO public.government_sandbox_applications (id, application_id, scheme_id, department_name, status, submitted_snapshot, created_at, updated_at) VALUES (${sqlStr(sub.externalRef)}, ${sqlStr(app.id)}, ${sqlStr(app.schemeId)}, 'Demo Welfare Department', ${sqlStr(app.status)}::public.saarthi_app_status, ${sqlJsonb(ver)}, ${sqlStr(app.createdAt)}::TIMESTAMPTZ, ${sqlStr(app.updatedAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
  }
  for (const ev of app.statusEvents) {
    lines.push(
      `INSERT INTO public.application_status_history (id, application_id, raw_status, normalized_status, source, reason, observed_at) VALUES (${sqlStr(ev.id)}, ${sqlStr(app.id)}, ${sqlStr(ev.rawStatus)}, ${sqlStr(ev.normalizedStatus)}::public.saarthi_app_status, ${sqlStr(ev.source)}, ${ev.reason ? sqlStr(ev.reason) : "NULL"}, ${sqlStr(ev.observedAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
    if (sub?.externalRef) {
      lines.push(
        `INSERT INTO public.government_sandbox_status_events (sandbox_application_id, status, message, reason_code, actor_role, created_at) VALUES (${sqlStr(sub.externalRef)}, ${sqlStr(ev.normalizedStatus)}::public.saarthi_app_status, ${sqlStr(ev.rawStatus)}, ${ev.reason ? sqlStr(ev.reason) : "NULL"}, ${ev.source === "citizen" ? "'citizen'" : "'officer'"}, ${sqlStr(ev.observedAt)}::TIMESTAMPTZ);`,
      );
    }
  }
  for (const nt of app.notices) {
    lines.push(
      `INSERT INTO public.application_corrections (id, application_id, source, raw_text, reason_summary, deadline, missing_fields, received_at) VALUES (${sqlStr(nt.id)}, ${sqlStr(app.id)}, ${sqlStr(nt.source)}, ${sqlStr(nt.rawText)}, ${sqlStr(nt.reasonSummary)}, ${nt.deadline ? `${sqlStr(nt.deadline)}::DATE` : "NULL"}, ${sqlTextArray(nt.missingFields)}, ${sqlStr(nt.receivedAt)}::TIMESTAMPTZ) ON CONFLICT (id) DO NOTHING;`,
    );
  }
  for (const br of app.benefitRecords) {
    lines.push(
      `INSERT INTO public.benefit_records (id, application_id, kind, amount, record_date, source, note) VALUES (${sqlStr(br.id)}, ${sqlStr(app.id)}, ${sqlStr(br.kind)}, ${br.amount ?? "NULL"}, ${sqlStr(br.date)}::DATE, ${sqlStr(br.source)}, ${br.note ? sqlStr(br.note) : "NULL"}) ON CONFLICT (id) DO NOTHING;`,
    );
  }
}

const outPath = path.resolve("supabase/seed/seed.sql");
fs.writeFileSync(outPath, lines.join("\n") + "\n", "utf8");
console.log(`Wrote ${lines.length} SQL lines (${SCHEMES.length} schemes, ${DEMO_USERS.length} users) to ${outPath}`);
