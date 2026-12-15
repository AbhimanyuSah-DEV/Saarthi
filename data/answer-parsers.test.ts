import { describe, expect, it } from "vitest";
import {
  HI_NUMBER_WORDS, MR_NUMBER_WORDS, matchOptions, parseAge, parseDate, parseIntent, parseName, parseNumber, parsePhone, parseYesNo,
} from "./answer-parsers";

const NOW = new Date("2026-12-15T10:00:00Z");

describe("number words tables", () => {
  it("have 99 entries each", () => {
    expect(HI_NUMBER_WORDS).toHaveLength(99);
    expect(MR_NUMBER_WORDS).toHaveLength(99);
  });
});

describe("parseNumber", () => {
  it.each([
    ["20000", 20000],
    ["₹50,000", 50000],
    ["Rs 1,50,000", 150000],
    ["twenty thousand", 20000],
    ["twenty five thousand", 25000],
    ["one lakh", 100000],
    ["two lakh fifty thousand", 250000],
    ["1.5 lakh", 150000],
    ["one and a half lakh", 150000],
    ["3 lakh 20 thousand", 320000],
    ["two thousand five hundred", 2500],
    ["बीस हज़ार", 20000],
    ["बीस हजार रुपये", 20000],
    ["पचास हज़ार", 50000],
    ["एक लाख", 100000],
    ["डेढ़ लाख", 150000],
    ["ढाई लाख", 250000],
    ["साढ़े तीन लाख", 350000],
    ["वीस हजार", 20000],
    ["पन्नास हजार", 50000],
    ["दीड लाख", 150000],
    ["अडीच लाख", 250000],
    ["दोन लाख", 200000],
    ["२०,०००", 20000],
    ["५०००० रुपये", 50000],
    ["sixty two", 62],
    ["बासष्ठ", 62],
    ["बासठ", 62],
    ["साठ", 60],
  ])("%s -> %d", (text, n) => {
    expect(parseNumber(text)).toBe(n);
  });
  it("returns null when there is no number", () => {
    expect(parseNumber("I do not know")).toBeNull();
    expect(parseNumber("")).toBeNull();
  });
  it("age", () => {
    expect(parseAge("I am 62 years old")).toBe(62);
    expect(parseAge("मैं साठ साल का हूँ")).toBe(60);
    expect(parseAge("माझे वय बासष्ठ वर्षे")).toBe(62);
    expect(parseAge("500")).toBeNull();
  });
});

describe("parseYesNo / intents", () => {
  it.each([
    ["yes", "yes"], ["Yeah sure", "yes"], ["haan", "yes"], ["हाँ", "yes"], ["हां जी", "yes"], ["होय", "yes"], ["हो", "yes"], ["बरोबर", "yes"], ["I do", "yes"],
    ["no", "no"], ["nope", "no"], ["I don't have", "no"], ["नहीं", "no"], ["नही", "no"], ["जी नहीं", "no"], ["नाही", "no"], ["नको", "no"],
  ])("%s", (text, expected) => {
    expect(parseYesNo(text)).toBe(expected);
  });
  it("unknown is never read as No", () => {
    expect(parseYesNo("I don't know")).toBeNull();
    expect(parseYesNo("पता नहीं")).toBeNull();
    expect(parseYesNo("माहीत नाही")).toBeNull();
    expect(parseIntent("I don't know")).toBe("unknown");
    expect(parseIntent("पता नहीं")).toBe("unknown");
    expect(parseIntent("माहीत नाही")).toBe("unknown");
    expect(parseIntent("not sure")).toBe("unknown");
  });
  it("prefer not to say / skip", () => {
    expect(parseIntent("prefer not to say")).toBe("prefer_not");
    expect(parseIntent("मैं नहीं बताना चाहता")).toBe("prefer_not");
    expect(parseIntent("सांगायचे नाही")).toBe("prefer_not");
    expect(parseIntent("skip")).toBe("skip");
    expect(parseIntent("वगळा")).toBe("skip");
    expect(parseIntent("yes")).toBeNull();
  });
});

describe("parseDate", () => {
  it.each([
    ["15/03/1962", "1962-03-15"],
    ["15-03-1962", "1962-03-15"],
    ["1962-03-15", "1962-03-15"],
    ["15 March 1962", "1962-03-15"],
    ["March 15, 1962", "1962-03-15"],
    ["15th of March 1962", "1962-03-15"],
    ["१५ मार्च १९६२", "1962-03-15"],
    ["15 मार्च 1962", "1962-03-15"],
    ["1 जनवरी 1960", "1960-01-01"],
    ["५ ऑगस्ट १९७५", "1975-08-05"],
    ["2 जुलै 1980", "1980-07-02"],
    ["15/03/62", "1962-03-15"],
    ["25/12/98", "1998-12-25"],
  ])("%s", (text, iso) => {
    expect(parseDate(text, NOW)).toBe(iso);
  });
  it("rejects impossible, future and ancient dates", () => {
    expect(parseDate("31/02/1990", NOW)).toBeNull();
    expect(parseDate("15/03/2030", NOW)).toBeNull();
    expect(parseDate("15/03/1850", NOW)).toBeNull();
    expect(parseDate("I only know my age", NOW)).toBeNull();
  });
});

describe("parsePhone / name", () => {
  it("phone", () => {
    expect(parsePhone("98765 43210")).toBe("9876543210");
    expect(parsePhone("+91 98765-43210")).toBe("9876543210");
    expect(parsePhone("09876543210")).toBe("9876543210");
    expect(parsePhone("९८७६५४३२१०")).toBe("9876543210");
    expect(parsePhone("nine eight seven six five four three two one zero")).toBe("9876543210");
    expect(parsePhone("12345")).toBeNull();
    expect(parsePhone("1234567890")).toBeNull();
  });
  it("name", () => {
    expect(parseName("my name is ramesh patil")).toBe("Ramesh Patil");
    expect(parseName("I am Sunita")).toBe("Sunita");
    expect(parseName("मेरा नाम रमेश पाटिल है")).toBe("रमेश पाटिल");
    expect(parseName("माझे नाव रमेश पाटील आहे")).toBe("रमेश पाटील");
    expect(parseName("मी सुनीता")).toBe("सुनीता");
    expect(parseName("12345")).toBeNull();
    expect(parseName("")).toBeNull();
  });
});

describe("matchOptions", () => {
  const marital = [
    { value: "single", synonyms: ["single", "unmarried", "अविवाहित"] },
    { value: "married", synonyms: ["married", "विवाहित"] },
  ];
  it("does not confuse unmarried with married", () => {
    expect(matchOptions("I am unmarried", marital)).toEqual(["single"]);
    expect(matchOptions("अविवाहित", marital)).toEqual(["single"]);
    expect(matchOptions("विवाहित", marital)).toEqual(["married"]);
    expect(matchOptions("I am married", marital)).toEqual(["married"]);
  });
  it("female is not male", () => {
    const g = [{ value: "male", synonyms: ["male", "man"] }, { value: "female", synonyms: ["female", "woman"] }];
    expect(matchOptions("female", g)).toEqual(["female"]);
    expect(matchOptions("I am a woman", g)).toEqual(["female"]);
    expect(matchOptions("male", g)).toEqual(["male"]);
  });
});
