import { describe, expect, it } from "vitest";
import { fitWithin, compressImage } from "./compress-image";

describe("fitWithin", () => {
  it("scales the longer side down and keeps aspect ratio", () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(1000, 3000, 1500)).toEqual({ width: 500, height: 1500 });
  });
  it("never upscales and handles bad input", () => {
    expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(0, 10, 100)).toEqual({ width: 0, height: 0 });
  });
});
describe("compressImage", () => {
  it("returns the original outside a browser or for non-images", async () => {
    const f = new File(["x"], "a.pdf", { type: "application/pdf" });
    const r = await compressImage(f);
    expect(r.compressed).toBe(false);
    expect(r.file).toBe(f);
  });
});
