import crypto from "node:crypto";
import { SCHEMES, getScheme } from "@/data/schemes.seed";
import { getFormSchema } from "@/data/form-schemas";
import { getLocalDb } from "@/server/db/local-sqlite";
import type {
  Application, ApplicationStatus, DocRequirement, FormSchema, Group, Jurisdiction, Notice, Scheme, SchemeCategory,
} from "@/lib/types";
import type {
  CatalogueSyncReport, DisbursementInfo, GovernmentServiceProvider, GrievanceRecord, GrievanceSubmitInput, RenewalInfo,
  SandboxSubmitInput, SandboxSubmitResult, SchemeUpdateSummary,
} from "./provider";

function demoId(prefix: string): string {
  const code = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `DEMO-${prefix}-${code}`;
}

/**
 * Persistent database-backed SandboxGovernmentProvider.
 * All records live in SQLite (or Supabase Postgres when configured) so statuses,
 * receipts, notices, grievances, and scheme versions persist across restarts.
 */
export class SandboxGovernmentProvider implements GovernmentServiceProvider {
  readonly mode = "sandbox" as const;
  readonly isOfficial = false;

  private ensureSchemesSeeded(): void {
    const db = getLocalDb();
    const countRow = db.prepare("SELECT COUNT(*) AS cnt FROM schemes_store").get();
    if (Number(countRow?.cnt ?? 0) === 0) {
      const now = new Date().toISOString();
      const stmt = db.prepare(
        "INSERT OR IGNORE INTO schemes_store (id, data_json, publication, verified, version, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
      );
      for (const s of SCHEMES) {
        stmt.run(s.id, JSON.stringify(s), s.publication, s.verified ? 1 : 0, s.version, now);
      }
    }
  }

  private getEffectiveSchemes(): Scheme[] {
    this.ensureSchemesSeeded();
    const db = getLocalDb();
    const rows = db.prepare("SELECT data_json FROM schemes_store").all();
    const adminRows = db.prepare("SELECT scheme_id, record_json FROM scheme_records_admin").all();
    const adminMap = new Map<string, Record<string, unknown>>();
    for (const r of adminRows) {
      try {
        adminMap.set(String(r.scheme_id), JSON.parse(String(r.record_json)));
      } catch {
        // ignore invalid override json
      }
    }

    const out: Scheme[] = [];
    for (const r of rows) {
      try {
        const s = JSON.parse(String(r.data_json)) as Scheme;
        const ov = adminMap.get(s.id);
        if (ov) {
          out.push({
            ...s,
            publication: (ov.publication as Scheme["publication"]) ?? s.publication,
            verified: typeof ov.verified === "boolean" ? ov.verified : s.verified,
            version: typeof ov.version === "number" ? ov.version : s.version,
            reviewer: typeof ov.reviewer === "string" ? ov.reviewer : s.reviewer,
            checkedAt: typeof ov.checkedAt === "string" ? ov.checkedAt : s.checkedAt,
            sourceUrl: typeof ov.sourceUrl === "string" ? ov.sourceUrl : s.sourceUrl,
            officialApplyUrl: typeof ov.officialApplyUrl === "string" ? ov.officialApplyUrl : s.officialApplyUrl,
            verificationNote: typeof ov.verificationNote === "string" ? ov.verificationNote : s.verificationNote,
            title: (ov.title as Scheme["title"]) ?? s.title,
            summary: (ov.summary as Scheme["summary"]) ?? s.summary,
          });
        } else {
          out.push(s);
        }
      } catch {
        // ignore malformed row
      }
    }
    return out;
  }

  async fetchSchemes(filters?: { category?: SchemeCategory; jurisdiction?: Jurisdiction; query?: string }): Promise<Scheme[]> {
    let list = this.getEffectiveSchemes();
    if (filters?.category) list = list.filter((s) => s.category === filters.category);
    if (filters?.jurisdiction) list = list.filter((s) => s.jurisdiction === filters.jurisdiction);
    if (filters?.query) {
      const q = filters.query.trim().toLowerCase();
      if (q) {
        list = list.filter((s) =>
          [s.id, s.title.en, s.title.hi, s.title.mr, s.summary.en, s.department.en, ...s.tags]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q),
        );
      }
    }
    return list;
  }

  async fetchSchemeDetails(schemeId: string): Promise<Scheme | null> {
    const list = this.getEffectiveSchemes();
    return list.find((s) => s.id === schemeId) ?? getScheme(schemeId) ?? null;
  }

  async fetchEligibilityRules(schemeId: string): Promise<Group | null> {
    const s = await this.fetchSchemeDetails(schemeId);
    return s?.rules ?? null;
  }

  async fetchRequiredDocuments(schemeId: string): Promise<DocRequirement[]> {
    const s = await this.fetchSchemeDetails(schemeId);
    return s?.documents ?? [];
  }

  async fetchApplicationFormSchema(templateId: string): Promise<FormSchema> {
    return getFormSchema(templateId);
  }

  async fetchSchemeUpdates(triggeredBy = "system"): Promise<CatalogueSyncReport> {
    this.ensureSchemesSeeded();
    const db = getLocalDb();
    const existingRows = db.prepare("SELECT id, data_json, version, publication FROM schemes_store").all();
    const existingMap = new Map<string, { scheme: Scheme; version: number; publication: string }>();
    for (const row of existingRows) {
      const parsed = JSON.parse(String(row.data_json)) as Scheme;
      existingMap.set(String(row.id), { scheme: parsed, version: Number(row.version), publication: String(row.publication) });
    }

    const now = new Date().toISOString();
    const changes: SchemeUpdateSummary[] = [];
    let newSchemes = 0;
    let updatedSchemes = 0;
    let retiredSchemes = 0;

    const upsert = db.prepare(
      `INSERT INTO schemes_store (id, data_json, publication, verified, version, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET data_json=excluded.data_json, publication=excluded.publication, version=excluded.version, updated_at=excluded.updated_at`,
    );

    for (const seed of SCHEMES) {
      const prev = existingMap.get(seed.id);
      if (!prev) {
        upsert.run(seed.id, JSON.stringify(seed), seed.publication, seed.verified ? 1 : 0, seed.version, now);
        newSchemes++;
        changes.push({
          schemeId: seed.id,
          previousVersion: 0,
          newVersion: seed.version,
          changeType: "new_scheme",
          summary: `Added ${seed.title.en} (demo seed v${seed.version})`,
          detectedAt: now,
        });
        continue;
      }

      const prevRules = JSON.stringify(prev.scheme.rules);
      const prevDocs = JSON.stringify(prev.scheme.documents);
      const rulesChanged = prevRules !== JSON.stringify(seed.rules);
      const docsChanged = prevDocs !== JSON.stringify(seed.documents);
      const retiredNow = prev.publication !== "retired" && seed.publication === "retired";

      if (rulesChanged || docsChanged || retiredNow) {
        const nextVer = prev.version + 1;
        const nextScheme: Scheme = { ...seed, version: nextVer, checkedAt: now.slice(0, 10) };
        upsert.run(seed.id, JSON.stringify(nextScheme), nextScheme.publication, nextScheme.verified ? 1 : 0, nextVer, now);
        if (retiredNow) retiredSchemes++;
        else updatedSchemes++;
        changes.push({
          schemeId: seed.id,
          previousVersion: prev.version,
          newVersion: nextVer,
          changeType: retiredNow ? "retired" : rulesChanged ? "rules_updated" : "documents_modified",
          summary: retiredNow
            ? `Marked ${seed.title.en} retired (v${nextVer})`
            : rulesChanged
              ? `Updated eligibility rules for ${seed.title.en} -> v${nextVer}`
              : `Updated document requirements for ${seed.title.en} -> v${nextVer}`,
          detectedAt: now,
        });
      }
    }

    const syncId = `sync_${crypto.randomUUID().slice(0, 12)}`;
    const report: CatalogueSyncReport = {
      syncId,
      adapterMode: "sandbox",
      newSchemes,
      updatedSchemes,
      retiredSchemes,
      changes,
      syncedAt: now,
      isDemo: true,
    };

    db.prepare(
      "INSERT INTO scheme_sync_logs (id, adapter_mode, status, summary_json, triggered_by, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(syncId, "sandbox", "completed", JSON.stringify(report), triggeredBy, now);

    return report;
  }

  async submitApplication(input: SandboxSubmitInput): Promise<SandboxSubmitResult> {
    const db = getLocalDb();
    const existing = db.prepare("SELECT submission_json FROM idempotency_keys WHERE idem_key = ?").get(input.idempotencyKey);
    if (existing) {
      const parsed = JSON.parse(String(existing.submission_json)) as SandboxSubmitResult;
      return { ...parsed, deduped: true };
    }

    const now = new Date().toISOString();
    if (input.simulate === "timeout_received" || input.simulate === "timeout_lost") {
      const uncertainRes: SandboxSubmitResult = {
        status: "uncertain",
        externalRef: null,
        receiptId: null,
        deduped: false,
        isDemo: true,
        message: "DEMO sandbox: timeout before confirmation. Reconcile before retrying.",
      };
      // Store simulated intent in idempotency_keys with note in sandbox_applications only if received
      if (input.simulate === "timeout_received") {
        const ref = demoId("SUB");
        const rcpt = demoId("RCPT");
        db.prepare(
          `INSERT OR IGNORE INTO sandbox_applications
           (id, application_id, scheme_id, department_name, status, escalated, submitted_snapshot_json, events_json, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'submitted', 0, ?, ?, ?, ?)`,
        ).run(
          ref,
          input.application.id,
          input.application.schemeId,
          getScheme(input.application.schemeId)?.department.en ?? "Demo Department",
          JSON.stringify(input.snapshot),
          JSON.stringify([{ status: "submitted", rawStatus: `DEMO sandbox received (timeout during ack) ${ref}`, at: now }]),
          now,
          now,
        );
        db.prepare("INSERT OR IGNORE INTO idempotency_keys (idem_key, application_id, submission_json, created_at) VALUES (?, ?, ?, ?)")
          .run(input.idempotencyKey, input.application.id, JSON.stringify({ ...uncertainRes, externalRef: ref, receiptId: rcpt }), now);
      }
      return uncertainRes;
    }

    const externalRef = demoId("SUB");
    const receiptId = demoId("RCPT");
    const scheme = await this.fetchSchemeDetails(input.application.schemeId);
    const deptName = scheme?.department.en ?? "Demo Welfare Department";

    const confirmed: SandboxSubmitResult = {
      status: "confirmed",
      externalRef,
      receiptId,
      deduped: false,
      isDemo: true,
      message: `DEMO sandbox: application received. Reference ${externalRef} (synthetic demonstration only).`,
    };

    db.prepare(
      `INSERT INTO sandbox_applications
       (id, application_id, scheme_id, department_name, status, escalated, submitted_snapshot_json, events_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, 'submitted', 0, ?, ?, ?, ?)
       ON CONFLICT(application_id) DO UPDATE SET status='submitted', submitted_snapshot_json=excluded.submitted_snapshot_json, updated_at=excluded.updated_at`,
    ).run(
      externalRef,
      input.application.id,
      input.application.schemeId,
      deptName,
      JSON.stringify(input.snapshot),
      JSON.stringify([{ status: "submitted", rawStatus: confirmed.message, at: now }]),
      now,
      now,
    );

    db.prepare("INSERT OR IGNORE INTO idempotency_keys (idem_key, application_id, submission_json, created_at) VALUES (?, ?, ?, ?)")
      .run(input.idempotencyKey, input.application.id, JSON.stringify(confirmed), now);

    return confirmed;
  }

  async fetchApplicationStatus(applicationId: string) {
    const db = getLocalDb();
    const sb = db.prepare("SELECT status, events_json, updated_at FROM sandbox_applications WHERE application_id = ?").get(applicationId);
    if (sb) {
      const events = JSON.parse(String(sb.events_json || "[]")) as { rawStatus?: string }[];
      const last = events[events.length - 1];
      return {
        applicationId,
        status: String(sb.status) as ApplicationStatus,
        rawStatus: last?.rawStatus ?? `DEMO sandbox: ${sb.status}`,
        source: "demo" as const,
        updatedAt: String(sb.updated_at),
        isDemo: true,
      };
    }
    const row = db.prepare("SELECT data_json, updated_at FROM applications WHERE id = ? AND deleted_at IS NULL").get(applicationId);
    if (!row) return null;
    const app = JSON.parse(String(row.data_json)) as Application;
    const last = app.statusEvents[app.statusEvents.length - 1];
    return {
      applicationId,
      status: app.status,
      rawStatus: last?.rawStatus ?? app.status,
      source: last?.source ?? "demo",
      updatedAt: String(row.updated_at),
      isDemo: app.isDemo,
    };
  }

  async fetchCorrectionRequests(applicationId: string): Promise<Notice[]> {
    const db = getLocalDb();
    const row = db.prepare("SELECT data_json FROM applications WHERE id = ? AND deleted_at IS NULL").get(applicationId);
    if (!row) return [];
    const app = JSON.parse(String(row.data_json)) as Application;
    return app.notices ?? [];
  }

  async fetchRejectionReasons(applicationId: string) {
    const db = getLocalDb();
    const row = db.prepare("SELECT data_json FROM applications WHERE id = ? AND deleted_at IS NULL").get(applicationId);
    if (!row) {
      return { rejected: false, reasonCode: null, rawReason: null, canAppeal: false, canReapply: false, isDemo: true };
    }
    const app = JSON.parse(String(row.data_json)) as Application;
    if (app.status !== "rejected") {
      return { rejected: false, reasonCode: null, rawReason: null, canAppeal: false, canReapply: false, isDemo: app.isDemo };
    }
    const rejEvent = [...app.statusEvents].reverse().find((e) => e.normalizedStatus === "rejected");
    return {
      rejected: true,
      reasonCode: rejEvent?.reason ?? "unmet_criterion_demo",
      rawReason: rejEvent?.rawStatus ?? "DEMO: Application rejected in sandbox.",
      canAppeal: true,
      canReapply: true,
      isDemo: app.isDemo,
    };
  }

  async fetchExpectedTimeline(schemeId: string) {
    const s = await this.fetchSchemeDetails(schemeId);
    return {
      processingDays: s?.processingDays ?? null,
      note: s?.processingDays
        ? `Estimated demo timeline: ${s.processingDays} days (not guaranteed; subject to verification).`
        : "No official processing timeline published in demo seed data.",
    };
  }

  async submitGrievance(input: GrievanceSubmitInput): Promise<GrievanceRecord> {
    const db = getLocalDb();
    const id = demoId("GRV");
    const now = new Date().toISOString();
    const sandboxResponse = `DEMO acknowledgement (${id}): Recorded in Saarthi sandbox. No external authority was contacted; use pgportal.gov.in for official grievances.`;
    db.prepare(
      `INSERT INTO grievances (id, application_id, owner_id, channel, letter_text, status, sandbox_response, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'submitted_sandbox', ?, 1, ?, ?)`,
    ).run(id, input.applicationId, input.ownerId, input.channel, input.letterText, sandboxResponse, now, now);

    return {
      id,
      applicationId: input.applicationId,
      channel: input.channel,
      status: "submitted_sandbox",
      sandboxResponse,
      isDemo: true,
      createdAt: now,
    };
  }

  async fetchDisbursementInfo(applicationId: string): Promise<DisbursementInfo> {
    const db = getLocalDb();
    const row = db.prepare("SELECT data_json FROM applications WHERE id = ? AND deleted_at IS NULL").get(applicationId);
    if (!row) {
      return { applicationId, approved: false, expectedAmount: null, benefitType: "unknown", status: "not_applicable", instalments: [], isDemo: true };
    }
    const app = JSON.parse(String(row.data_json)) as Application;
    const scheme = await this.fetchSchemeDetails(app.schemeId);
    const approved = ["approved", "disbursement_pending", "benefit_received", "closed"].includes(app.status);
    const hasCitizenConfirmed = app.benefitRecords.some((b) => b.kind === "receipt" && b.source === "citizen");
    const status = !approved
      ? "not_applicable"
      : hasCitizenConfirmed
        ? "citizen_confirmed"
        : app.status === "benefit_received"
          ? "disbursed_sandbox"
          : "pending_disbursement";

    return {
      applicationId,
      approved,
      expectedAmount: scheme?.benefit.amount ?? null,
      benefitType: scheme?.benefit.type ?? "cash",
      status,
      instalments: app.benefitRecords,
      isDemo: app.isDemo,
    };
  }

  async fetchRenewalRequirements(schemeId: string, applicationId?: string): Promise<RenewalInfo> {
    const scheme = await this.fetchSchemeDetails(schemeId);
    let nextDueDate: string | null = null;
    if (applicationId) {
      const db = getLocalDb();
      const row = db.prepare("SELECT data_json FROM applications WHERE id = ? AND deleted_at IS NULL").get(applicationId);
      if (row) {
        const app = JSON.parse(String(row.data_json)) as Application;
        const ren = app.benefitRecords.find((b) => b.kind === "renewal" || b.kind === "reverification");
        if (ren) nextDueDate = ren.date;
      }
    }
    const freq = scheme?.benefit.frequency ?? "yearly";
    const renewalRequired = freq === "yearly" || scheme?.category === "education" || scheme?.category === "pension";
    return {
      schemeId,
      renewalRequired,
      frequency: freq,
      nextDueDate,
      reverificationRequirements: renewalRequired
        ? ["Updated annual income certificate (if income-based)", "Life / continuation verification as per scheme guideline"]
        : [],
      isDemo: true,
    };
  }
}

export const govProvider = new SandboxGovernmentProvider();
