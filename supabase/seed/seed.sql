-- ============================================================================
-- SAARTHI — Reproducible Seed Data (Categories, Taxonomy, Demo Scenarios, Templates)
-- ============================================================================

INSERT INTO public.scheme_categories (id, label, sort_order) VALUES
  ('pension', '{"en":"Pension","hi":"पेंशन","mr":"निवृत्तिवेतन"}', 1),
  ('education', '{"en":"Education & Scholarships","hi":"शिक्षा एवं छात्रवृत्ति","mr":"शिक्षण व शिष्यवृत्ती"}', 2),
  ('farming', '{"en":"Agriculture & Farmers","hi":"कृषि एवं किसान","mr":"कृषी व शेतकरी"}', 3),
  ('healthcare', '{"en":"Healthcare","hi":"स्वास्थ्य सेवा","mr":"आरोग्य सेवा"}', 4),
  ('housing', '{"en":"Housing","hi":"आवास","mr":"गृहनिर्माण"}', 5),
  ('disability', '{"en":"Persons with Disabilities","hi":"दिव्यांगजन","mr":"दिव्यांग व्यक्ती"}', 6),
  ('women-child', '{"en":"Women & Child Welfare","hi":"महिला एवं बाल कल्याण","mr":"महिला व बाल कल्याण"}', 7),
  ('employment', '{"en":"Employment & Skill Development","hi":"रोज़गार एवं कौशल विकास","mr":"रोजगार व कौशल्य विकास"}', 8)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.document_types (id, label, masked, official_url, expected_fields) VALUES
  ('aadhaar', '{"en":"Aadhaar card","hi":"आधार कार्ड","mr":"आधार कार्ड"}', TRUE, 'https://uidai.gov.in/', ARRAY['fullName','dob','idNumber','address']),
  ('age_proof', '{"en":"Age proof","hi":"आयु प्रमाण","mr":"वय पुरावा"}', FALSE, NULL, ARRAY['fullName','dob']),
  ('address_proof', '{"en":"Address proof","hi":"पते का प्रमाण","mr":"पत्त्याचा पुरावा"}', FALSE, NULL, ARRAY['fullName','address']),
  ('income_certificate', '{"en":"Income certificate","hi":"आय प्रमाणपत्र","mr":"उत्पन्नाचा दाखला"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','annualIncome','issueDate','validTill']),
  ('bank_passbook', '{"en":"Bank passbook","hi":"बैंक पासबुक","mr":"बँक पासबुक"}', TRUE, NULL, ARRAY['fullName','accountNumber','ifsc']),
  ('caste_certificate', '{"en":"Caste certificate","hi":"जाति प्रमाणपत्र","mr":"जात प्रमाणपत्र"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','category','issueDate']),
  ('disability_certificate', '{"en":"Disability certificate","hi":"दिव्यांगता प्रमाणपत्र","mr":"दिव्यांग प्रमाणपत्र"}', FALSE, 'https://www.swavlambancard.gov.in/', ARRAY['fullName','disabilityPercent','issueDate']),
  ('land_record', '{"en":"Land record (7/12)","hi":"भूमि अभिलेख (7/12)","mr":"जमीन अभिलेख (७/१२)"}', FALSE, 'https://bhulekh.mahabhumi.gov.in/', ARRAY['fullName','surveyNumber','area']),
  ('ration_card', '{"en":"Ration card","hi":"राशन कार्ड","mr":"रेशन कार्ड"}', FALSE, 'https://rcms.mahafood.gov.in/', ARRAY['fullName','cardNumber','cardType']),
  ('bpl_card', '{"en":"BPL card","hi":"बीपीएल कार्ड","mr":"बीपीएल कार्ड"}', FALSE, NULL, ARRAY['fullName','cardNumber']),
  ('photo', '{"en":"Photograph","hi":"फ़ोटो","mr":"फोटो"}', FALSE, NULL, ARRAY[]::TEXT[]),
  ('marksheet', '{"en":"Marksheet","hi":"अंकतालिका","mr":"गुणपत्रिका"}', FALSE, NULL, ARRAY['fullName','percentage','year']),
  ('admission_proof', '{"en":"Admission proof","hi":"प्रवेश प्रमाण","mr":"प्रवेश पुरावा"}', FALSE, NULL, ARRAY['fullName','institution','course']),
  ('domicile', '{"en":"Domicile certificate","hi":"अधिवास प्रमाणपत्र","mr":"अधिवास प्रमाणपत्र"}', FALSE, 'https://aaplesarkar.mahaonline.gov.in/', ARRAY['fullName','address']),
  ('death_certificate', '{"en":"Death certificate","hi":"मृत्यु प्रमाणपत्र","mr":"मृत्यू दाखला"}', FALSE, NULL, ARRAY['fullName','issueDate']),
  ('birth_certificate', '{"en":"Birth certificate","hi":"जन्म प्रमाणपत्र","mr":"जन्म दाखला"}', FALSE, NULL, ARRAY['fullName','dob']),
  ('other', '{"en":"Other document","hi":"अन्य दस्तावेज़","mr":"इतर कागदपत्र"}', FALSE, NULL, ARRAY[]::TEXT[])
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.root_cause_taxonomy (code, category, label, description) VALUES
  ('awareness_barrier', 'Awareness barrier', '{"en":"Lack of scheme awareness","hi":"योजना की जानकारी का अभाव","mr":"योजनेच्या माहितीचा अभाव"}', '{"en":"Citizen was unaware of applicable welfare programs"}'),
  ('language_barrier', 'Language barrier', '{"en":"Language or script difficulty","hi":"भाषा या लिपि की कठिनाई","mr":"भाषा किंवा लिपीची अडचण"}', '{"en":"Difficulty understanding forms or guidelines in regional languages"}'),
  ('eligibility_uncertainty', 'Eligibility uncertainty', '{"en":"Unclear eligibility threshold","hi":"पात्रता मानदंड अस्पष्ट","mr":"पात्रतेचे निकष अस्पष्ट"}', '{"en":"Profile fields missing or approximate income straddles threshold"}'),
  ('document_missing', 'Missing documentation', '{"en":"Required document missing","hi":"आवश्यक दस्तावेज़ अनुपलब्ध","mr":"आवश्यक कागदपत्र उपलब्ध नाही"}', '{"en":"Required supporting certificate not uploaded yet"}'),
  ('document_invalid', 'Document inconsistency', '{"en":"Document mismatch or quality issue","hi":"दस्तावेज़ में विसंगति या गुणवत्ता समस्या","mr":"कागदपत्रात विसंगती किंवा अस्पष्टता"}', '{"en":"Name mismatch, expiry, blur, or missing pages"}'),
  ('validation_failure', 'Form complexity', '{"en":"Form format or field error","hi":"फ़ॉर्म प्रारूप त्रुटि","mr":"अर्ज भरताना तांत्रिक चूक"}', '{"en":"Repeated validation errors on structured fields like IFSC or Aadhaar"}'),
  ('digital_access_barrier', 'Digital access barrier', '{"en":"Digital literacy or connectivity barrier","hi":"डिजिटल पहुँच की बाधा","mr":"डिजिटल साधनांची अडचण"}', '{"en":"Assisted operator or voice mode requested"}'),
  ('verification_delay', 'Verification delay', '{"en":"Verification backlog","hi":"सत्यापन लंबित","mr":"पडताळणी प्रलंबित"}', '{"en":"Application waiting beyond published timeline"}'),
  ('department_backlog', 'Department backlog', '{"en":"Simulated department queue backlog","hi":"विभागीय समीक्षा कतार","mr":"विभागीय पुनरावलोकन रांग"}', '{"en":"Sandbox application awaiting officer review"}'),
  ('communication_gap', 'Communication gap', '{"en":"Unclear notice or status update","hi":"अस्पष्ट नोटिस या स्थिति","mr":"अस्पष्ट नोटीस किंवा स्थिती"}', '{"en":"Citizen needed plain-language explanation of notice"}')
ON CONFLICT (code) DO NOTHING;

INSERT INTO public.demo_workspaces (id, name, is_default) VALUES
  ('demo-root-probe', 'Root Probe 2026 Default Demo Workspace', TRUE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.demo_scenarios (id, title, description, target_status, reason_code) VALUES
  ('scn-approve', 'Smooth approval & disbursement', 'Advances synthetic application through verification, approval, and sandbox benefit receipt.', 'approved', NULL),
  ('scn-doc-verify', 'Awaiting document verification', 'Places synthetic application in verification stage pending income certificate review.', 'verification', 'income_certificate_pending'),
  ('scn-delay', 'Delayed beyond timeline', 'Simulates an overdue department review for delay diagnosis testing.', 'department_review', 'department_backlog'),
  ('scn-correction', 'Correction requested (name/doc mismatch)', 'Returns application with a synthetic correction notice and 15-day deadline.', 'correction_requested', 'name_mismatch'),
  ('scn-reject', 'Rejected for unmet criterion', 'Simulates a sandbox rejection with actionable recovery alternatives.', 'rejected', 'unmet_income_criterion'),
  ('scn-benefit', 'Completed benefit receipt & renewal', 'Marks sandbox disbursement complete and schedules a renewal reminder.', 'benefit_received', NULL)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.system_settings (key, value) VALUES
  ('gov_adapter_mode', '"sandbox"'),
  ('small_cell_suppression_k', '5'),
  ('max_upload_bytes', '10485760'),
  ('demo_disclaimer_enabled', 'true')
ON CONFLICT (key) DO NOTHING;
