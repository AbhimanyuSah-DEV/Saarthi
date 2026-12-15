import { describe, expect, it } from "vitest";
import { allowedActions, buildQueue, tabOf } from "./officer";
import { DEMO_QUEUE } from "@/data/demo-queue";
import { validateTemplateText, renderTemplate } from "@/data/notification-templates";
import { isGranted, PERMISSIONS } from "@/lib/roles";

describe("demo officer workspace", () => {
  it("synthetic queue rows are all DEMO-prefixed and flagged demo", () => {
    expect(DEMO_QUEUE.length).toBeGreaterThan(30);
    expect(DEMO_QUEUE.every((q) => q.id.startsWith("DEMO-") && q.origin === "demo")).toBe(true);
  });
  it("only reviewable statuses offer actions; drafts and finished cases offer none", () => {
    expect(allowedActions("draft")).toEqual([]);
    expect(allowedActions("approved")).toEqual([]);
    expect(allowedActions("submitted")).not.toContain("approve");
    expect(allowedActions("department_review")).toEqual(expect.arrayContaining(["approve", "reject", "correction"]));
  });
  it("applies overrides and tab filters", () => {
    const base = DEMO_QUEUE.find((q) => q.status === "verification") ?? DEMO_QUEUE[0];
    const [out] = buildQueue([base], [], {}, { [base.id]: { status: "correction_requested", escalated: true, events: [] } }, "en");
    expect(out.status).toBe("correction_requested");
    expect(tabOf(out, "escalated")).toBe(true);
    expect(tabOf(out, "incomplete")).toBe(true);
    expect(tabOf(out, "verification")).toBe(false);
  });
});

describe("notification templates", () => {
  it("rejects identity-shaped numbers, contacts and unknown placeholders", () => {
    expect(validateTemplateText("Hello {scheme}")).toEqual([]);
    expect(validateTemplateText("Your Aadhaar 1234 5678 9012 is linked")).toContain("long_number");
    expect(validateTemplateText("Call 9000000001")).toContain("long_number");
    expect(validateTemplateText("mail me@x.example")).toContain("contact");
    expect(validateTemplateText("Hi {name}")).toContain("unknown_var");
    expect(validateTemplateText("  ")).toEqual(["empty"]);
    expect(renderTemplate("{scheme} by {date}", { scheme: "A", date: "B" })).toBe("A by B");
  });
});

describe("role matrix", () => {
  it("locked rules cannot be overridden: nobody approves on behalf, browses citizens or makes real decisions", () => {
    for (const perm of ["approve_on_behalf", "browse_all_citizens", "real_decisions"] as const) {
      for (const role of ["citizen", "family", "operator", "officer", "admin"] as const) {
        expect(isGranted(role, perm, { [`${role}:${perm}`]: true })).toBe(false);
      }
    }
    expect(PERMISSIONS.filter((p) => p.locked).length).toBeGreaterThanOrEqual(4);
  });
  it("unlocked rows honour simulated overrides", () => {
    expect(isGranted("operator", "audit_view", {})).toBe(false);
    expect(isGranted("operator", "audit_view", { "operator:audit_view": true })).toBe(true);
  });
});
