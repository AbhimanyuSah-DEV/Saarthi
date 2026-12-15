import { describe, expect, it } from "vitest";
import { runAudit, explainAudit, type AuditInput } from "./audit";
import { computePrefill, validateForm, type FormValues } from "./form-core";
import { getFormSchema } from "@/data/form-schemas";
import { getScheme } from "@/data/schemes.seed";
import { mkAnswer } from "@/lib/profile-fields";
import type { Application, ProfileAnswers, VaultDocument } from "@/lib/types";

const NOW = new Date("2026-12-15T00:00:00Z");
const scheme = getScheme("ignoaps")!;
const schema = getFormSchema(scheme.templateId);

const answers: ProfileAnswers = {
  fullName: mkAnswer("Sita Devi"), dob: mkAnswer("1955-03-10"), gender: mkAnswer("female"), mobile: mkAnswer("9876543210"),
  address: mkAnswer("Village Rampur, Taluka X, 411001"), district: mkAnswer("Pune"), state: mkAnswer("Maharashtra"),
  residence: mkAnswer("rural"), isBpl: mkAnswer(true), householdIncome: mkAnswer(90000), isPensioner: mkAnswer(false),
};
const fullForm = (): FormValues => ({ ...computePrefill(schema, answers, []).form, aadhaarNumber: "123412341234", bankAccount: "123456789012", ifsc: "SBIN0001234", declaration: true });

const mkApp = (over: Partial<Application> = {}): Application => ({
  id: "DEMO-APP-1", ownerId: "u", subjectId: "u", schemeId: scheme.id, schemeVersion: 1, mode: "manual", status: "draft",
  versions: [], currentVersionId: "v", draftRevision: 1, consents: [], submissions: [], statusEvents: [], notices: [], benefitRecords: [],
  parentApplicationId: null, isDemo: true, createdAt: "", updatedAt: "", ...over,
});
const vdoc = (type: VaultDocument["type"], over: Partial<VaultDocument> = {}, issues: VaultDocument["versions"][0]["issues"] = []): VaultDocument => ({
  id: `doc-${type}`, ownerId: "u", type, status: "reviewed", expiresAt: null, currentVersionId: `dv-${type}`, source: "demo", createdAt: "",
  versions: [{ id: `dv-${type}`, documentId: `doc-${type}`, version: 1, fileName: `${type}.pdf`, mime: "application/pdf", size: 1, hash: "h", extraction: [], issues, reviewStatus: "reviewed", createdAt: "" }],
  ...over,
});
const input = (over: Partial<AuditInput> = {}): AuditInput => ({ app: mkApp(), scheme, schema, form: fullForm(), docRefs: {}, answers, docs: [], allApps: [], locale: "en", now: NOW, ...over });
const allRefs = (docs: VaultDocument[]) => Object.fromEntries(scheme.documents.filter((r) => docs.some((d) => d.type === r.docType)).map((r) => [r.id, docs.find((d) => d.type === r.docType)!.currentVersionId]));

describe("audit: required / format", () => {
  it("empty form has blocking required checks and low readiness", () => {
    const r = runAudit(input({ form: {} }));
    expect(r.blocking.some((c) => c.kind === "field_missing")).toBe(true);
    expect(r.canProceed).toBe(false);
    expect(r.readiness).toBeLessThan(100);
  });
  it("bad Aadhaar is a format failure that states the fix and deep-links to the field", () => {
    const r = runAudit(input({ form: { ...fullForm(), aadhaarNumber: "1234" } }));
    const c = r.checks.find((x) => x.id === "field:aadhaarNumber")!;
    expect(c.kind).toBe("field_invalid");
    expect(c.status).toBe("fail");
    expect(c.href).toContain("focus=aadhaarNumber");
    expect(c.evidence.length).toBeGreaterThan(10);
  });
  it("conditional field only counts when visible", () => {
    const hidden = runAudit(input({ form: { ...fullForm(), otherPension: "no" } }));
    expect(hidden.checks.some((c) => c.id === "field:otherPensionDetails")).toBe(false);
    const shown = runAudit(input({ form: { ...fullForm(), otherPension: "yes" } }));
    expect(shown.checks.find((c) => c.id === "field:otherPensionDetails")?.status).toBe("fail");
  });
});

describe("audit: rule re-check and facts", () => {
  it("uses the engine against the confirmed profile; unknown answers are warnings, not passes", () => {
    const r = runAudit(input({ answers: { ...answers, isBpl: { ...answers.isBpl, status: "unknown", value: null } } }));
    const c = r.checks.find((x) => x.id === "rule:bpl")!;
    expect(c.kind).toBe("rule_unknown");
    expect(c.severity).toBe("warning");
  });
  it("blocks when the form disagrees with a profile eligibility fact (never alter facts to qualify)", () => {
    const r = runAudit(input({ form: { ...fullForm(), isBpl: "no" } }));
    expect(r.blocking.some((c) => c.kind === "fact_mismatch" && c.id === "fact:isBpl")).toBe(true);
  });
  it("unmet rule on an unverified scheme is a warning with the unverified flag", () => {
    const r = runAudit(input({ answers: { ...answers, dob: mkAnswer("1990-01-01") }, form: { ...fullForm(), dob: "1990-01-01" } }));
    const c = r.checks.find((x) => x.kind === "rule_unmet")!;
    expect(scheme.verified).toBe(false);
    expect(c.severity).toBe("warning");
  });
});

describe("audit: documents", () => {
  it("missing required docs block", () => {
    const r = runAudit(input());
    expect(r.blocking.filter((c) => c.kind === "doc_missing").length).toBeGreaterThan(0);
  });
  it("expired doc blocks; unresolved blocking mismatch blocks; attached valid docs pass", () => {
    const good = [vdoc("aadhaar"), vdoc("age_proof"), vdoc("bpl_card"), vdoc("bank_passbook")];
    const ok = runAudit(input({ docs: good, docRefs: allRefs(good) }));
    expect(ok.checks.filter((c) => c.category === "document" && c.status === "fail")).toHaveLength(0);

    const exp = [vdoc("aadhaar", { status: "expired", expiresAt: "2026-01-01" }), ...good.slice(1)];
    expect(runAudit(input({ docs: exp, docRefs: allRefs(exp) })).blocking.some((c) => c.kind === "doc_expired")).toBe(true);

    const mis = [vdoc("aadhaar", {}, [{ code: "name_mismatch", severity: "blocking", message: { en: "Name differs" } }]), ...good.slice(1)];
    const r = runAudit(input({ docs: mis, docRefs: allRefs(mis) }));
    expect(r.blocking.some((c) => c.kind === "doc_issue")).toBe(true);
    expect(explainAudit(r, "en").some((e) => e.checkId.startsWith("docissue"))).toBe(true);
  });
  it("resolved issues do not block", () => {
    const d = vdoc("aadhaar", {}, [{ code: "name_mismatch", severity: "blocking", message: { en: "x" }, resolved: true }]);
    const docs = [d, vdoc("age_proof"), vdoc("bpl_card"), vdoc("bank_passbook")];
    expect(runAudit(input({ docs, docRefs: allRefs(docs) })).checks.some((c) => c.kind === "doc_issue")).toBe(false);
  });
});

describe("audit: duplicates and readiness wording", () => {
  it("another in-flight application for the same scheme blocks", () => {
    const other = mkApp({ id: "DEMO-APP-2", status: "submitted" });
    expect(runAudit(input({ allApps: [other] })).blocking.some((c) => c.kind === "dup_found")).toBe(true);
  });
  it("rejected earlier application does not count as a duplicate", () => {
    const other = mkApp({ id: "DEMO-APP-2", status: "rejected" });
    expect(runAudit(input({ allApps: [other] })).checks.find((c) => c.id === "dup:none")?.status).toBe("pass");
  });
  it("readiness = completed / applicable, and all-clear is 100 only when nothing fails", () => {
    const good = [vdoc("aadhaar"), vdoc("age_proof"), vdoc("bpl_card"), vdoc("bank_passbook")];
    const r = runAudit(input({ docs: good, docRefs: allRefs(good) }));
    expect(r.completed).toBe(r.checks.filter((c) => c.status === "pass").length);
    expect(r.readiness).toBe(Math.round((r.completed / r.applicable) * 100));
    expect(r.canProceed).toBe(true);
  });
});

describe("form validation", () => {
  it("valid form has no errors; invalid IFSC/phone report fixes", () => {
    expect(validateForm(schema, fullForm(), "en")).toEqual({});
    const e = validateForm(schema, { ...fullForm(), ifsc: "bad", mobile: "123" }, "en");
    expect(Object.keys(e).sort()).toEqual(["ifsc", "mobile"]);
  });
});
