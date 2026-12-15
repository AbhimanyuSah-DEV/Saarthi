import { describe, expect, it } from "vitest";
import {
  BLUR_VARIANCE_THRESHOLD, buildExtraction, classifyDocument, expiryState, findMismatches, laplacianVariance,
  nameVariant, namesMatch, normDate, parseExplicitExpiry,
} from "./doc-analysis";
import { MAX_FILE_BYTES, detectKind, estimatePdfPages, getBatchLimit, validateFileMeta } from "./doc-limits";

const bytes = (...b: number[]) => new Uint8Array(b);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31);

describe("validateFileMeta", () => {
  it("accepts valid pdf / png / jpg", () => {
    expect(validateFileMeta({ name: "a.pdf", type: "application/pdf", size: 1000, head: PDF })).toEqual({ ok: true, kind: "pdf" });
    expect(validateFileMeta({ name: "a.PNG", type: "image/png", size: 1000, head: PNG })).toEqual({ ok: true, kind: "png" });
    expect(validateFileMeta({ name: "a.jpeg", type: "", size: 1000, head: JPG })).toEqual({ ok: true, kind: "jpg" });
  });
  it("rejects size problems", () => {
    expect(validateFileMeta({ name: "a.pdf", type: "application/pdf", size: 0, head: PDF })).toEqual({ ok: false, reason: "empty" });
    expect(validateFileMeta({ name: "a.pdf", type: "application/pdf", size: MAX_FILE_BYTES + 1, head: PDF })).toEqual({ ok: false, reason: "too_large" });
  });
  it("rejects wrong extension, mime, and spoofed signature", () => {
    expect(validateFileMeta({ name: "a.exe", type: "", size: 10, head: PDF })).toEqual({ ok: false, reason: "bad_extension" });
    expect(validateFileMeta({ name: "a.pdf.exe", type: "", size: 10, head: PDF })).toEqual({ ok: false, reason: "bad_extension" });
    expect(validateFileMeta({ name: "a.exe.pdf", type: "application/pdf", size: 10, head: PDF })).toEqual({ ok: false, reason: "double_extension" });
    expect(validateFileMeta({ name: "a.pdf", type: "text/html", size: 10, head: PDF })).toEqual({ ok: false, reason: "bad_mime" });
    expect(validateFileMeta({ name: "a.png", type: "image/png", size: 10, head: bytes(0x4d, 0x5a, 0x90) })).toEqual({ ok: false, reason: "bad_signature" });
    expect(validateFileMeta({ name: "a.png", type: "image/png", size: 10, head: JPG })).toEqual({ ok: false, reason: "type_mismatch" });
  });
  it("flags PDFs with active content", () => {
    expect(validateFileMeta({ name: "a.pdf", type: "application/pdf", size: 10, head: PDF, pdfText: "%PDF-1.4 /JavaScript (app.alert)" })).toEqual({ ok: false, reason: "active_content" });
  });
  it("detectKind / pages / batch limit", () => {
    expect(detectKind(bytes(1, 2, 3))).toBeNull();
    expect(estimatePdfPages("<< /Type /Pages >> << /Type /Page >> << /Type /Page >>")).toBe(2);
    expect(getBatchLimit()).toBeGreaterThanOrEqual(1);
  });
});

describe("classification", () => {
  it("uses filename keywords then a deterministic fallback", () => {
    expect(classifyDocument("my-aadhar-card.jpg", "abc").type).toBe("aadhaar");
    expect(classifyDocument("Income_Certificate_2025.pdf", "abc").type).toBe("income_certificate");
    expect(classifyDocument("IMG_2041.jpg", "00ff00ff", ["ration_card", "bpl_card"])).toEqual(classifyDocument("IMG_2041.jpg", "00ff00ff", ["ration_card", "bpl_card"]));
    expect(classifyDocument("IMG_2041.jpg", "00ff00ff").type).toBe("other");
    expect(classifyDocument("IMG_2041.jpg", "00ff00ff", ["ration_card"]).confidence).toBeLessThan(0.5);
  });
});

describe("dates and expiry", () => {
  it("normalises dates", () => {
    expect(normDate("31/03/2027")).toBe("2027-03-31");
    expect(normDate("2027-02-30")).toBeNull();
    expect(normDate("nope")).toBeNull();
  });
  it("parses ONLY explicit expiry, never infers", () => {
    expect(parseExplicitExpiry("income_valid-till-2027-03-31.png")).toBe("2027-03-31");
    expect(parseExplicitExpiry("income-certificate.png")).toBeNull();
  });
  it("expiry states", () => {
    const now = new Date("2026-06-01T10:00:00Z");
    expect(expiryState(null, now)).toBe("none");
    expect(expiryState("2026-05-20", now)).toBe("expired");
    expect(expiryState("2026-06-10", now)).toBe("expiring");
    expect(expiryState("2027-06-10", now)).toBe("valid");
    expect(expiryState("2026-06-01", now)).not.toBe("expired");
  });
});

describe("profile comparison", () => {
  it("name match ignores case/order, flags Patil vs Patel", () => {
    expect(namesMatch("Ramesh Patil", "ramesh  patil")).toBe(true);
    expect(namesMatch("Patil Ramesh", "Ramesh Patil")).toBe(true);
    expect(namesMatch("Ramesh Patel", "Ramesh Patil")).toBe(false);
    expect(nameVariant("Ramesh Patil")).toBe("Ramesh Patel");
    expect(namesMatch(nameVariant("Sunita Devi"), "Sunita Devi")).toBe(false);
  });
  it("finds mismatches only when both sides have values", () => {
    const fields = buildExtraction("aadhaar", { fullName: "Ramesh Patil", dob: "1960-01-02" }, "abcdef0123456789", { fullName: "Ramesh Patel" });
    const m = findMismatches(fields, { fullName: "Ramesh Patil", dob: "1960-01-02" });
    expect(m.map((x) => x.code)).toEqual(["name_mismatch"]);
    expect(findMismatches(fields, {})).toEqual([]);
    const dob = findMismatches([{ key: "dob", label: "", value: "03/01/1960", confidence: 1 }], { dob: "1960-01-02" });
    expect(dob[0]?.code).toBe("dob_mismatch");
  });
});

describe("extraction fixtures", () => {
  it("masks identifiers and never fabricates expiry", () => {
    const f = buildExtraction("aadhaar", { fullName: "Ramesh Patil" }, "9f8e7d6c5b4a3921");
    const id = f.find((x) => x.key === "idNumber");
    expect(id?.masked).toBe(true);
    expect(id?.value).toMatch(/^X+( X+)* ?\d{4}$|^XXXX XXXX \d{4}$/);
    expect((id?.value.match(/\d/g) ?? []).length).toBe(4);
    const inc = buildExtraction("income_certificate", { fullName: "A B" }, "9f8e7d6c5b4a3921");
    expect(inc.some((x) => x.key === "validTill")).toBe(false);
    const incExp = buildExtraction("income_certificate", { fullName: "A B" }, "9f8e7d6c5b4a3921", { validTill: "2027-01-01" });
    expect(incExp.find((x) => x.key === "validTill")?.value).toBe("2027-01-01");
  });
  it("unknown values are empty and need confirmation", () => {
    const f = buildExtraction("address_proof", { fullName: "A B" }, "1234567890abcdef");
    const a = f.find((x) => x.key === "address");
    expect(a).toMatchObject({ value: "", needsConfirmation: true });
  });
});

describe("blur metric", () => {
  const W = 64, H = 64;
  it("sharp checkerboard scores far above a smooth gradient", () => {
    const sharp = new Float32Array(W * H), smooth = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      sharp[y * W + x] = ((x >> 2) + (y >> 2)) % 2 ? 255 : 0;
      smooth[y * W + x] = (x / W) * 255;
    }
    expect(laplacianVariance(sharp, W, H)).toBeGreaterThan(BLUR_VARIANCE_THRESHOLD * 10);
    expect(laplacianVariance(smooth, W, H)).toBeLessThan(BLUR_VARIANCE_THRESHOLD);
  });
});
