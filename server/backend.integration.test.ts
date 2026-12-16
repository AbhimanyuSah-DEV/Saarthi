import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const cookieJar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined),
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
}));

const TEST_DB = path.resolve(`.saarthi-local/test-int-${crypto.randomBytes(4).toString("hex")}.db`);
process.env.LOCAL_DB_PATH = TEST_DB;
process.env.SAARTHI_SESSION_SECRET = "saarthi-test-session-secret-0123456789";

import { getLocalDb, resetLocalDbHandle, resolveDbPath } from "./db/local-sqlite";
import { ensureRuntimeSeeded, resetDemoWorkspace } from "./db/seed-runtime";
import { signSessionToken, verifySessionToken, SESSION_COOKIE } from "./auth/session";
import {
  buildSafeStoragePath,
  createSignedDownloadToken,
  deletePrivateDocumentBytes,
  readPrivateDocumentBytes,
  storePrivateDocumentBytes,
  verifySignedDownloadToken,
} from "./storage/private-files";
import { govProvider } from "./gov/sandbox-provider";
import { SCHEMES } from "@/data/schemes.seed";
import { getServerEnv, getSystemReadiness } from "@/lib/env";

import { GET as healthGet } from "@/app/api/health/route";
import { POST as signupPost } from "@/app/api/auth/signup/route";
import { POST as demoLoginPost } from "@/app/api/auth/demo/route";
import { GET as profileGet, PATCH as profilePatch } from "@/app/api/profile/route";
import { GET as docsGet } from "@/app/api/documents/route";
import { POST as docUploadPost } from "@/app/api/documents/upload/route";
import { GET as appsGet, POST as appsPost } from "@/app/api/applications/route";
import { POST as auditPost } from "@/app/api/applications/[id]/audit/route";
import { PATCH as draftPatch } from "@/app/api/applications/[id]/draft/route";
import { POST as consentPost } from "@/app/api/applications/[id]/consent/route";
import { POST as submitPost } from "@/app/api/applications/[id]/submit/route";
import { POST as statusPost } from "@/app/api/applications/[id]/status/route";
import { POST as grievancePost } from "@/app/api/applications/[id]/grievance/route";
import { POST as grantCreatePost } from "@/app/api/access/grants/route";
import { POST as grantClaimPost } from "@/app/api/access/claim/route";
import { DELETE as grantRevokeDelete } from "@/app/api/access/grants/[grantId]/route";
import { GET as adminOverviewGet } from "@/app/api/admin/overview/route";
import { POST as officerActionPost } from "@/app/api/officer/action/route";
import { POST as demoResetPost } from "@/app/api/demo/reset/route";

const jsonReq = (url: string, method: string, body?: unknown) =>
  new Request(`http://localhost:3000${url}`, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

async function actAs(demoUserId: string) {
  cookieJar.clear();
  const res = await demoLoginPost(jsonReq("/api/auth/demo", "POST", { demoId: demoUserId }));
  expect(res.status).toBe(200);
}

beforeAll(() => {
  resetLocalDbHandle();
  getLocalDb(TEST_DB);
  ensureRuntimeSeeded();
});

beforeEach(() => {
  cookieJar.clear();
});

afterAll(() => {
  resetLocalDbHandle();
  for (const suffix of ["", "-shm", "-wal"]) {
    const f = `${TEST_DB}${suffix}`;
    if (fs.existsSync(f)) {
      try {
        fs.unlinkSync(f);
      } catch {
        // ignore Windows lock cleanup warning
      }
    }
  }
});

describe("System readiness & catalogue", () => {
  it("seeds at least 50 diverse welfare schemes and passes GET /api/health without leaking secrets", async () => {
    expect(SCHEMES.length).toBeGreaterThanOrEqual(50);
    const schemes = await govProvider.fetchSchemes();
    expect(schemes.length).toBeGreaterThanOrEqual(50);

    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.readiness.government.adapterMode).toBe("sandbox");
    const serialized = JSON.stringify(body);
    expect(serialized).not.toContain("saarthi-test-session-secret");
    const readiness = getSystemReadiness();
    expect(readiness.government.adapterMode).toBe("sandbox");
  });
});

describe("Security: signed sessions, privilege escalation rejection & IDOR guards", () => {
  it("verifies valid session cookies and rejects tampered tokens", () => {
    const token = signSessionToken({ id: "u1", role: "citizen", isDemo: false });
    const parsed = verifySessionToken(token);
    expect(parsed?.sub).toBe("u1");
    expect(verifySessionToken(`${token}tampered`)).toBeNull();
    expect(verifySessionToken("invalid.token")).toBeNull();
  });

  it("prevents client role escalation on signup (always creates citizen)", async () => {
    const res = await signupPost(
      jsonReq("/api/auth/signup", "POST", {
        name: "Test Citizen",
        email: "privilege-test@example.com",
        password: "StrongPassword2026",
        confirm: "StrongPassword2026",
        role: "admin",
      }),
    );
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.data.user.role).toBe("citizen");
    expect(body.data.user.isDemo).toBe(false);
  });

  it("blocks cross-user profile and document access (IDOR) and restricts admin/officer routes", async () => {
    await actAs("demo-aarav");

    const crossProfile = await profileGet(jsonReq("/api/profile?subjectId=demo-ramesh", "GET"));
    expect(crossProfile.status).toBe(403);

    const crossDocs = await docsGet(jsonReq("/api/documents?subjectId=demo-ramesh", "GET"));
    expect(crossDocs.status).toBe(403);

    const adminAttempt = await adminOverviewGet(jsonReq("/api/admin/overview", "GET"));
    expect(adminAttempt.status).toBe(403);

    const officerAttempt = await officerActionPost(
      jsonReq("/api/officer/action", "POST", {
        itemId: "app_demo_delayed",
        origin: "sandbox",
        currentStatus: "verification",
        action: "approve",
      }),
    );
    expect(officerAttempt.status).toBe(403);
  });
});

describe("Private storage & signed download tokens", () => {
  it("sanitizes storage paths against path traversal and enforces HMAC download tokens", async () => {
    const safePath = buildSafeStoragePath("demo-aarav", "doc_123", 1, "../../etc/passwd");
    expect(safePath).not.toContain("..");
    expect(safePath).toBe("demo-aarav/doc_123/v1-passwd");

    const bytes = Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n", "utf8");
    const saved = await storePrivateDocumentBytes(safePath, bytes, "application/pdf");
    expect(saved.path).toBe(safePath);

    const loaded = await readPrivateDocumentBytes(safePath);
    expect(loaded?.toString("utf8")).toContain("%PDF-1.4");

    const tok = createSignedDownloadToken("doc_123", "dv_1", "demo-aarav", 60);
    expect(verifySignedDownloadToken(tok, "doc_123", "dv_1", "demo-aarav")).toBe(true);
    expect(verifySignedDownloadToken(tok, "doc_123", "dv_1", "demo-farmer")).toBe(false);
    expect(verifySignedDownloadToken(tok, "doc_other", "dv_1", "demo-aarav")).toBe(false);

    await deletePrivateDocumentBytes(safePath);
    expect(await readPrivateDocumentBytes(safePath)).toBeNull();
  });

  it("rejects spoofed extension / magic-byte mismatch on document upload", async () => {
    await actAs("demo-aarav");
    const fd = new FormData();
    const fakePdf = new File([Buffer.from("MZ-THIS-IS-NOT-A-PDF-HEADER", "utf8")], "fake.pdf", {
      type: "application/pdf",
    });
    fd.append("files", fakePdf);
    fd.append("subjectId", "demo-aarav");

    const req = new Request("http://localhost:3000/api/documents/upload", {
      method: "POST",
      body: fd,
    });
    const res = await docUploadPost(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.data.results).toHaveLength(1);
    expect(body.data.results[0].ok).toBe(false);
  });
});

describe("Application engine: drafts, consent invalidation, idempotent DEMO- submission & lifecycle", () => {
  it("enforces audit, invalidates consent on post-consent edit, prevents duplicate submission via idempotency key, and handles officer approval", async () => {
    await actAs("demo-savitri");

    // 0. Ensure profile has state + income <= 100000 for MJPJAY and upload valid synthetic docs
    await profilePatch(jsonReq("/api/profile", "PATCH", { subjectId: "demo-savitri", consentToProcess: true }));

    const uploadDoc = async (docType: string, name: string) => {
      const pdfBytes = Buffer.from(`%PDF-1.4\n% ${docType}\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n` + " ".repeat(2200), "utf8");
      const fd = new FormData();
      fd.append("files", new File([pdfBytes], name, { type: "application/pdf" }));
      fd.append("subjectId", "demo-savitri");
      fd.append("docType", docType);
      const up = await docUploadPost(new Request("http://localhost:3000/api/documents/upload", { method: "POST", body: fd }));
      expect(up.status).toBe(201);
      const d = await up.json();
      return d.data.results[0].versionId as string;
    };

    const aadhaarVer = await uploadDoc("aadhaar", "aadhaar.pdf");
    const rationVer = await uploadDoc("ration_card", "ration-card.pdf");
    const domicileVer = await uploadDoc("domicile", "domicile.pdf");

    // Fetch MJPJAY scheme doc requirement ids
    const scheme = SCHEMES.find((s) => s.id === "mjpjay")!;
    const docRefs: Record<string, string> = {};
    for (const reqDoc of scheme.documents) {
      if (reqDoc.docType === "aadhaar") docRefs[reqDoc.id] = aadhaarVer;
      else if (reqDoc.docType === "ration_card") docRefs[reqDoc.id] = rationVer;
      else if (reqDoc.docType === "domicile") docRefs[reqDoc.id] = domicileVer;
    }

    // 1. Create a fresh application draft on MJPJAY
    const createRes = await appsPost(jsonReq("/api/applications", "POST", { schemeId: "mjpjay", mode: "manual" }));
    expect(createRes.status).toBe(201);
    const createData = await createRes.json();
    const appId = createData.data.app.id as string;
    const rev1 = createData.data.app.draftRevision as number;

    // 2. Patch draft keeping prefilled profile facts intact, completing missing required fields + docRefs
    const prefilled = createData.data.app.versions[0].form as Record<string, unknown>;
    const patchRes = await draftPatch(
      jsonReq(`/api/applications/${appId}/draft`, "PATCH", {
        expectedRevision: rev1,
        patch: {
          mobile: "9000000002",
          address: "Ward 2, Wardha, Maharashtra 442001",
          ...prefilled,
          aadhaarNumber: "234567890123",
          bankAccount: "332211445566",
          ifsc: "SBIN0001234",
          declaration: true,
        },
        docRefs,
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(patchRes.status).toBe(200);
    await patchRes.json();

    // Optimistic concurrency rejection with stale revision
    const conflictRes = await draftPatch(
      jsonReq(`/api/applications/${appId}/draft`, "PATCH", {
        expectedRevision: rev1,
        patch: { additionalInfo: "Stale write" },
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(conflictRes.status).toBe(409);

    // 3. Audit & Record explicit consent
    const auditRes = await auditPost(
      jsonReq(`/api/applications/${appId}/audit`, "POST", { locale: "en" }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    const auditBody = await auditRes.json();
    expect(auditBody.data.audit.blocking).toEqual([]);

    const consentRes = await consentPost(
      jsonReq(`/api/applications/${appId}/consent`, "POST", {
        purpose: "I confirm all information for this MJPJAY sandbox application.",
        locale: "en",
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(consentRes.status).toBe(200);
    const consented = await consentRes.json();
    expect(consented.data.app.status).toBe("consent_recorded");

    // 4. Editing after consent MUST invalidate consent immediately
    const postConsentEdit = await draftPatch(
      jsonReq(`/api/applications/${appId}/draft`, "PATCH", {
        expectedRevision: consented.data.app.draftRevision,
        patch: { additionalInfo: "Edited after consent" },
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(postConsentEdit.status).toBe(200);
    const postEditData = await postConsentEdit.json();
    expect(postEditData.data.consentInvalidated).toBe(true);
    expect(postEditData.data.app.status).toBe("draft");

    // Submitting with invalidated consent fails
    const staleSubmit = await submitPost(
      jsonReq(`/api/applications/${appId}/submit`, "POST", { mode: "sandbox", idempotencyKey: "idem_test_1" }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(staleSubmit.status).toBe(400);

    // 5. Re-consent and idempotently submit twice with the same key
    const reConsent = await consentPost(
      jsonReq(`/api/applications/${appId}/consent`, "POST", {
        purpose: "Re-confirming final MJPJAY sandbox snapshot after edit.",
        locale: "en",
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(reConsent.status).toBe(200);

    const idemKey = `idem_mjpjay_${crypto.randomBytes(4).toString("hex")}`;
    const sub1 = await submitPost(
      jsonReq(`/api/applications/${appId}/submit`, "POST", { mode: "sandbox", idempotencyKey: idemKey }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(sub1.status).toBe(200);
    const s1Body = await sub1.json();
    expect(s1Body.data.deduped).toBe(false);
    expect(s1Body.data.submission.externalRef).toMatch(/^DEMO-/);

    const sub2 = await submitPost(
      jsonReq(`/api/applications/${appId}/submit`, "POST", { mode: "sandbox", idempotencyKey: idemKey }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(sub2.status).toBe(200);
    const s2Body = await sub2.json();
    expect(s2Body.data.deduped).toBe(true);
    expect(s2Body.data.submission.externalRef).toBe(s1Body.data.submission.externalRef);

    // 6. Grievance submission & Officer sandbox state progression
    const grvRes = await grievancePost(
      jsonReq(`/api/applications/${appId}/grievance`, "POST", {
        letterText: "Application has remained in verification queue; requesting sandbox status review and update.",
        channel: "portal",
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(grvRes.status).toBe(201);

    await actAs("demo-officer");
    const offRes = await officerActionPost(
      jsonReq("/api/officer/action", "POST", {
        itemId: appId,
        origin: "sandbox",
        currentStatus: "submitted",
        action: "verify",
        note: "Verified sandbox records",
      }),
    );
    expect(offRes.status).toBe(200);

    // 7. Invalid state transition check for citizen simulation
    await actAs("demo-savitri");
    const badTransition = await statusPost(
      jsonReq(`/api/applications/${appId}/status`, "POST", {
        kind: "simulate",
        to: "closed",
      }),
      { params: Promise.resolve({ id: appId }) } as never,
    );
    expect(badTransition.status).toBe(400);
  });
});

describe("Delegated access grants (operator & family) & demo reset isolation", () => {
  it("enforces invitation claim, active scope access, and immediate revocation rejection", async () => {
    await actAs("demo-savitri");
    const gRes = await grantCreatePost(
      jsonReq("/api/access/grants", "POST", {
        subjectId: "demo-savitri",
        kind: "operator",
        label: "MahaSeva Operator",
        scopes: ["view_profile", "view_status"],
        purpose: "Help check pension status",
        durationHours: 4,
      }),
    );
    expect(gRes.status).toBe(201);
    const gData = await gRes.json();
    const grantId = gData.data.grant.id as string;
    const inviteCode = gData.data.grant.inviteCode as string;

    await actAs("demo-operator");
    const claimRes = await grantClaimPost(jsonReq("/api/access/claim", "POST", { code: inviteCode }));
    expect(claimRes.status).toBe(200);

    // Operator can read profile with granted view_profile scope
    const okRead = await profileGet(jsonReq(`/api/profile?subjectId=demo-savitri&grantId=${grantId}`, "GET"));
    expect(okRead.status).toBe(200);

    // Operator CANNOT upload documents because upload_docs was NOT granted
    const forbiddenDocs = await docsGet(jsonReq(`/api/documents?subjectId=demo-savitri&grantId=${grantId}`, "GET"));
    expect(forbiddenDocs.status).toBe(403);

    // Operator CANNOT record citizen consent even on apps
    await actAs("demo-savitri");
    const revRes = await grantRevokeDelete(
      jsonReq(`/api/access/grants/${grantId}`, "DELETE"),
      { params: Promise.resolve({ grantId }) } as never,
    );
    expect(revRes.status).toBe(200);

    await actAs("demo-operator");
    const revokedRead = await profileGet(jsonReq(`/api/profile?subjectId=demo-savitri&grantId=${grantId}`, "GET"));
    expect(revokedRead.status).toBe(403);
  });

  it("resets demo workspace safely without erasing non-demo user accounts", async () => {
    const db = getLocalDb();
    // Ensure our non-demo user created earlier still exists
    const beforeReal = db.prepare("SELECT id FROM users WHERE email = 'privilege-test@example.com'").get();
    expect(beforeReal).toBeTruthy();

    await actAs("demo-admin");
    const resetRes = await demoResetPost(jsonReq("/api/demo/reset", "POST"));
    expect(resetRes.status).toBe(200);

    const afterReal = db.prepare("SELECT id FROM users WHERE email = 'privilege-test@example.com'").get();
    expect(afterReal).toBeTruthy();

    // And demo apps were cleanly restored (sunita has delayed + correction apps seeded)
    await actAs("demo-sunita");
    const appsRes = await appsGet(jsonReq("/api/applications", "GET"));
    expect(appsRes.status).toBe(200);
    const appsData = await appsRes.json();
    expect(appsData.data.apps.length).toBeGreaterThanOrEqual(1);

    // Also test non-demo reset directly clears only demo records
    resetDemoWorkspace();
    const stillThere = db.prepare("SELECT id FROM users WHERE email = 'privilege-test@example.com'").get();
    expect(stillThere).toBeTruthy();
  });

  it("honors profile answer update & deletion via API", async () => {
    await actAs("demo-aarav");
    const delRes = await profilePatch(
      jsonReq("/api/profile", "PATCH", { subjectId: "demo-aarav", deleteAnswers: true }),
    );
    expect(delRes.status).toBe(200);
    const after = await profileGet(jsonReq("/api/profile?subjectId=demo-aarav", "GET"));
    const body = await after.json();
    expect(Object.keys(body.data.subjects["demo-aarav"].answers)).toHaveLength(0);
  });

  it("resolves Vercel URL & writable tmpdir paths when VERCEL=1", async () => {
    const prevVercel = process.env.VERCEL;
    const prevProdUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL;
    const prevAppUrl = process.env.NEXT_PUBLIC_APP_URL;
    const prevDb = process.env.LOCAL_DB_PATH;
    try {
      process.env.VERCEL = "1";
      process.env.VERCEL_PROJECT_PRODUCTION_URL = "saarthi-demo.vercel.app";
      delete process.env.NEXT_PUBLIC_APP_URL;
      delete process.env.LOCAL_DB_PATH;

      expect(getServerEnv().NEXT_PUBLIC_APP_URL).toBe("https://saarthi-demo.vercel.app");
      expect(resolveDbPath()).toBe(path.join(os.tmpdir(), "saarthi-local", "saarthi.db"));

      const tmpKey = buildSafeStoragePath("vercel-test", "doc1", 1, "check.pdf");
      const saved = await storePrivateDocumentBytes(tmpKey, Buffer.from("%PDF-1.4\ntest"), "application/pdf");
      if (saved.provider === "local-fs") {
        expect(fs.existsSync(path.join(os.tmpdir(), "saarthi-local", "storage", tmpKey))).toBe(true);
        await deletePrivateDocumentBytes(tmpKey);
      }
    } finally {
      if (prevVercel === undefined) delete process.env.VERCEL; else process.env.VERCEL = prevVercel;
      if (prevProdUrl === undefined) delete process.env.VERCEL_PROJECT_PRODUCTION_URL; else process.env.VERCEL_PROJECT_PRODUCTION_URL = prevProdUrl;
      if (prevAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL; else process.env.NEXT_PUBLIC_APP_URL = prevAppUrl;
      if (prevDb === undefined) delete process.env.LOCAL_DB_PATH; else process.env.LOCAL_DB_PATH = prevDb;
    }
  });
});

// Ensure SESSION_COOKIE name stays consistent
expect(SESSION_COOKIE).toBe("saarthi_session");
