import type {
  Application, ApplicationStatus, BenefitRecord, DocRequirement, FormSchema, Group, Notice, Scheme, SchemeCategory, Jurisdiction,
} from "@/lib/types";

export interface SchemeUpdateSummary {
  schemeId: string;
  previousVersion: number;
  newVersion: number;
  changeType: "new_scheme" | "rules_updated" | "documents_modified" | "retired" | "deadline_updated";
  summary: string;
  detectedAt: string;
}

export interface CatalogueSyncReport {
  syncId: string;
  adapterMode: "sandbox" | "handoff" | "live";
  newSchemes: number;
  updatedSchemes: number;
  retiredSchemes: number;
  changes: SchemeUpdateSummary[];
  syncedAt: string;
  isDemo: boolean;
}

export interface SandboxSubmitInput {
  application: Application;
  snapshot: Record<string, unknown>;
  idempotencyKey: string;
  actorId: string;
  simulate?: "ok" | "timeout_received" | "timeout_lost";
}

export interface SandboxSubmitResult {
  status: "confirmed" | "uncertain" | "failed";
  externalRef: string | null;
  receiptId: string | null;
  deduped: boolean;
  isDemo: boolean;
  message: string;
}

export interface GrievanceSubmitInput {
  applicationId: string;
  ownerId: string;
  channel: "portal" | "email" | "whatsapp";
  letterText: string;
}

export interface GrievanceRecord {
  id: string;
  applicationId: string;
  channel: "portal" | "email" | "whatsapp";
  status: "draft" | "submitted_sandbox" | "acknowledged_sandbox" | "resolved_sandbox";
  sandboxResponse: string | null;
  isDemo: boolean;
  createdAt: string;
}

export interface DisbursementInfo {
  applicationId: string;
  approved: boolean;
  expectedAmount: number | null;
  benefitType: string;
  status: "not_applicable" | "pending_disbursement" | "disbursed_sandbox" | "citizen_confirmed";
  instalments: BenefitRecord[];
  isDemo: boolean;
}

export interface RenewalInfo {
  schemeId: string;
  renewalRequired: boolean;
  frequency: string;
  nextDueDate: string | null;
  reverificationRequirements: string[];
  isDemo: boolean;
}

export interface GovernmentServiceProvider {
  readonly mode: "sandbox" | "handoff" | "live";
  readonly isOfficial: boolean;

  fetchSchemes(filters?: { category?: SchemeCategory; jurisdiction?: Jurisdiction; query?: string }): Promise<Scheme[]>;
  fetchSchemeDetails(schemeId: string): Promise<Scheme | null>;
  fetchEligibilityRules(schemeId: string, version?: number): Promise<Group | null>;
  fetchRequiredDocuments(schemeId: string): Promise<DocRequirement[]>;
  fetchApplicationFormSchema(templateId: string): Promise<FormSchema>;
  fetchSchemeUpdates(): Promise<CatalogueSyncReport>;
  submitApplication(input: SandboxSubmitInput): Promise<SandboxSubmitResult>;
  fetchApplicationStatus(applicationId: string): Promise<{
    applicationId: string;
    status: ApplicationStatus;
    rawStatus: string;
    source: "official" | "citizen" | "demo";
    updatedAt: string;
    isDemo: boolean;
  } | null>;
  fetchCorrectionRequests(applicationId: string): Promise<Notice[]>;
  fetchRejectionReasons(applicationId: string): Promise<{
    rejected: boolean;
    reasonCode: string | null;
    rawReason: string | null;
    canAppeal: boolean;
    canReapply: boolean;
    isDemo: boolean;
  }>;
  fetchExpectedTimeline(schemeId: string): Promise<{ processingDays: number | null; note: string }>;
  submitGrievance(input: GrievanceSubmitInput): Promise<GrievanceRecord>;
  fetchDisbursementInfo(applicationId: string): Promise<DisbursementInfo>;
  fetchRenewalRequirements(schemeId: string, applicationId?: string): Promise<RenewalInfo>;
}
