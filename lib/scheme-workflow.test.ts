import { describe, expect, it } from "vitest";
import { ageInDays, canTransition, nextStates, validatePublish } from "./scheme-workflow";

const TODAY = new Date("2026-12-15T10:00:00Z");

describe("scheme publication workflow", () => {
  it("unverified -> published needs reviewer, checked date and https source", () => {
    expect(validatePublish({ reviewer: "", checkedAt: "2026-12-10", sourceUrl: "https://pmkisan.gov.in/" }, TODAY)).toEqual(["reviewer"]);
    expect(validatePublish({ reviewer: "A. Rao", checkedAt: "", sourceUrl: "https://x.gov.in" }, TODAY)).toEqual(["date"]);
    expect(validatePublish({ reviewer: "A. Rao", checkedAt: "2027-02-01", sourceUrl: "https://x.gov.in" }, TODAY)).toEqual(["date_future"]);
    expect(validatePublish({ reviewer: "A. Rao", checkedAt: "2026-12-10", sourceUrl: "http://x.gov.in" }, TODAY)).toEqual(["source"]);
    expect(validatePublish({ reviewer: "A. Rao", checkedAt: "2026-12-10", sourceUrl: "https://x.gov.in" }, TODAY)).toEqual([]);
  });
  it("allowed transitions", () => {
    expect(canTransition("unverified", "published")).toBe(true);
    expect(canTransition("published", "expired")).toBe(true);
    expect(canTransition("published", "unverified")).toBe(false);
    expect(canTransition("expired", "published")).toBe(true);
    expect(nextStates("retired")).toEqual([]);
  });
  it("age in days", () => {
    expect(ageInDays("2026-12-05", TODAY)).toBe(10);
    expect(ageInDays("2027-01-01", TODAY)).toBe(0);
  });
});
