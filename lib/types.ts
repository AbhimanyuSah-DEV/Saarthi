/**
 * Saarthi shared domain types. This file is the CONTRACT between feature areas.
 * Mirrors the data model in the PDF (§17) but is mock-backed in the frontend phase.
 * Do not rename existing exports; additive changes only.
 */

export type Locale = "en" | "hi" | "mr";
export type LocalText = { en: string; hi?: string; mr?: string };
export type Role = "citizen" | "operator" | "admin" | "officer";
export type UiMode = "easy" | "standard";

/* ------------------------------ Profile ------------------------------ */
export type Provenance = "self-reported" | "extracted" | "reviewed";
export type AnswerStatus = "known" | "unknown" | "skipped";
export type AnswerValue = string | number | boolean | string[] | null;

export interface ProfileAnswer {
  value: AnswerValue;
  /** unknown/skipped are explicit values. A blank is NEVER interpreted as "No". */
  status: AnswerStatus;
  provenance: Provenance;
  updatedAt: string;
}
export type ProfileAnswers = Record<string, ProfileAnswer>;

export type Relationship = "self" | "spouse" | "child" | "parent" | "sibling" | "other";

export interface SubjectProfile {
  id: string; // === userId for self; uuid for dependents
  ownerId: string;
  relationship: Relationship;
  displayName: string;
  answers: ProfileAnswers;
  /** Onboarding resume pointer. */
  onboarding: {
    currentQuestionId: string | null;
    completedAt: string | null;
    mode: "manual" | "voice";
  };
  consentToProcess: boolean; // explicit consent for processing this person's data
  consentAt: string | null;
  updatedAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  mobile?: string;
  email?: string;
  role: Role;
  isDemo: boolean; // synthetic accounts only; isolated from real ones
  createdAt: string;
}

/* ------------------------------ Schemes ------------------------------ */
export type SchemeCategory =
  | "pension" | "education" | "farming" | "healthcare"
  | "housing" | "disability" | "women-child" | "employment";
export type Jurisdiction = "central" | "maharashtra";
export type SubmissionMode = "live" | "handoff" | "sandbox";

export type Op = "eq" | "neq" | "in" | "notIn" | "gte" | "lte" | "gt" | "lt" | "between" | "present";
export type CondResult = "MET" | "UNMET" | "UNKNOWN";
export type OverallResult = "DOES_NOT_MATCH" | "APPEARS_TO_MATCH" | "NEEDS_INFO";

export interface Condition {
  kind: "condition";
  id: string;
  /** profile field key, or derived `age`. See lib/profile-fields.ts */
  field: string;
  op: Op;
  value?: AnswerValue | number[];
  mandatory: boolean;
  ruleText: LocalText;
}
export interface Group {
  kind: "group";
  type: "AND" | "OR";
  items: (Condition | Group)[];
}
export type RuleNode = Condition | Group;

export type DocType =
  | "aadhaar" | "age_proof" | "address_proof" | "income_certificate" | "bank_passbook"
  | "caste_certificate" | "disability_certificate" | "land_record" | "ration_card"
  | "bpl_card" | "photo" | "marksheet" | "admission_proof" | "domicile"
  | "death_certificate" | "birth_certificate" | "other";

export interface DocRequirement {
  id: string;
  docType: DocType;
  necessity: "required" | "optional" | "conditional";
  /** human explanation of when a conditional doc applies */
  conditionText?: LocalText;
  reason: LocalText;
  /** other doc types that can satisfy this requirement */
  alternatives: DocType[];
}

export interface Benefit {
  type: "cash" | "in-kind" | "insurance" | "one-time" | "service";
  amount: number | null; // INR, null when not certain
  amountMax?: number | null;
  frequency?: "monthly" | "quarterly" | "yearly" | "one-time";
  description: LocalText;
  /** true when amount can be added to other comparable cash benefits (calculator) */
  comparable: boolean;
  /** false => uncertain amount, never summed into a total */
  certain: boolean;
  /** schemes that cannot be received together (avoid double counting) */
  exclusiveWith?: string[];
}

export type SchemePublication = "unverified" | "published" | "expired" | "retired";

export interface Scheme {
  id: string;
  title: LocalText;
  department: LocalText;
  jurisdiction: Jurisdiction;
  category: SchemeCategory;
  summary: LocalText;
  benefit: Benefit;
  rules: Group;
  documents: DocRequirement[];
  howToApply: LocalText[];
  /** when `rolling` there is no fixed deadline */
  deadline: "rolling" | string;
  /** published processing timeline in days, if any (never invent) */
  processingDays: number | null;
  officialApplyUrl: string;
  sourceUrl: string;
  /** publication date of the source text when known, else null */
  sourceDate: string | null;
  /** date the team last checked/drafted this record */
  checkedAt: string;
  version: number;
  reviewer: string;
  publication: SchemePublication;
  /** false => UI shows the "Demo data - verify against official guideline" flag */
  verified: boolean;
  verificationNote: string;
  /** which submission routes exist for this scheme (adapter capability flag) */
  capability: SubmissionMode;
  /** form template id, see data/form-schemas.ts: pension | scholarship | farmer | generic */
  templateId: string;
  /** image used on cards */
  image: string;
  /** natural-language need keywords for search */
  tags: string[];
}

export interface ConditionEvidence {
  conditionId: string;
  field: string;
  result: CondResult;
  observed: AnswerValue | { min: number; max: number } | undefined;
  observedLabel: string; // human readable, localised by caller via t()
  ruleText: LocalText;
  mandatory: boolean;
  sourceUrl: string;
  sourceDate: string | null;
  checkedAt: string;
}
export interface EligibilityResult {
  schemeId: string;
  overall: OverallResult;
  evidence: ConditionEvidence[];
  unmetMandatory: ConditionEvidence[];
  unknownMandatory: ConditionEvidence[];
  evaluatedAt: string;
  /** true when any evidence is UNKNOWN: result is provisional */
  provisional: boolean;
}

/* ------------------------------ Documents ------------------------------ */
export type DocStatus = "uploaded" | "reviewed" | "needs_attention" | "expired" | "missing";
export interface ExtractedField {
  key: string;
  label: string;
  value: string;
  confidence: number; // 0..1
  masked?: boolean; // identity/bank numbers are masked in UI
  needsConfirmation?: boolean;
  confirmed?: boolean;
}
export interface DocIssue {
  code:
    | "blur" | "missing_page" | "duplicate" | "expired"
    | "name_mismatch" | "dob_mismatch" | "address_mismatch" | "low_confidence" | "unsupported";
  severity: "warning" | "blocking";
  field?: string;
  message: LocalText;
  resolved?: boolean;
}
export interface DocumentVersion {
  id: string;
  documentId: string;
  version: number;
  fileName: string;
  mime: string;
  size: number;
  hash: string;
  extraction: ExtractedField[];
  issues: DocIssue[];
  reviewStatus: "pending" | "reviewed";
  createdAt: string;
  /** number of pages/images grouped into this version (camera capture); undefined = 1 */
  pages?: number;
}
export interface VaultDocument {
  id: string;
  ownerId: string; // subject id
  type: DocType;
  status: DocStatus;
  expiresAt: string | null; // never fabricated
  currentVersionId: string;
  versions: DocumentVersion[];
  source: "upload" | "camera" | "demo";
  createdAt: string;
}

/* ------------------------------ Forms & Applications ------------------------------ */
export type FieldType = "text" | "textarea" | "date" | "number" | "select" | "radio" | "checkbox" | "phone";
export interface FormField {
  id: string;
  section: string;
  type: FieldType;
  label: LocalText;
  help?: LocalText;
  required: boolean;
  options?: { value: string; label: LocalText }[];
  pattern?: string; // regex source
  patternMessage?: LocalText;
  min?: number;
  max?: number;
  showIf?: { field: string; equals?: AnswerValue; in?: AnswerValue[] };
  /** prefill from confirmed profile (key in lib/profile-fields.ts) */
  profileKey?: string;
  /** document requirement satisfied/linked by this field */
  docType?: DocType;
  /** mask in read-aloud/preview by default (Aadhaar, bank, etc.) */
  sensitive?: boolean;
}
export interface FormSchema {
  id: string; // pension | scholarship | farmer | generic
  version: number;
  title: LocalText;
  sections: { id: string; title: LocalText }[];
  fields: FormField[];
  recipientAuthority: LocalText;
}

export type ApplicationStatus =
  | "draft" | "ready_for_review" | "consent_recorded" | "handoff_pending" | "submission_pending"
  | "submitted" | "verification" | "department_review" | "correction_requested"
  | "approved" | "rejected" | "disbursement_pending" | "benefit_received" | "closed" | "withdrawn";
export type StatusSource = "official" | "citizen" | "demo";

export interface ApplicationVersion {
  id: string;
  version: number;
  form: Record<string, AnswerValue>;
  /** requirementId -> document version id (exact version snapshot) */
  docRefs: Record<string, string>;
  fieldProvenance: Record<string, Provenance | "ai-proposed" | "manual">;
  createdAt: string;
  reason: "initial" | "correction";
  supersedes: string | null;
  /** immutable once submitted */
  locked: boolean;
  snapshotHash: string | null;
}
export interface Consent {
  id: string;
  applicationId: string;
  versionId: string;
  actorId: string;
  purpose: string;
  snapshotHash: string;
  timestamp: string;
  valid: boolean;
  invalidatedAt: string | null;
  invalidatedReason?: string;
}
export interface Submission {
  id: string;
  applicationId: string;
  versionId: string;
  mode: SubmissionMode;
  idempotencyKey: string;
  externalRef: string | null; // official reference; sandbox ones start with DEMO-
  status: "pending" | "confirmed" | "uncertain" | "failed";
  receiptId: string | null;
  createdAt: string;
  note?: string;
}
export interface StatusEvent {
  id: string;
  applicationId: string;
  rawStatus: string; // original agency message preserved
  normalizedStatus: ApplicationStatus;
  source: StatusSource;
  observedAt: string;
  reason?: string;
}
export interface Notice {
  id: string;
  applicationId: string;
  rawText: string;
  source: "demo-official" | "citizen-imported";
  reasonSummary: string;
  deadline: string | null;
  missingFields: string[];
  receivedAt: string;
}
export interface BenefitRecord {
  id: string;
  kind: "receipt" | "instalment" | "renewal" | "reverification";
  amount: number | null;
  date: string;
  source: "official" | "citizen";
  note?: string;
}
export interface Application {
  id: string; // sandbox ids start with DEMO-
  ownerId: string;
  subjectId: string; // self or dependent profile
  schemeId: string;
  schemeVersion: number;
  mode: "manual" | "ai";
  status: ApplicationStatus;
  versions: ApplicationVersion[];
  currentVersionId: string;
  /** optimistic concurrency for draft updates */
  draftRevision: number;
  consents: Consent[];
  submissions: Submission[];
  statusEvents: StatusEvent[];
  notices: Notice[];
  benefitRecords: BenefitRecord[];
  parentApplicationId: string | null;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

/* ------------------------------ Notifications ------------------------------ */
export type Channel = "inapp" | "sms" | "whatsapp" | "email" | "push" | "voice";
export type ChannelDelivery = "queued" | "sent" | "delivered" | "failed" | "simulated" | "disabled";
export type NotificationKind =
  | "new_match" | "deadline" | "document" | "draft_reminder" | "receipt" | "status"
  | "correction" | "delay" | "decision" | "disbursement" | "renewal" | "family" | "system";
export interface AppNotification {
  id: string;
  userId: string;
  eventKey: string;
  kind: NotificationKind;
  title: LocalText;
  body: LocalText;
  /** Deep link (requires login). */
  href?: string;
  createdAt: string;
  readAt: string | null;
  delivery: Partial<Record<Channel, ChannelDelivery>>;
  isDemo: boolean;
}
export interface NotificationPrefs {
  channels: Record<Channel, boolean>;
  quietHours: { enabled: boolean; from: string; to: string };
  frequency: "instant" | "daily";
}

/* ------------------------------ Analytics / audit ------------------------------ */
export type BarrierStage =
  | "onboarding" | "matching" | "documents" | "draft" | "review" | "submitted" | "correction" | "resolved";
export type BarrierReason =
  | "onboarding_abandoned" | "unknown_criterion" | "document_missing" | "document_invalid"
  | "validation_failure" | "assistance_requested" | "correction_reason" | "other";
export interface BarrierEvent {
  id: string;
  schemeId: string | null;
  stage: BarrierStage;
  reason: BarrierReason;
  detail?: string; // taxonomy code only, never PII
  language: Locale;
  region: string; // coarse (state)
  source: "observed" | "demo";
  occurredAt: string;
}
export interface AuditEvent {
  id: string;
  actorId: string;
  action: string;
  resourceId: string | null;
  timestamp: string;
  meta?: Record<string, string | number | boolean>;
}

/* ------------------------------ Access / assisted service ------------------------------ */
export type GrantScope = "view_profile" | "upload_docs" | "draft_application" | "view_status";
export interface AccessGrant {
  id: string;
  subjectId: string; // citizen (or dependent) who grants
  granteeId: string; // operator or family member user id
  granteeLabel: string;
  granteeKind: "operator" | "family";
  scopes: GrantScope[];
  purpose: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
  accepted: boolean;
  notifyScopes?: boolean;
  /* additive (area G): invitation flow */
  /** user id of the citizen who created the grant (owner of `subjectId`) */
  grantorId?: string;
  /** single-use invitation / reference code (NOT Aadhaar), e.g. SAR-7K2M-9QXA */
  inviteCode?: string;
  /** normalised verified contact a family invite was sent to (digits of mobile, or lower-case e-mail) */
  granteeContact?: string;
  acceptedAt?: string | null;
}

/* ------------------------------ AI context (PDF §12) ------------------------------ */
export interface AiContext {
  route: string;
  step?: string;
  selectedSchemeId?: string;
  applicationId?: string;
  locale: Locale;
  /** safe summary only: no identifiers, no sensitive fields */
  profileSummary: Record<string, string | number | boolean>;
  validationErrors: string[];
  documentMeta: { type: DocType; status: DocStatus }[];
  applicationStatus?: ApplicationStatus;
}
