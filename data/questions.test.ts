import { describe, expect, it } from "vitest";
import {
  QUESTIONS, QUESTION_BY_ID, REVIEW_ID, answerToRaw, describeRaw, questionForField, firstQuestionId, nextQuestionId, parseVoiceAnswer, prevQuestionId,
  rawToAnswer, sectionProgress, statusOf, straddles, visibleQuestions,
} from "./questions";
import { FIELDS, mkAnswer, profileCompletion } from "@/lib/profile-fields";
import type { ProfileAnswers } from "@/lib/types";

const NOW = new Date("2026-12-15T10:00:00Z");
const A = (o: Record<string, Parameters<typeof mkAnswer>[0]>): ProfileAnswers => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, mkAnswer(v)]));
const ids = (a: ProfileAnswers) => visibleQuestions(a).map((x) => x.id);

describe("graph integrity", () => {
  it("ids are unique and every field key exists in lib/profile-fields (or is an engine companion)", () => {
    expect(new Set(QUESTIONS.map((x) => x.id)).size).toBe(QUESTIONS.length);
    const keys = new Set(FIELDS.map((f) => f.key));
    for (const x of QUESTIONS) expect(keys.has(x.field), x.field).toBe(true);
  });
  it("every relevant profile field has a question", () => {
    const fieldsWithQ = new Set(QUESTIONS.flatMap((x) => [x.field, ...(x.altFields ?? [])]));
    for (const f of FIELDS) expect(fieldsWithQ.has(f.key), f.key).toBe(true);
  });
  it("every node is trilingual, has a spoken prompt and choice nodes have options", () => {
    for (const x of QUESTIONS) {
      expect(x.prompt.hi && x.prompt.mr, x.id).toBeTruthy();
      expect(x.spoken.en && x.spoken.hi && x.spoken.mr, x.id).toBeTruthy();
      if (x.kind === "choice" || x.kind === "select" || x.kind === "multi") expect(x.options?.length, x.id).toBeGreaterThan(1);
      for (const o of x.options ?? []) expect(o.label.hi && o.label.mr, `${x.id}.${o.value}`).toBeTruthy();
    }
  });
  it("sensitive questions match the field definitions, are purpose-explained and (for categories) skippable", () => {
    for (const f of FIELDS) {
      const x = questionForField(f.key)!;
      expect(!!x.sensitive, f.key).toBe(!!f.sensitive);
      if (f.sensitive) expect(x.purpose?.en && x.purpose.hi && x.purpose.mr, f.key).toBeTruthy();
    }
  });
});

describe("branching", () => {
  it("skips irrelevant questions for a basic profile", () => {
    const v = ids({});
    expect(v).toContain("fullName");
    for (const hidden of ["educationLevel", "institution", "landStatus", "landholdingHa", "disabilityPercent", "isPensioner", "ownsPuccaHouse", "pregnantOrLactating", "occupation"]) {
      expect(v, hidden).not.toContain(hidden);
    }
  });
  it("student -> level -> institution", () => {
    expect(ids(A({ isStudent: true }))).toEqual(expect.arrayContaining(["educationLevel", "institution"]));
    expect(ids(A({ isStudent: false }))).not.toContain("educationLevel");
  });
  it("unknown student status never opens the student branch", () => {
    const a: ProfileAnswers = { isStudent: { value: null, status: "unknown", provenance: "self-reported", updatedAt: "" } };
    expect(ids(a)).not.toContain("educationLevel");
  });
  it("farmer -> land status -> landholding (unless no land)", () => {
    expect(ids(A({ isFarmer: true }))).toEqual(expect.arrayContaining(["landStatus", "landholdingHa"]));
    expect(ids(A({ isFarmer: true, landStatus: "none" }))).not.toContain("landholdingHa");
    expect(ids(A({ isFarmer: false }))).not.toContain("landStatus");
  });
  it("senior (>=58) -> pension details, by DOB or by age only", () => {
    expect(ids(A({ dob: "1960-01-01" }))).toContain("isPensioner");
    expect(ids(A({ dob: "2000-01-01" }))).not.toContain("isPensioner");
    expect(ids(A({ age: 64 }))).toContain("isPensioner");
    expect(ids(A({ age: 40 }))).not.toContain("isPensioner");
  });
  it("disability -> percentage; rural -> pucca house; women -> pregnancy; working -> occupation", () => {
    expect(ids(A({ hasDisability: true }))).toContain("disabilityPercent");
    expect(ids(A({ hasDisability: false }))).not.toContain("disabilityPercent");
    expect(ids(A({ residence: "rural" }))).toContain("ownsPuccaHouse");
    expect(ids(A({ residence: "urban" }))).not.toContain("ownsPuccaHouse");
    expect(ids(A({ gender: "female" }))).toContain("pregnantOrLactating");
    expect(ids(A({ gender: "male" }))).not.toContain("pregnantOrLactating");
    expect(ids(A({ employment: "self_employed" }))).toContain("occupation");
    expect(ids(A({ employment: "unemployed" }))).not.toContain("occupation");
  });
  it("navigation: next/prev follow the visible graph and end at review", () => {
    const a = A({ isStudent: false });
    expect(firstQuestionId({})).toBe("fullName");
    expect(nextQuestionId(a, "isStudent")).toBe("hasDisability");
    expect(prevQuestionId(a, "hasDisability")).toBe("isStudent");
    expect(prevQuestionId({}, "fullName")).toBeNull();
    expect(nextQuestionId({}, "hasBankAccount")).toBe(REVIEW_ID);
    expect(prevQuestionId({}, REVIEW_ID)).toBe("hasBankAccount");
  });
  it("status and stepper progress count skipped/unknown as handled but never as known", () => {
    const a: ProfileAnswers = { ...A({ fullName: "Ramesh Patil" }), dob: { value: null, status: "skipped", provenance: "self-reported", updatedAt: "" } };
    expect(statusOf(QUESTION_BY_ID.dob, a)).toBe("skipped");
    expect(statusOf(QUESTION_BY_ID.gender, a)).toBe("unanswered");
    expect(sectionProgress(a).personal.handled).toBe(2);
  });
});

describe("rawToAnswer / answerToRaw", () => {
  it("dob exact stores dob and clears age; age-only stores age and clears dob", () => {
    const exact = rawToAnswer(QUESTION_BY_ID.dob, "1962-03-15", NOW);
    expect(exact).toMatchObject({ ok: true, answer: { values: { dob: "1962-03-15" }, clear: ["age"] } });
    const age = rawToAnswer(QUESTION_BY_ID.dob, "age:62", NOW);
    expect(age).toMatchObject({ ok: true, answer: { values: { age: 62 }, clear: ["dob"] } });
    expect(rawToAnswer(QUESTION_BY_ID.dob, "2030-01-01", NOW)).toEqual({ ok: false, error: "date" });
    expect(rawToAnswer(QUESTION_BY_ID.dob, "age:200", NOW)).toEqual({ ok: false, error: "age" });
  });
  it("household income exact vs approximate range are distinct fields", () => {
    const x = QUESTION_BY_ID.householdIncome;
    expect(rawToAnswer(x, "48000")).toMatchObject({ ok: true, answer: { values: { householdIncome: 48000 }, clear: ["householdIncomeRange"] } });
    expect(rawToAnswer(x, "range:r120_300")).toMatchObject({ ok: true, answer: { values: { householdIncomeRange: "r120_300" }, clear: ["householdIncome"] } });
    expect(rawToAnswer(x, "range:nope")).toEqual({ ok: false, error: "income" });
    expect(rawToAnswer(QUESTION_BY_ID.individualIncome, "range:lt120")).toMatchObject({ ok: true, answer: { values: { individualIncomeRange: "lt120" } } });
  });
  it("validates numbers, phone, choices, multi", () => {
    expect(rawToAnswer(QUESTION_BY_ID.householdSize, "0")).toEqual({ ok: false, error: "range" });
    expect(rawToAnswer(QUESTION_BY_ID.householdSize, "2.5")).toEqual({ ok: false, error: "integer" });
    expect(rawToAnswer(QUESTION_BY_ID.householdSize, "5")).toMatchObject({ ok: true });
    expect(rawToAnswer(QUESTION_BY_ID.mobile, "12345")).toEqual({ ok: false, error: "phone" });
    expect(rawToAnswer(QUESTION_BY_ID.mobile, "+91 98765 43210")).toMatchObject({ ok: true, answer: { values: { mobile: "9876543210" } } });
    expect(rawToAnswer(QUESTION_BY_ID.gender, "robot")).toEqual({ ok: false, error: "choice" });
    expect(rawToAnswer(QUESTION_BY_ID.existingBenefits, ["pension", "none"])).toEqual({ ok: false, error: "none_mix" });
    expect(rawToAnswer(QUESTION_BY_ID.existingBenefits, ["pension", "ration"])).toMatchObject({ ok: true });
    expect(rawToAnswer(QUESTION_BY_ID.isBpl, "no")).toMatchObject({ ok: true, answer: { values: { isBpl: false } } });
    expect(rawToAnswer(QUESTION_BY_ID.isBpl, "")).toEqual({ ok: false, error: "required" });
  });
  it("round-trips stored answers for editing", () => {
    expect(answerToRaw(QUESTION_BY_ID.dob, A({ dob: "1962-03-15" }))).toBe("1962-03-15");
    expect(answerToRaw(QUESTION_BY_ID.dob, A({ age: 62 }))).toBe("age:62");
    expect(answerToRaw(QUESTION_BY_ID.householdIncome, A({ householdIncomeRange: "lt120" }))).toBe("range:lt120");
    expect(answerToRaw(QUESTION_BY_ID.isBpl, A({ isBpl: false }))).toBe("no");
    expect(answerToRaw(QUESTION_BY_ID.isBpl, { isBpl: { value: null, status: "unknown", provenance: "self-reported", updatedAt: "" } })).toBeNull();
  });
  it("describes values in the user's language", () => {
    expect(describeRaw(QUESTION_BY_ID.isBpl, "no", "hi")).toBe("नहीं");
    expect(describeRaw(QUESTION_BY_ID.maritalStatus, "widowed", "mr")).toContain("विधवा");
    expect(describeRaw(QUESTION_BY_ID.householdIncome, "range:lt120", "en")).toBe("Below ₹1.2 L");
    expect(describeRaw(QUESTION_BY_ID.dob, "age:62", "en")).toBe("Age 62 years");
  });
});

describe("voice answer parser per question (en / hi / mr)", () => {
  const p = (id: string, text: string) => parseVoiceAnswer(QUESTION_BY_ID[id], text, NOW);
  it("yes/no in all three languages", () => {
    expect(p("isBpl", "yes")).toEqual({ ok: true, type: "value", raw: "yes" });
    expect(p("isBpl", "हाँ")).toEqual({ ok: true, type: "value", raw: "yes" });
    expect(p("isBpl", "होय")).toEqual({ ok: true, type: "value", raw: "yes" });
    expect(p("isBpl", "नहीं")).toEqual({ ok: true, type: "value", raw: "no" });
    expect(p("isBpl", "नाही")).toEqual({ ok: true, type: "value", raw: "no" });
    expect(p("isBpl", "banana")).toEqual({ ok: false, reason: "unrecognised" });
  });
  it("'I don't know' is `unknown`, never No; prefer-not / skip -> skipped", () => {
    expect(p("isBpl", "I don't know")).toEqual({ ok: true, type: "unknown" });
    expect(p("isBpl", "पता नहीं")).toEqual({ ok: true, type: "unknown" });
    expect(p("isBpl", "माहीत नाही")).toEqual({ ok: true, type: "unknown" });
    expect(p("category", "prefer not to say")).toEqual({ ok: true, type: "skipped" });
    expect(p("category", "सांगायचे नाही")).toEqual({ ok: true, type: "skipped" });
    expect(p("isBpl", "skip")).toEqual({ ok: true, type: "skipped" });
  });
  it("name is mandatory-ish: 'I don't know' is not accepted for fullName", () => {
    expect(p("fullName", "I don't know")).toEqual({ ok: false, reason: "unrecognised" });
    expect(p("fullName", "my name is ramesh patil")).toEqual({ ok: true, type: "value", raw: "Ramesh Patil" });
    expect(p("address", "Next to the temple, Shivaji Nagar")).toMatchObject({ ok: true, type: "value" });
  });
  it("dob: exact date, or just an age", () => {
    expect(p("dob", "15 मार्च 1962")).toEqual({ ok: true, type: "value", raw: "1962-03-15" });
    expect(p("dob", "१५/०३/१९६२")).toEqual({ ok: true, type: "value", raw: "1962-03-15" });
    expect(p("dob", "I only know my age, sixty two")).toEqual({ ok: true, type: "value", raw: "age:62" });
    expect(p("dob", "माझे वय बासष्ठ वर्षे")).toEqual({ ok: true, type: "value", raw: "age:62" });
  });
  it("income: exact amounts in words; 'below 1.2 lakh' maps to a range; vague range does not become exact", () => {
    expect(p("householdIncome", "twenty thousand")).toEqual({ ok: true, type: "value", raw: "20000" });
    expect(p("householdIncome", "बीस हज़ार")).toEqual({ ok: true, type: "value", raw: "20000" });
    expect(p("householdIncome", "वीस हजार")).toEqual({ ok: true, type: "value", raw: "20000" });
    expect(p("householdIncome", "1.5 lakh")).toEqual({ ok: true, type: "value", raw: "150000" });
    expect(p("householdIncome", "below 1.2 lakh")).toEqual({ ok: true, type: "value", raw: "range:lt120" });
    expect(p("householdIncome", "above 6 lakh")).toEqual({ ok: true, type: "value", raw: "range:gt600" });
    expect(p("householdIncome", "below 5 lakh")).toEqual({ ok: false, reason: "ambiguous" });
  });
  it("choices by synonyms in en/hi/mr", () => {
    expect(p("gender", "I am a woman")).toEqual({ ok: true, type: "value", raw: "female" });
    expect(p("gender", "पुरुष")).toEqual({ ok: true, type: "value", raw: "male" });
    expect(p("maritalStatus", "विधवा")).toEqual({ ok: true, type: "value", raw: "widowed" });
    expect(p("maritalStatus", "अविवाहित")).toEqual({ ok: true, type: "value", raw: "single" });
    expect(p("employment", "I am a farmer")).toEqual({ ok: true, type: "value", raw: "self_employed" });
    expect(p("employment", "मी निवृत्त आहे")).toEqual({ ok: true, type: "value", raw: "retired" });
    expect(p("employment", "I am unemployed")).toEqual({ ok: true, type: "value", raw: "unemployed" });
    expect(p("residence", "गावात")).toEqual({ ok: true, type: "value", raw: "rural" });
    expect(p("state", "महाराष्ट्र")).toEqual({ ok: true, type: "value", raw: "Maharashtra" });
    expect(p("state", "I live in Uttar Pradesh")).toEqual({ ok: true, type: "value", raw: "Uttar Pradesh" });
    expect(p("educationLevel", "post graduate")).toEqual({ ok: true, type: "value", raw: "postgraduate" });
    expect(p("educationLevel", "बारावी")).toEqual({ ok: true, type: "value", raw: "school_11_12" });
    expect(p("landStatus", "I don't own land")).toEqual({ ok: true, type: "value", raw: "none" });
    expect(p("landStatus", "tenant")).toEqual({ ok: true, type: "value", raw: "tenant" });
    expect(p("category", "obc")).toEqual({ ok: true, type: "value", raw: "obc" });
    expect(p("gender", "male or female")).toEqual({ ok: false, reason: "ambiguous" });
  });
  it("multi-select and numbers", () => {
    expect(p("existingBenefits", "pension and ration card")).toEqual({ ok: true, type: "value", raw: ["pension", "ration"] });
    expect(p("existingBenefits", "none")).toEqual({ ok: true, type: "value", raw: ["none"] });
    expect(p("existingBenefits", "pension and none")).toEqual({ ok: false, reason: "ambiguous" });
    expect(p("householdSize", "five")).toEqual({ ok: true, type: "value", raw: "5" });
    expect(p("householdSize", "पाच")).toEqual({ ok: true, type: "value", raw: "5" });
    expect(p("householdSize", "five hundred")).toEqual({ ok: false, reason: "out_of_range" });
    expect(p("landholdingHa", "2.5")).toEqual({ ok: true, type: "value", raw: "2.5" });
    expect(p("disabilityPercent", "eighty")).toEqual({ ok: true, type: "value", raw: "80" });
    expect(p("mobile", "9876543210")).toEqual({ ok: true, type: "value", raw: "9876543210" });
  });
});

describe("income range helpers + completion", () => {
  it("detects thresholds a range straddles", () => {
    expect(straddles("r120_300", [21000, 200000, 250000])).toEqual([200000, 250000]);
    expect(straddles("lt120", [21000, 200000])).toEqual([21000]);
    expect(straddles("gt600", [500000])).toEqual([]);
    expect(straddles("gt600", [800000])).toEqual([800000]);
  });
  it("completion treats age as DOB and a range as income, but not a blank", () => {
    const base = A({ fullName: "X", gender: "male", mobile: "9876543210", state: "Maharashtra", district: "Pune", residence: "urban", maritalStatus: "single", employment: "employed", isStudent: false, isFarmer: false, isBpl: false, hasBankAccount: true });
    expect(profileCompletion(base).missing).toEqual(expect.arrayContaining(["dob", "householdIncome"]));
    const done = { ...base, ...A({ age: 40, householdIncomeRange: "lt120" }) };
    expect(profileCompletion(done).missing).not.toContain("dob");
    expect(profileCompletion(done).missing).not.toContain("householdIncome");
  });
});
