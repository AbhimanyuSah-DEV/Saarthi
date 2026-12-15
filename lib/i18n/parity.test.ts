import { describe, expect, it } from "vitest";
import { DICT } from "./index";

/** keys that are intentionally English-only (brand strings) */
const EN_ONLY = new Set(["brand.tagline.en"]);

describe("i18n parity", () => {
  it("every English key has Hindi and Marathi", () => {
    const missingHi = Object.keys(DICT.en).filter((k) => !EN_ONLY.has(k) && !DICT.hi[k]);
    const missingMr = Object.keys(DICT.en).filter((k) => !EN_ONLY.has(k) && !DICT.mr[k]);
    expect({ missingHi, missingMr }).toEqual({ missingHi: [], missingMr: [] });
  });
});
