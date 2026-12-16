import { describe, expect, it } from "vitest";
import { getScheme } from "@/data/schemes.seed";
import { getSchemeProcessInfo } from "./scheme-process";

describe("getSchemeProcessInfo", () => {
  it("marks portal-or-CSC schemes as optional offline centre visit", () => {
    const pmKisan = getScheme("pm-kisan")!;
    const info = getSchemeProcessInfo(pmKisan);
    expect(info.requirement).toBe("optional_centre");
    expect(info.centreName.en).toContain("CSC");
  });

  it("marks office/field-verification schemes as offline centre visit required", () => {
    const shravanBal = getScheme("shravan-bal")!;
    const info = getSchemeProcessInfo(shravanBal);
    expect(info.requirement).toBe("offline_required");
    expect(info.centreName.en).toContain("Tehsil");
  });

  it("marks pure portal eKYC schemes as online only with no offline visit", () => {
    const vayVandana = getScheme("pmjay-senior-70-addon")!;
    const info = getSchemeProcessInfo(vayVandana);
    expect(info.requirement).toBe("online_only");
    expect(info.note.hi).toBeTruthy();
    expect(info.note.mr).toBeTruthy();

    const yuva = getScheme("cm-yuva-karya-mh")!;
    expect(getSchemeProcessInfo(yuva).requirement).toBe("online_only");
  });
});
