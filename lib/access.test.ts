import { describe, expect, it } from "vitest";
import type { AccessGrant } from "./types";
import {
  checkGrantScope, checkScope, contactMatches, formatRemaining, grantDenyReason, grantState, hasScopeIn,
  isInviteCodeShape, makeInviteCode, maskContact, normalizeCode, normalizeContact,
} from "./access-core";

const NOW = new Date("2026-12-15T10:00:00.000Z");
const hours = (h: number) => new Date(NOW.getTime() + h * 3_600_000).toISOString();

const grant = (over: Partial<AccessGrant> = {}): AccessGrant => ({
  id: "g1", subjectId: "subj", granteeId: "op1", granteeLabel: "Operator", granteeKind: "operator",
  scopes: ["view_profile", "view_status"], purpose: "Help applying", expiresAt: hours(2), revokedAt: null,
  createdAt: hours(-1), accepted: true, ...over,
});

describe("hasScope / checkScope", () => {
  it("allows an accepted, live grant for a listed scope", () => {
    expect(hasScopeIn([grant()], "subj", "op1", "view_profile", NOW)).toBe(true);
  });
  it("denies scopes that were not granted", () => {
    const r = checkScope([grant()], "subj", "op1", "upload_docs", NOW);
    expect(r).toEqual({ ok: false, reason: "no_scope" });
  });
  it("denies when no grant exists for this subject / grantee", () => {
    expect(checkScope([grant()], "other", "op1", "view_profile", NOW)).toEqual({ ok: false, reason: "no_grant" });
    expect(checkScope([grant()], "subj", "op2", "view_profile", NOW)).toEqual({ ok: false, reason: "no_grant" });
    expect(checkScope([], "subj", "op1", "view_profile", NOW).ok).toBe(false);
  });
  it("denies a grant that was never accepted", () => {
    expect(checkScope([grant({ accepted: false })], "subj", "op1", "view_profile", NOW)).toEqual({ ok: false, reason: "not_accepted" });
  });
  it("denies a revoked grant immediately, even if it has not expired", () => {
    const r = checkScope([grant({ revokedAt: hours(-0.1) })], "subj", "op1", "view_profile", NOW);
    expect(r).toEqual({ ok: false, reason: "revoked" });
  });
  it("denies an expired grant, including exactly at the expiry instant", () => {
    expect(checkScope([grant({ expiresAt: hours(-1) })], "subj", "op1", "view_profile", NOW)).toEqual({ ok: false, reason: "expired" });
    expect(hasScopeIn([grant({ expiresAt: NOW.toISOString() })], "subj", "op1", "view_profile", NOW)).toBe(false);
  });
  it("is time dependent: the same grant works before expiry and fails after", () => {
    const g = grant({ expiresAt: hours(1) });
    expect(hasScopeIn([g], "subj", "op1", "view_status", NOW)).toBe(true);
    expect(hasScopeIn([g], "subj", "op1", "view_status", new Date(NOW.getTime() + 2 * 3_600_000))).toBe(false);
  });
  it("a pending grant (empty grantee) can never match", () => {
    expect(hasScopeIn([grant({ granteeId: "", accepted: false })], "subj", "", "view_profile", NOW)).toBe(false);
  });
  it("another live grant for the same pair still works when an older one was revoked", () => {
    const old = grant({ id: "old", revokedAt: hours(-3) });
    const fresh = grant({ id: "fresh", scopes: ["upload_docs"] });
    expect(hasScopeIn([old, fresh], "subj", "op1", "upload_docs", NOW)).toBe(true);
    expect(hasScopeIn([old, fresh], "subj", "op1", "view_profile", NOW)).toBe(false);
  });
  it("scopes are not transferable between subjects", () => {
    const g = grant({ subjectId: "a" });
    expect(hasScopeIn([g], "b", "op1", "view_profile", NOW)).toBe(false);
  });
});

describe("grant pinned checks and state", () => {
  it("checkGrantScope pins to a grant id and grantee", () => {
    const g = grant();
    expect(checkGrantScope([g], "g1", "op1", "view_profile", NOW).ok).toBe(true);
    expect(checkGrantScope([g], "g1", "op2", "view_profile", NOW).ok).toBe(false);
    expect(checkGrantScope([g], "nope", "op1", "view_profile", NOW).ok).toBe(false);
  });
  it("grantState / grantDenyReason", () => {
    expect(grantState(grant(), NOW)).toBe("active");
    expect(grantState(grant({ accepted: false }), NOW)).toBe("pending");
    expect(grantState(grant({ revokedAt: hours(-1) }), NOW)).toBe("revoked");
    expect(grantState(grant({ expiresAt: hours(-1) }), NOW)).toBe("expired");
    expect(grantDenyReason(grant(), "op1", NOW)).toBeNull();
    expect(grantDenyReason(grant({ revokedAt: hours(-1) }), "op1", NOW)).toBe("revoked");
    expect(grantDenyReason(undefined, "op1", NOW)).toBe("no_grant");
  });
  it("formats remaining time", () => {
    expect(formatRemaining(0)).toBe("0s");
    expect(formatRemaining(65_000)).toBe("1m 05s");
    expect(formatRemaining(3 * 3_600_000 + 12 * 60_000)).toBe("3h 12m");
    expect(formatRemaining(2 * 86_400_000 + 4 * 3_600_000)).toBe("2d 4h");
  });
});

describe("invitation codes and contacts", () => {
  it("generates unambiguous SAR-XXXX-XXXX codes (never 12-digit ids)", () => {
    for (let i = 0; i < 50; i++) {
      const c = makeInviteCode();
      expect(isInviteCodeShape(c)).toBe(true);
      expect(c).not.toMatch(/\d{12}/);
      expect(c).not.toMatch(/[01OIL]/);
    }
    expect(new Set(Array.from({ length: 100 }, makeInviteCode)).size).toBe(100);
  });
  it("normalises typed codes", () => {
    expect(normalizeCode("sar 7k2m 9qxa")).toBe("SAR-7K2M-9QXA");
    expect(normalizeCode("7k2m9qxa")).toBe("SAR-7K2M-9QXA");
    expect(isInviteCodeShape("123412341234")).toBe(false);
  });
  it("matches a verified contact by mobile or e-mail", () => {
    expect(normalizeContact("+91 90000 00003")).toBe("9000000003");
    expect(normalizeContact("Priya.Patil@Demo.example")).toBe("priya.patil@demo.example");
    expect(normalizeContact("123")).toBe("");
    const user = { mobile: "9000000003", email: "priya.patil@demo.example" };
    expect(contactMatches("9000000003", user)).toBe(true);
    expect(contactMatches("priya.patil@demo.example", user)).toBe(true);
    expect(contactMatches("9111111111", user)).toBe(false);
    expect(contactMatches(undefined, user)).toBe(false);
  });
  it("masks contacts for display", () => {
    expect(maskContact("9000000003")).toBe("90XXXXXX03");
    expect(maskContact("priya.patil@demo.example")).toBe("p***@demo.example");
  });
});
