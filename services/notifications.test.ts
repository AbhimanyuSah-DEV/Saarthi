import { describe, expect, it } from "vitest";
import { templates } from "./notifications";
import { containsIdLikeNumber } from "@/lib/ai/guardrails";

const title = { en: "Old Age Pension", hi: "वृद्धावस्था पेंशन", mr: "वृद्धापकाळ निवृत्तीवेतन" };

describe("notification templates", () => {
  const all = [
    templates.newMatch({ schemeId: "ignoaps", schemeTitle: title }),
    templates.deadline({ schemeId: "ignoaps", schemeTitle: title, deadline: "2027-01-20", daysLeft: 10 }),
    templates.missingDocument({ docType: "income_certificate" }),
    templates.documentExpiring({ docId: "d1", docType: "aadhaar", expiresAt: "2027-01-01", expired: false }),
    templates.draftReminder({ applicationId: "DEMO-APP-1", schemeTitle: title, bucket: "2026-w50" }),
    templates.receipt({ applicationId: "DEMO-APP-1", schemeTitle: title }),
    templates.status({ applicationId: "DEMO-APP-1", schemeTitle: title, status: "verification", statusLabel: { en: "Verification" } }),
    templates.correction({ applicationId: "DEMO-APP-1", schemeTitle: title, deadline: "2027-01-20", version: 2 }),
    templates.delay({ applicationId: "DEMO-APP-1", schemeTitle: title, days: 30 }),
    templates.decision({ applicationId: "DEMO-APP-1", schemeTitle: title, outcomeLabel: { en: "Rejected" } }),
    templates.disbursement({ applicationId: "DEMO-APP-1", schemeTitle: title }),
    templates.renewal({ schemeId: "ignoaps", schemeTitle: title }),
    templates.test("x"),
  ];
  it("are trilingual, plain, deep-linked, and free of ID-like numbers", () => {
    for (const t of all) {
      for (const l of ["en", "hi", "mr"] as const) {
        expect(t.title[l], `${t.eventKey} title ${l}`).toBeTruthy();
        expect(t.body[l], `${t.eventKey} body ${l}`).toBeTruthy();
        expect(containsIdLikeNumber(t.body[l] as string)).toBe(false);
        expect(`${t.title[l]} ${t.body[l]}`).not.toMatch(/\b(eligible|guaranteed)\b/i);
      }
      expect(t.href).toMatch(/^\//);
      expect(t.eventKey).toBeTruthy();
    }
  });
  it("uses stable event keys so repeated scans de-duplicate", () => {
    expect(templates.deadline({ schemeId: "a", schemeTitle: title, deadline: "2027-01-20", daysLeft: 10 }).eventKey)
      .toBe(templates.deadline({ schemeId: "a", schemeTitle: title, deadline: "2027-01-20", daysLeft: 9 }).eventKey);
    expect(templates.correction({ applicationId: "x", schemeTitle: title, version: 2 }).eventKey).not.toBe(templates.correction({ applicationId: "x", schemeTitle: title, version: 3 }).eventKey);
  });
  it("never claims approval in decision text", () => {
    const d = templates.decision({ applicationId: "x", schemeTitle: title, outcomeLabel: { en: "Rejected" } });
    expect(d.body.en).toMatch(/record now shows/);
  });
});
