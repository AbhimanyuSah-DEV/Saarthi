import type { AnswerValue, LocalText, ProfileAnswer, ProfileAnswers } from "./types";

/**
 * Canonical profile field keys used by the question graph, the eligibility engine,
 * application prefill and the AI. A field's `sensitive` flag means: optional,
 * purpose-explained, never inferred (PDF §07).
 */
export interface FieldDef {
  key: string;
  label: LocalText;
  sensitive?: boolean;
  /** counts toward completion only when this predicate (on answers) is true */
  relevantIf?: (a: ProfileAnswers) => boolean;
  /** part of the always-needed core */
  core?: boolean;
}

const val = (a: ProfileAnswers, k: string): AnswerValue | undefined =>
  a[k]?.status === "known" ? a[k].value : undefined;
export const answerValue = val;

export const FIELDS: FieldDef[] = [
  { key: "fullName", core: true, label: { en: "Full name", hi: "पूरा नाम", mr: "पूर्ण नाव" } },
  { key: "dob", core: true, label: { en: "Date of birth", hi: "जन्म तिथि", mr: "जन्मतारीख" } },
  { key: "gender", core: true, label: { en: "Gender", hi: "लिंग", mr: "लिंग" } },
  { key: "mobile", core: true, label: { en: "Mobile number", hi: "मोबाइल नंबर", mr: "मोबाइल क्रमांक" } },
  { key: "state", core: true, label: { en: "State", hi: "राज्य", mr: "राज्य" } },
  { key: "district", core: true, label: { en: "District", hi: "ज़िला", mr: "जिल्हा" } },
  { key: "residence", core: true, label: { en: "Rural / Urban", hi: "ग्रामीण / शहरी", mr: "ग्रामीण / शहरी" } },
  { key: "address", label: { en: "Address (optional)", hi: "पता (वैकल्पिक)", mr: "पत्ता (ऐच्छिक)" } },
  { key: "maritalStatus", core: true, label: { en: "Marital status", hi: "वैवाहिक स्थिति", mr: "वैवाहिक स्थिती" } },
  { key: "employment", core: true, label: { en: "Employment", hi: "रोज़गार", mr: "रोजगार" } },
  { key: "occupation", relevantIf: (a) => val(a, "employment") === "employed" || val(a, "employment") === "self_employed", label: { en: "Occupation", hi: "पेशा", mr: "व्यवसाय" } },
  { key: "isStudent", core: true, label: { en: "Currently a student", hi: "क्या आप विद्यार्थी हैं", mr: "विद्यार्थी आहात का" } },
  { key: "educationLevel", relevantIf: (a) => val(a, "isStudent") === true, label: { en: "Education level", hi: "शिक्षा स्तर", mr: "शिक्षण स्तर" } },
  { key: "institution", relevantIf: (a) => val(a, "isStudent") === true, label: { en: "Institution", hi: "संस्था", mr: "संस्था" } },
  { key: "isFarmer", core: true, label: { en: "Farmer", hi: "किसान", mr: "शेतकरी" } },
  { key: "landStatus", relevantIf: (a) => val(a, "isFarmer") === true, label: { en: "Land status", hi: "भूमि स्थिति", mr: "जमिनीची स्थिती" } },
  { key: "landholdingHa", relevantIf: (a) => val(a, "isFarmer") === true, label: { en: "Landholding (hectares)", hi: "भूमि (हेक्टेयर)", mr: "जमीन (हेक्टर)" } },
  { key: "individualIncome", label: { en: "Individual annual income", hi: "व्यक्तिगत वार्षिक आय", mr: "वैयक्तिक वार्षिक उत्पन्न" } },
  { key: "householdIncome", core: true, label: { en: "Household annual income", hi: "परिवार की वार्षिक आय", mr: "कुटुंबाचे वार्षिक उत्पन्न" } },
  { key: "householdIncomeRange", label: { en: "Household income (range)", hi: "परिवार की आय (सीमा)", mr: "कुटुंबाचे उत्पन्न (श्रेणी)" } },
  { key: "householdSize", label: { en: "People in household", hi: "परिवार के सदस्य", mr: "कुटुंबातील सदस्य" } },
  { key: "isBpl", core: true, label: { en: "BPL / priority household", hi: "बीपीएल / प्राथमिकता परिवार", mr: "बीपीएल / प्राधान्य कुटुंब" } },
  { key: "category", sensitive: true, label: { en: "Social category", hi: "सामाजिक श्रेणी", mr: "सामाजिक प्रवर्ग" } },
  { key: "hasDisability", sensitive: true, label: { en: "Disability", hi: "दिव्यांगता", mr: "दिव्यांगत्व" } },
  { key: "disabilityPercent", sensitive: true, relevantIf: (a) => val(a, "hasDisability") === true, label: { en: "Disability percentage", hi: "दिव्यांगता प्रतिशत", mr: "दिव्यांगत्व टक्केवारी" } },
  { key: "isOrphan", sensitive: true, label: { en: "Orphan / dependent status", hi: "अनाथ स्थिति", mr: "अनाथ स्थिती" } },
  { key: "ownsPuccaHouse", relevantIf: (a) => val(a, "residence") === "rural", label: { en: "Owns a pucca house", hi: "पक्का मकान है", mr: "पक्के घर आहे" } },
  { key: "hasLpg", label: { en: "Has LPG connection", hi: "एलपीजी कनेक्शन", mr: "एलपीजी जोडणी" } },
  { key: "paysIncomeTax", label: { en: "Pays income tax", hi: "आयकर देते हैं", mr: "आयकर भरता" } },
  { key: "isPensioner", relevantIf: (a) => ageOf(a) !== null && (ageOf(a) as number) >= 58, label: { en: "Receives another pension", hi: "अन्य पेंशन", mr: "इतर पेन्शन" } },
  { key: "hasBankAccount", core: true, label: { en: "Has a bank account", hi: "बैंक खाता", mr: "बँक खाते" } },
  { key: "pregnantOrLactating", label: { en: "Pregnant or lactating", hi: "गर्भवती / स्तनपान", mr: "गर्भवती / स्तनदा" } },
  { key: "existingBenefits", label: { en: "Existing benefits", hi: "मौजूदा लाभ", mr: "सध्याचे लाभ" } },
];

/** Maps range-bucket ids from the "approx annual family income" question (Reference A) to bounds. */
export const INCOME_RANGES: Record<string, { min: number; max: number; label: LocalText }> = {
  lt120: { min: 0, max: 120000, label: { en: "Below ₹1.2 L", hi: "₹1.2 लाख से कम", mr: "₹1.2 लाखांपेक्षा कमी" } },
  r120_300: { min: 120000, max: 300000, label: { en: "₹1.2 L – ₹3 L", hi: "₹1.2 – ₹3 लाख", mr: "₹1.2 – ₹3 लाख" } },
  r300_600: { min: 300000, max: 600000, label: { en: "₹3 L – ₹6 L", hi: "₹3 – ₹6 लाख", mr: "₹3 – ₹6 लाख" } },
  gt600: { min: 600000, max: Number.POSITIVE_INFINITY, label: { en: "Above ₹6 L", hi: "₹6 लाख से अधिक", mr: "₹6 लाखांपेक्षा जास्त" } },
};

export function computeAge(dobIso: string, now = new Date()): number | null {
  const d = new Date(dobIso);
  if (Number.isNaN(d.getTime())) return null;
  let age = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
  return age;
}

/** Age from exact DOB, else from an explicit `age` answer. */
export function ageOf(a: ProfileAnswers, now = new Date()): number | null {
  const dob = val(a, "dob");
  if (typeof dob === "string") return computeAge(dob, now);
  const age = val(a, "age");
  return typeof age === "number" ? age : null;
}

/** Fields that count toward completion given current answers (sensitive optional fields excluded). */
export function relevantFieldKeys(a: ProfileAnswers): string[] {
  return FIELDS.filter((f) => !f.sensitive && (f.core || f.relevantIf?.(a))).map((f) => f.key);
}

/**
 * Completion = answered-or-explicitly-skipped relevant fields / relevant fields.
 * Based on relevant non-sensitive fields only (PDF §07). `unknown`/`skipped` count as handled
 * so the citizen may continue with an incomplete profile, but they stay `UNKNOWN` for eligibility.
 */
export function profileCompletion(a: ProfileAnswers): { done: number; total: number; pct: number; missing: string[] } {
  const keys = relevantFieldKeys(a);
  // An exact age satisfies a missing DOB, and an approximate income range satisfies a missing exact income
  // (eligibility still treats a straddling range as UNKNOWN; see engine).
  const satisfiedBy: Record<string, string> = { dob: "age", householdIncome: "householdIncomeRange", individualIncome: "individualIncomeRange" };
  const isKnown = (k: string) => a[k]?.status === "known" || (satisfiedBy[k] !== undefined && a[satisfiedBy[k]]?.status === "known");
  const missing = keys.filter((k) => !isKnown(k));
  const done = keys.length - missing.length;
  return { done, total: keys.length, pct: keys.length ? Math.round((done / keys.length) * 100) : 0, missing };
}

export function mkAnswer(value: AnswerValue, status: ProfileAnswer["status"] = "known", provenance: ProfileAnswer["provenance"] = "self-reported"): ProfileAnswer {
  return { value, status, provenance, updatedAt: new Date().toISOString() };
}

export const fieldLabel = (key: string): LocalText => FIELDS.find((f) => f.key === key)?.label ?? { en: key };
