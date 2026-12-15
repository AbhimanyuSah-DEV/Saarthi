import { describe, expect, it } from "vitest";
import { chipsToQuery, filterSchemes, parseNlQuery, searchSchemes, type NlChip } from "./schemes";
import { SCHEMES } from "@/data/schemes.seed";

const keys = (q: string) => parseNlQuery(q).chips.map((c) => c.key).sort();
const search = (q: string, dropped: string[] = []) => {
  const p = parseNlQuery(q);
  return searchSchemes(SCHEMES, chipsToQuery(p.chips.filter((c: NlChip) => !dropped.includes(c.key)), p.keywords));
};

describe("parseNlQuery", () => {
  it("English: pension for farmers in Maharashtra", () => {
    expect(keys("pension for farmers in Maharashtra")).toEqual(["category:pension", "jurisdiction:maharashtra", "need:farmer"]);
    expect(parseNlQuery("pension for farmers in Maharashtra").keywords).toEqual([]);
  });
  it("Hindi: छात्रवृत्ति (scholarship) -> education, not a student need", () => {
    expect(keys("छात्रवृत्ति")).toEqual(["category:education"]);
  });
  it("Marathi: शेती (farming) and शेतकऱ्यांसाठी (for farmers)", () => {
    expect(keys("शेती")).toEqual(["category:farming"]);
    expect(keys("शेतकऱ्यांसाठी")).toContain("need:farmer");
  });
  it("Hindi: बुजुर्गों के लिए पेंशन महाराष्ट्र", () => {
    expect(keys("बुजुर्गों के लिए पेंशन महाराष्ट्र")).toEqual(["category:pension", "jurisdiction:maharashtra", "need:senior"]);
  });
  it("other needs and leftovers", () => {
    expect(keys("widow pension")).toEqual(["category:pension", "need:widow"]);
    expect(keys("gas connection for women")).toEqual(["need:lpg", "need:woman"]);
    expect(parseNlQuery("atal yojana").keywords).toEqual(["atal"]);
    expect(parseNlQuery("").chips).toEqual([]);
  });
});

describe("searchSchemes", () => {
  it("returns the exact fit when one exists", () => {
    const r = search("scholarship for students");
    expect(r.relaxed).toBe(false);
    expect(r.items.map((s) => s.id)).toEqual(expect.arrayContaining(["post-matric", "nmmss"]));
    expect(r.items.every((s) => s.category === "education")).toBe(true);
  });
  it("falls back to closest matches (flagged) when no scheme fits every filter", () => {
    const r = search("pension for farmers in Maharashtra");
    expect(r.relaxed).toBe(true);
    expect(r.items[0].id).toBe("shravan-bal"); // pension + maharashtra = 2 dimensions
    expect(r.items.some((s) => s.id === "pm-kisan")).toBe(true);
  });
  it("removing a chip widens the result", () => {
    const r = search("pension for farmers in Maharashtra", ["need:farmer"]);
    expect(r.relaxed).toBe(false);
    expect(r.items.map((s) => s.id)).toEqual(["shravan-bal"]);
  });
  it("grounded keyword retrieval only returns catalogue entries; no match -> empty", () => {
    expect(search("atal").items.map((s) => s.id)).toEqual(["apy"]);
    expect(search("zzzzqq").items).toEqual([]);
  });
  it("empty query returns everything", () => {
    expect(search("").items).toHaveLength(SCHEMES.length);
  });
});

describe("filterSchemes", () => {
  it("filters by category and jurisdiction", () => {
    expect(filterSchemes(SCHEMES, { category: "healthcare", jurisdiction: "maharashtra" }).map((s) => s.id)).toEqual(["mjpjay"]);
    expect(filterSchemes(SCHEMES, {})).toHaveLength(SCHEMES.length);
  });
});
