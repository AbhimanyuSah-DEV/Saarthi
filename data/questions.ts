import type { AnswerValue, Locale, LocalText, ProfileAnswers } from "@/lib/types";
import { INCOME_RANGES, ageOf, answerValue } from "@/lib/profile-fields";
import { formatDate, formatINR, formatNumber, lt } from "@/lib/utils";
import { STATES } from "@/data/states";
import {
  isoDate, matchOptions, norm, parseAge, parseDate, parseFreeText, parseIntent, parseName, parseNumber, parsePhone, parseYesNo,
} from "@/data/answer-parsers";

/**
 * Adaptive question graph (PDF §07 / PRD §4.3). ONE question per screen; `showIf` skips irrelevant ones.
 * Field keys are exactly those of lib/profile-fields.ts (plus the engine-supported `age` and `*Range` companions).
 * Sensitive questions are optional, carry a purpose text and offer "Prefer not to say" (stored as `skipped`, never "No").
 * Pure module (no React, no store) so branching and voice parsing are unit-tested.
 */

export type SectionId = "personal" | "family" | "income" | "life" | "documents" | "review";
export const SECTIONS: { id: SectionId; label: LocalText }[] = [
  { id: "personal", label: { en: "Personal Details", hi: "व्यक्तिगत विवरण", mr: "वैयक्तिक तपशील" } },
  { id: "family", label: { en: "Family Details", hi: "पारिवारिक विवरण", mr: "कौटुंबिक तपशील" } },
  { id: "income", label: { en: "Income & Occupation", hi: "आय और पेशा", mr: "उत्पन्न आणि व्यवसाय" } },
  { id: "life", label: { en: "Life Situation", hi: "जीवन की स्थिति", mr: "जीवनातील स्थिती" } },
  { id: "documents", label: { en: "Documents", hi: "दस्तावेज़", mr: "कागदपत्रे" } },
  { id: "review", label: { en: "Review", hi: "समीक्षा", mr: "पुनरावलोकन" } },
];
export const sectionLabel = (id: SectionId): LocalText => SECTIONS.find((s) => s.id === id)?.label ?? { en: id };

export type QKind = "text" | "phone" | "dob" | "yesno" | "choice" | "select" | "multi" | "number" | "income";
/** Raw (string) form of an answer while editing: ISO date / `age:62` / digits / `range:<id>` / `yes|no` / option value / option[] */
export type Raw = string | string[];

export interface QOption { value: string; label: LocalText; synonyms: string[] }

export interface Question {
  id: string;
  section: SectionId;
  /** primary profile field key (lib/profile-fields.ts) */
  field: string;
  /** other keys this question may write (age for dob, *Range for income) */
  altFields?: string[];
  kind: QKind;
  prompt: LocalText;
  /** text read aloud when the user taps "Read aloud" (conversational; includes the answer hint) */
  spoken: LocalText;
  help?: LocalText;
  options?: QOption[];
  showIf?: (a: ProfileAnswers) => boolean;
  /** sensitive: optional + purpose text + "Prefer not to say" */
  sensitive?: boolean;
  purpose?: LocalText;
  /** shown with an "Optional" tag */
  optional?: boolean;
  /** offer "I don't know" (stored as `unknown`) */
  allowUnknown: boolean;
  multiline?: boolean;
  number?: { min: number; max: number; integer: boolean; unit?: LocalText };
  placeholder?: LocalText;
  /** income question: key of the approximate-range companion field */
  rangeField?: string;
}

const L = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });
const known = (a: ProfileAnswers, k: string) => answerValue(a, k);

const HINT: Record<"yesno" | "choice" | "text" | "number" | "dob" | "multi", LocalText> = {
  yesno: L("Please say yes or no.", "कृपया हाँ या नहीं कहें।", "कृपया होय किंवा नाही म्हणा."),
  choice: L("Please say one of the options.", "कृपया विकल्पों में से एक बोलें।", "कृपया पर्यायांपैकी एक सांगा."),
  multi: L("You can name more than one, or say none.", "आप एक से अधिक बता सकते हैं, या कहें कोई नहीं।", "तुम्ही एकापेक्षा जास्त सांगू शकता, किंवा काहीही नाही म्हणा."),
  text: L("Please say it clearly.", "कृपया साफ़ बोलें।", "कृपया स्पष्ट बोला."),
  number: L("Please say the number.", "कृपया संख्या बोलें।", "कृपया संख्या सांगा."),
  dob: L("Please say the day, month and year. If you only know your age, say your age.", "कृपया दिन, महीना और साल बोलें। अगर सिर्फ़ उम्र पता है तो उम्र बोलें।", "कृपया दिवस, महिना आणि वर्ष सांगा. फक्त वय माहीत असल्यास वय सांगा."),
};

type Def = Omit<Question, "spoken" | "allowUnknown"> & { spoken?: LocalText; allowUnknown?: boolean };
function q(d: Def): Question {
  const hintKey = d.kind === "yesno" ? "yesno" : d.kind === "choice" || d.kind === "select" ? "choice" : d.kind === "multi" ? "multi" : d.kind === "number" || d.kind === "income" ? "number" : d.kind === "dob" ? "dob" : "text";
  const hint = HINT[hintKey];
  const spoken = d.spoken ?? {
    en: `${d.prompt.en} ${hint.en}`,
    hi: `${d.prompt.hi ?? d.prompt.en} ${hint.hi}`,
    mr: `${d.prompt.mr ?? d.prompt.en} ${hint.mr}`,
  };
  return { allowUnknown: true, ...d, spoken };
}

const opt = (value: string, label: LocalText, synonyms: string[]): QOption => ({ value, label, synonyms });
const isFemale = (a: ProfileAnswers) => known(a, "gender") === "female";
const ageAtLeast = (a: ProfileAnswers, n: number) => { const age = ageOf(a); return age !== null && age >= n; };

/* ------------------------------ option sets ------------------------------ */
const GENDER = [
  opt("male", L("Male", "पुरुष", "पुरुष"), ["male", "man", "boy", "gentleman", "पुरुष", "आदमी", "मर्द", "लड़का", "मुलगा", "पुरूष"]),
  opt("female", L("Female", "महिला", "महिला"), ["female", "woman", "girl", "lady", "महिला", "स्त्री", "औरत", "लड़की", "मुलगी", "बाई", "बाईमाणूस"]),
  opt("other", L("Other", "अन्य", "इतर"), ["other", "third gender", "transgender", "non binary", "अन्य", "इतर", "ट्रांसजेंडर", "तृतीयपंथी", "तृतीय पंथी"]),
];
const RESIDENCE = [
  opt("rural", L("Village (rural)", "गाँव (ग्रामीण)", "गाव (ग्रामीण)"), ["rural", "village", "gaon", "gram", "gaav", "countryside", "गांव", "गाव", "ग्रामीण", "देहात", "खेडे", "खेड्यात"]),
  opt("urban", L("City / town (urban)", "शहर (शहरी)", "शहर (नागरी)"), ["urban", "city", "town", "shahar", "metro", "शहर", "शहरी", "नगर", "नागरी", "शहरात"]),
];
const MARITAL = [
  opt("single", L("Single", "अविवाहित", "अविवाहित"), ["single", "unmarried", "never married", "bachelor", "अविवाहित", "कुंवारा", "कुंवारी", "अविवाहीत"]),
  opt("married", L("Married", "विवाहित", "विवाहित"), ["married", "wedded", "विवाहित", "शादीशुदा", "विवाहीत", "लग्न झाले", "लग्नाचा"]),
  opt("widowed", L("Widowed", "विधवा / विधुर", "विधवा / विधुर"), ["widow", "widower", "widowed", "विधवा", "विधुर"]),
  opt("divorced", L("Divorced / separated", "तलाकशुदा / अलग", "घटस्फोटित / विभक्त"), ["divorced", "separated", "तलाकशुदा", "तलाक", "अलग", "घटस्फोटित", "घटस्फोट", "विभक्त"]),
];
const EMPLOYMENT = [
  opt("employed", L("Employed", "नौकरी में", "नोकरीत"), ["employed", "job", "salaried", "working", "service", "नौकरी", "नोकरी", "कर्मचारी", "कामाला"]),
  opt("self_employed", L("Self-employed (farmer / business)", "स्वरोज़गार (किसान / व्यवसाय)", "स्वयंरोजगार (शेतकरी / व्यवसाय)"), ["self employed", "business", "own business", "farmer", "farming", "shop", "kisan", "स्वरोजगार", "स्वयंरोजगार", "व्यवसाय", "व्यापार", "दुकान", "धंधा", "किसान", "शेतकरी", "खेती", "शेती", "स्वतःचा व्यवसाय"]),
  opt("unemployed", L("Not working", "बेरोज़गार", "बेरोजगार"), ["unemployed", "jobless", "no job", "without job", "not working", "बेरोजगार", "बेकार", "नौकरी नहीं", "काम नहीं", "नोकरी नाही", "काम नाही"]),
  opt("retired", L("Retired", "सेवानिवृत्त", "निवृत्त"), ["retired", "retirement", "pensioner", "सेवानिवृत्त", "रिटायर", "रिटायर्ड", "निवृत्त", "निवृत्ती"]),
];
const EDU_LEVEL = [
  opt("school_9_10", L("School (class 9–10)", "स्कूल (कक्षा 9–10)", "शाळा (इयत्ता ९–१०)"), ["9th", "10th", "ninth", "tenth", "class 9", "class 10", "class ix", "class x", "secondary", "matric", "दसवीं", "दसवी", "नौवीं", "नववी", "नववीं", "दहावी", "9वीं", "10वीं", "9 वीं", "10 वीं", "9 वी", "10 वी"]),
  opt("school_11_12", L("School (class 11–12)", "स्कूल (कक्षा 11–12)", "शाळा (इयत्ता ११–१२)"), ["11th", "12th", "eleventh", "twelfth", "class 11", "class 12", "higher secondary", "intermediate", "plus two", "senior secondary", "ग्यारहवीं", "बारहवीं", "बारावी", "अकरावी", "11वीं", "12वीं", "11 वीं", "12 वीं", "11 वी", "12 वी"]),
  opt("diploma", L("Diploma / ITI", "डिप्लोमा / आईटीआई", "डिप्लोमा / आयटीआय"), ["diploma", "polytechnic", "iti", "डिप्लोमा", "पॉलिटेक्निक", "आईटीआई", "आयटीआय"]),
  opt("graduate", L("Graduate (degree)", "स्नातक (डिग्री)", "पदवी (ग्रॅज्युएट)"), ["graduate", "graduation", "bachelor", "bachelors", "degree", "ba", "bsc", "bcom", "btech", "be", "ग्रेजुएट", "ग्रॅज्युएट", "स्नातक", "पदवी", "पदवीधर", "डिग्री"]),
  opt("postgraduate", L("Post-graduate", "स्नातकोत्तर", "पदव्युत्तर"), ["post graduate", "postgraduate", "masters", "master", "mba", "msc", "ma", "mtech", "पोस्ट ग्रेजुएट", "पोस्ट ग्रॅज्युएट", "स्नातकोत्तर", "पदव्युत्तर", "मास्टर", "एमए"]),
  opt("other", L("Other", "अन्य", "इतर"), ["other", "अन्य", "इतर"]),
];
const LAND_STATUS = [
  opt("owner", L("I own land", "मेरी अपनी ज़मीन है", "माझी स्वतःची जमीन आहे"), ["own", "owner", "owned", "my own land", "मालिक", "अपनी", "अपनी ज़मीन", "स्वतःची", "मालक", "स्वामित्व"]),
  opt("joint", L("Joint / family land", "संयुक्त / पारिवारिक ज़मीन", "संयुक्त / कौटुंबिक जमीन"), ["joint", "shared", "family land", "together", "संयुक्त", "साझा", "सामायिक", "पारिवारिक", "कौटुंबिक", "एकत्र"]),
  opt("tenant", L("I farm as a tenant", "मैं बटाई / किराये पर खेती करता हूँ", "मी भाडेपट्ट्याने शेती करतो"), ["tenant", "lease", "leased", "rented", "sharecropper", "batai", "बटाई", "किराए", "किराये", "पट्टे", "भाड्याने", "भाडेकरू", "कौल"]),
  opt("none", L("No land", "ज़मीन नहीं है", "जमीन नाही"), ["no land", "landless", "without land", "dont own", "do not own", "dont have", "do not have", "none", "भूमिहीन", "भूमीहीन", "जमीन नहीं", "जमीन नाही", "जमिन नाही"]),
];
const CATEGORY = [
  opt("sc", L("SC", "अनुसूचित जाति (SC)", "अनुसूचित जाती (SC)"), ["sc", "scheduled caste", "dalit", "अनुसूचित जाति", "अनुसूचित जात", "एससी", "दलित"]),
  opt("st", L("ST", "अनुसूचित जनजाति (ST)", "अनुसूचित जमाती (ST)"), ["st", "scheduled tribe", "tribal", "adivasi", "अनुसूचित जनजाति", "अनुसूचित जमाती", "एसटी", "आदिवासी"]),
  opt("obc", L("OBC", "अन्य पिछड़ा वर्ग (OBC)", "इतर मागासवर्ग (OBC)"), ["obc", "other backward", "backward class", "ओबीसी", "अन्य पिछड़ा", "इतर मागास"]),
  opt("general", L("General / Open", "सामान्य", "खुला प्रवर्ग"), ["general", "open", "unreserved", "none of these", "जनरल", "सामान्य", "खुला", "ओपन", "अनारक्षित"]),
];
const BENEFITS = [
  opt("pension", L("A pension", "कोई पेंशन", "निवृत्तिवेतन"), ["pension", "old age pension", "पेंशन", "निवृत्तिवेतन", "वृद्धावस्था"]),
  opt("scholarship", L("A scholarship", "छात्रवृत्ति", "शिष्यवृत्ती"), ["scholarship", "छात्रवृत्ति", "शिष्यवृत्ती", "स्कॉलरशिप"]),
  opt("pm_kisan", L("PM Kisan", "पीएम किसान", "पीएम किसान"), ["pm kisan", "kisan samman", "kisan", "किसान सम्मान", "किसान सन्मान", "पीएम किसान"]),
  opt("ration", L("Ration card", "राशन कार्ड", "रेशन कार्ड"), ["ration", "ration card", "राशन", "रेशन"]),
  opt("health_insurance", L("Health insurance", "स्वास्थ्य बीमा", "आरोग्य विमा"), ["health insurance", "ayushman", "insurance", "आयुष्मान", "बीमा", "विमा", "आरोग्य"]),
  opt("housing", L("Housing scheme", "आवास योजना", "घरकुल योजना"), ["housing", "house scheme", "awas", "आवास", "घरकुल"]),
  opt("lpg", L("LPG (Ujjwala)", "एलपीजी (उज्ज्वला)", "एलपीजी (उज्ज्वला)"), ["lpg", "gas", "ujjwala", "एलपीजी", "गैस", "उज्ज्वला", "उज्वला"]),
  opt("other", L("Another benefit", "कोई और लाभ", "इतर लाभ"), ["other", "another", "अन्य", "इतर"]),
  opt("none", L("None of these", "इनमें से कोई नहीं", "यापैकी काहीही नाही"), ["none", "nothing", "no benefits", "no benefit", "none of these", "कोई नहीं", "कुछ नहीं", "काहीही नाही", "काही नाही"]),
];
const STATE_OPTIONS: QOption[] = STATES.map((s) => opt(s.value, s.label, [s.value, s.label.hi ?? s.value, s.label.mr ?? s.value]));

/* ------------------------------ the graph (order = flow) ------------------------------ */
export const QUESTIONS: Question[] = [
  /* ---- Personal Details ---- */
  q({
    id: "fullName", section: "personal", field: "fullName", kind: "text", allowUnknown: false,
    prompt: L("What is your full name?", "आपका पूरा नाम क्या है?", "तुमचे पूर्ण नाव काय आहे?"),
    help: L("As written on your Aadhaar or ration card.", "जैसा आधार या राशन कार्ड पर लिखा है।", "आधार किंवा रेशन कार्डवर लिहिल्याप्रमाणे."),
    placeholder: L("e.g. Ramesh Patil", "जैसे रमेश पाटिल", "उदा. रमेश पाटील"),
  }),
  q({ id: "dob", section: "personal", field: "dob", altFields: ["age"], kind: "dob",
    prompt: L("When were you born?", "आपकी जन्म तिथि क्या है?", "तुमची जन्मतारीख काय आहे?"),
    help: L("Exact date of birth is best for checking age rules. If you only know your age, choose \"I only know my age\".", "आयु संबंधी नियम जाँचने के लिए सही जन्म तिथि सबसे अच्छी है। केवल उम्र पता हो तो \"मुझे केवल उम्र पता है\" चुनें।", "वयाचे निकष तपासण्यासाठी अचूक जन्मतारीख सर्वोत्तम. फक्त वय माहीत असल्यास \"मला फक्त वय माहीत आहे\" निवडा.") }),
  q({ id: "gender", section: "personal", field: "gender", kind: "choice", options: GENDER, allowUnknown: false,
    prompt: L("What is your gender?", "आपका लिंग क्या है?", "तुमचे लिंग काय आहे?") }),
  q({ id: "mobile", section: "personal", field: "mobile", kind: "phone", allowUnknown: false,
    prompt: L("What is your mobile number?", "आपका मोबाइल नंबर क्या है?", "तुमचा मोबाइल क्रमांक काय आहे?"),
    help: L("10 digits. We never ask for an OTP or password here.", "10 अंक। यहाँ हम कभी OTP या पासवर्ड नहीं माँगते।", "१० अंक. येथे आम्ही कधीही OTP किंवा पासवर्ड मागत नाही."),
    placeholder: L("10-digit mobile number", "10 अंकों का मोबाइल नंबर", "१० अंकी मोबाइल क्रमांक") }),
  q({ id: "state", section: "personal", field: "state", kind: "select", options: STATE_OPTIONS,
    prompt: L("Which state do you live in?", "आप किस राज्य में रहते हैं?", "तुम्ही कोणत्या राज्यात राहता?"),
    help: L("Some schemes are only for residents of a state.", "कुछ योजनाएँ केवल राज्य के निवासियों के लिए होती हैं।", "काही योजना फक्त राज्यातील रहिवाशांसाठी असतात.") }),
  q({ id: "district", section: "personal", field: "district", kind: "text",
    prompt: L("Which district do you live in?", "आप किस ज़िले में रहते हैं?", "तुम्ही कोणत्या जिल्ह्यात राहता?"),
    placeholder: L("District name", "ज़िले का नाम", "जिल्ह्याचे नाव") }),
  q({ id: "residence", section: "personal", field: "residence", kind: "choice", options: RESIDENCE,
    prompt: L("Do you live in a village or a city?", "आप गाँव में रहते हैं या शहर में?", "तुम्ही गावात राहता की शहरात?") }),
  q({ id: "address", section: "personal", field: "address", kind: "text", multiline: true, optional: true,
    prompt: L("Your address (optional)", "आपका पता (वैकल्पिक)", "तुमचा पत्ता (ऐच्छिक)"),
    help: L("Only needed later to fill application forms. You can skip this.", "यह बाद में आवेदन फ़ॉर्म भरने के लिए चाहिए। आप इसे छोड़ सकते हैं।", "हे नंतर अर्ज भरण्यासाठी लागेल. तुम्ही हे वगळू शकता."),
    spoken: L("What is your address? This is optional. You can say skip.", "आपका पता क्या है? यह वैकल्पिक है। आप छोड़ें भी कह सकते हैं।", "तुमचा पत्ता काय आहे? हे ऐच्छिक आहे. तुम्ही वगळा असेही म्हणू शकता."),
    placeholder: L("House / street / village", "मकान / गली / गाँव", "घर / रस्ता / गाव") }),

  /* ---- Family Details ---- */
  q({ id: "maritalStatus", section: "family", field: "maritalStatus", kind: "choice", options: MARITAL,
    prompt: L("What is your marital status?", "आपकी वैवाहिक स्थिति क्या है?", "तुमची वैवाहिक स्थिती काय आहे?"),
    help: L("Some schemes support widows. Choose what applies.", "कुछ योजनाएँ विधवाओं के लिए हैं। जो लागू हो वह चुनें।", "काही योजना विधवांसाठी आहेत. जे लागू असेल ते निवडा.") }),
  q({ id: "householdSize", section: "family", field: "householdSize", kind: "number",
    number: { min: 1, max: 40, integer: true, unit: L("people", "सदस्य", "सदस्य") },
    prompt: L("How many people live in your household, including you?", "आपके परिवार में आपको मिलाकर कितने लोग रहते हैं?", "तुमच्यासह तुमच्या कुटुंबात किती जण राहतात?") }),
  q({ id: "isOrphan", section: "family", field: "isOrphan", kind: "yesno", sensitive: true,
    prompt: L("Are you an orphan, or without parental care?", "क्या आप अनाथ हैं, या माता-पिता की देखभाल के बिना हैं?", "तुम्ही अनाथ आहात का, किंवा पालकांच्या संरक्षणाशिवाय आहात का?"),
    purpose: L("Some schemes support orphans and children without parental care. We use this only to check those schemes. It is optional and you can change it anytime.", "कुछ योजनाएँ अनाथ और माता-पिता की देखभाल के बिना बच्चों की मदद करती हैं। हम इसे केवल उन योजनाओं की जाँच के लिए इस्तेमाल करते हैं। यह वैकल्पिक है और आप इसे कभी भी बदल सकते हैं।", "काही योजना अनाथ आणि पालकांच्या संरक्षणाशिवायच्या मुलांना मदत करतात. आम्ही हे फक्त त्या योजना तपासण्यासाठी वापरतो. हे ऐच्छिक आहे आणि तुम्ही ते केव्हाही बदलू शकता.") }),

  /* ---- Income & Occupation ---- */
  q({ id: "employment", section: "income", field: "employment", kind: "choice", options: EMPLOYMENT,
    prompt: L("Are you currently employed?", "क्या आप अभी कोई काम करते हैं?", "तुम्ही सध्या काम करता का?") }),
  q({ id: "occupation", section: "income", field: "occupation", kind: "text", optional: true,
    showIf: (a) => ["employed", "self_employed"].includes(String(known(a, "employment"))),
    prompt: L("What work do you do?", "आप क्या काम करते हैं?", "तुम्ही कोणते काम करता?"),
    placeholder: L("e.g. farmer, driver, shopkeeper", "जैसे किसान, ड्राइवर, दुकानदार", "उदा. शेतकरी, चालक, दुकानदार") }),
  q({ id: "isFarmer", section: "income", field: "isFarmer", kind: "yesno",
    prompt: L("Do you or your family do farming?", "क्या आप या आपका परिवार खेती करता है?", "तुम्ही किंवा तुमचे कुटुंब शेती करता का?") }),
  q({ id: "landStatus", section: "income", field: "landStatus", kind: "choice", options: LAND_STATUS,
    showIf: (a) => known(a, "isFarmer") === true,
    prompt: L("What is your land status?", "आपकी ज़मीन की स्थिति क्या है?", "तुमच्या जमिनीची स्थिती काय आहे?"),
    help: L("Land-based schemes usually need land in your own or joint name.", "ज़मीन-आधारित योजनाओं में आमतौर पर अपने या संयुक्त नाम पर ज़मीन चाहिए।", "जमिनीवर आधारित योजनांसाठी सहसा स्वतःच्या किंवा संयुक्त नावावर जमीन लागते.") }),
  q({ id: "landholdingHa", section: "income", field: "landholdingHa", kind: "number",
    number: { min: 0, max: 1000, integer: false, unit: L("hectares", "हेक्टेयर", "हेक्टर") },
    showIf: (a) => known(a, "isFarmer") === true && known(a, "landStatus") !== "none",
    prompt: L("How much land do you farm, in hectares?", "आप कितनी ज़मीन पर खेती करते हैं (हेक्टेयर में)?", "तुम्ही किती जमिनीवर शेती करता (हेक्टरमध्ये)?"),
    help: L("1 hectare is about 2.5 acres.", "1 हेक्टेयर लगभग 2.5 एकड़ होता है।", "१ हेक्टर म्हणजे सुमारे २.५ एकर.") }),
  q({ id: "individualIncome", section: "income", field: "individualIncome", altFields: ["individualIncomeRange"], rangeField: "individualIncomeRange", kind: "income", optional: true,
    prompt: L("What is your own (individual) yearly income?", "आपकी अपनी (व्यक्तिगत) सालाना आमदनी कितनी है?", "तुमचे स्वतःचे (वैयक्तिक) वार्षिक उत्पन्न किती आहे?"),
    help: L("Only your own earnings, not the whole family. Skip if you have none.", "केवल आपकी अपनी कमाई, पूरे परिवार की नहीं। कोई नहीं हो तो छोड़ें।", "फक्त तुमची स्वतःची कमाई, संपूर्ण कुटुंबाची नाही. नसल्यास वगळा.") }),
  q({ id: "householdIncome", section: "income", field: "householdIncome", altFields: ["householdIncomeRange"], rangeField: "householdIncomeRange", kind: "income",
    prompt: L("What is your household's total yearly income?", "आपके परिवार की कुल सालाना आमदनी कितनी है?", "तुमच्या कुटुंबाचे एकूण वार्षिक उत्पन्न किती आहे?"),
    help: L("All earnings of everyone in the household together. This is different from your own income.", "घर के सभी लोगों की कुल कमाई। यह आपकी अपनी आमदनी से अलग है।", "घरातील सर्वांची एकत्रित कमाई. हे तुमच्या स्वतःच्या उत्पन्नापेक्षा वेगळे आहे.") }),
  q({ id: "isBpl", section: "income", field: "isBpl", kind: "yesno",
    prompt: L("Is your household a BPL / priority household (for example, has a BPL or priority ration card)?", "क्या आपका परिवार बीपीएल / प्राथमिकता परिवार है (जैसे बीपीएल या प्राथमिकता राशन कार्ड)?", "तुमचे कुटुंब बीपीएल / प्राधान्य कुटुंब आहे का (उदा. बीपीएल किंवा प्राधान्य रेशन कार्ड)?"),
    help: L("If you are not sure, choose \"I don't know\". We will not assume.", "पक्का न हो तो \"पता नहीं\" चुनें। हम अनुमान नहीं लगाएँगे।", "खात्री नसेल तर \"माहीत नाही\" निवडा. आम्ही अंदाज करणार नाही.") }),
  q({ id: "paysIncomeTax", section: "income", field: "paysIncomeTax", kind: "yesno",
    prompt: L("Do you or anyone in your household pay income tax?", "क्या आप या आपके परिवार में कोई आयकर देता है?", "तुम्ही किंवा तुमच्या कुटुंबातील कोणी आयकर भरता का?") }),

  /* ---- Life Situation ---- */
  q({ id: "isStudent", section: "life", field: "isStudent", kind: "yesno",
    prompt: L("Are you currently a student?", "क्या आप अभी विद्यार्थी हैं?", "तुम्ही सध्या विद्यार्थी आहात का?") }),
  q({ id: "educationLevel", section: "life", field: "educationLevel", kind: "choice", options: EDU_LEVEL,
    showIf: (a) => known(a, "isStudent") === true,
    prompt: L("What are you studying at the moment?", "आप अभी किस स्तर की पढ़ाई कर रहे हैं?", "तुम्ही सध्या कोणत्या स्तराचे शिक्षण घेत आहात?") }),
  q({ id: "institution", section: "life", field: "institution", kind: "text", optional: true,
    showIf: (a) => known(a, "isStudent") === true,
    prompt: L("Which school, college or course?", "कौन-सा स्कूल, कॉलेज या कोर्स?", "कोणती शाळा, महाविद्यालय किंवा अभ्यासक्रम?"),
    placeholder: L("School / college / course name", "स्कूल / कॉलेज / कोर्स का नाम", "शाळा / महाविद्यालय / अभ्यासक्रमाचे नाव") }),
  q({ id: "hasDisability", section: "life", field: "hasDisability", kind: "yesno", sensitive: true,
    prompt: L("Do you have a disability?", "क्या आपको कोई दिव्यांगता है?", "तुम्हाला काही दिव्यांगत्व आहे का?"),
    purpose: L("Disability pensions and benefits need this. We use it only to check those schemes. It is optional, never guessed, and you can change or delete it anytime.", "दिव्यांग पेंशन और लाभों के लिए यह चाहिए। हम इसे केवल उन योजनाओं की जाँच के लिए इस्तेमाल करते हैं। यह वैकल्पिक है, अनुमान से नहीं भरा जाता, और आप इसे कभी भी बदल या हटा सकते हैं।", "दिव्यांग निवृत्तिवेतन आणि लाभांसाठी हे लागते. आम्ही हे फक्त त्या योजना तपासण्यासाठी वापरतो. हे ऐच्छिक आहे, अंदाजाने भरले जात नाही, आणि तुम्ही ते केव्हाही बदलू किंवा हटवू शकता.") }),
  q({ id: "disabilityPercent", section: "life", field: "disabilityPercent", kind: "number", sensitive: true,
    number: { min: 1, max: 100, integer: true, unit: L("%", "%", "%") },
    showIf: (a) => known(a, "hasDisability") === true,
    prompt: L("What is the disability percentage on your certificate?", "आपके प्रमाणपत्र में दिव्यांगता का प्रतिशत कितना है?", "तुमच्या प्रमाणपत्रावर दिव्यांगत्वाची टक्केवारी किती आहे?"),
    purpose: L("Some pensions apply only above a certain percentage. If you do not know it, choose \"I don't know\" or \"Prefer not to say\".", "कुछ पेंशन केवल एक निश्चित प्रतिशत से ऊपर लागू होती हैं। पता न हो तो \"पता नहीं\" या \"बताना नहीं चाहते\" चुनें।", "काही निवृत्तिवेतने ठरावीक टक्केवारीच्या वरच लागू होतात. माहीत नसल्यास \"माहीत नाही\" किंवा \"सांगू इच्छित नाही\" निवडा.") }),
  q({ id: "category", section: "life", field: "category", kind: "choice", options: CATEGORY, sensitive: true,
    prompt: L("Which social category do you belong to?", "आप किस सामाजिक श्रेणी से हैं?", "तुम्ही कोणत्या सामाजिक प्रवर्गात येता?"),
    purpose: L("Some schemes (for example scholarships) are open only to certain categories. We use this only to check those schemes. It is optional, never guessed, and you can change or delete it anytime.", "कुछ योजनाएँ (जैसे छात्रवृत्ति) केवल कुछ श्रेणियों के लिए हैं। हम इसे केवल उन योजनाओं की जाँच के लिए इस्तेमाल करते हैं। यह वैकल्पिक है, अनुमान से नहीं भरा जाता, और आप इसे कभी भी बदल या हटा सकते हैं।", "काही योजना (उदा. शिष्यवृत्ती) फक्त विशिष्ट प्रवर्गांसाठी असतात. आम्ही हे फक्त त्या योजना तपासण्यासाठी वापरतो. हे ऐच्छिक आहे, अंदाजाने भरले जात नाही, आणि तुम्ही ते केव्हाही बदलू किंवा हटवू शकता.") }),
  q({ id: "existingBenefits", section: "life", field: "existingBenefits", kind: "multi", options: BENEFITS,
    prompt: L("Which benefits do you or your family already receive?", "आपको या आपके परिवार को पहले से कौन-से लाभ मिलते हैं?", "तुम्हाला किंवा तुमच्या कुटुंबाला आधीच कोणते लाभ मिळतात?"),
    help: L("Choose all that apply. Some schemes cannot be combined.", "जो लागू हों वे सभी चुनें। कुछ योजनाएँ साथ में नहीं मिल सकतीं।", "जे लागू असतील ते सर्व निवडा. काही योजना एकत्र मिळू शकत नाहीत.") }),
  q({ id: "isPensioner", section: "life", field: "isPensioner", kind: "yesno",
    showIf: (a) => ageAtLeast(a, 58),
    prompt: L("Do you already receive a pension (for example from a job or another scheme)?", "क्या आपको पहले से कोई पेंशन मिलती है (जैसे नौकरी या किसी अन्य योजना से)?", "तुम्हाला आधीच निवृत्तिवेतन मिळते का (उदा. नोकरीतून किंवा इतर योजनेतून)?") }),
  q({ id: "pregnantOrLactating", section: "life", field: "pregnantOrLactating", kind: "yesno",
    showIf: isFemale,
    prompt: L("Are you pregnant or breastfeeding at the moment?", "क्या आप अभी गर्भवती हैं या स्तनपान करा रही हैं?", "तुम्ही सध्या गर्भवती आहात किंवा स्तनपान करता का?") }),
  q({ id: "ownsPuccaHouse", section: "life", field: "ownsPuccaHouse", kind: "yesno",
    showIf: (a) => known(a, "residence") === "rural",
    prompt: L("Does your family own a pucca (concrete) house?", "क्या आपके परिवार के पास पक्का मकान है?", "तुमच्या कुटुंबाचे पक्के घर आहे का?") }),
  q({ id: "hasLpg", section: "life", field: "hasLpg", kind: "yesno",
    prompt: L("Does your household have an LPG gas connection?", "क्या आपके घर में एलपीजी गैस कनेक्शन है?", "तुमच्या घरी एलपीजी गॅस जोडणी आहे का?") }),
  q({ id: "hasBankAccount", section: "life", field: "hasBankAccount", kind: "yesno",
    prompt: L("Do you have a savings bank account?", "क्या आपका बैंक में बचत खाता है?", "तुमचे बँकेत बचत खाते आहे का?"),
    help: L("We do not ask for the account number here.", "यहाँ हम खाता संख्या नहीं पूछते।", "येथे आम्ही खाते क्रमांक विचारत नाही.") }),
];

export const QUESTION_BY_ID: Record<string, Question> = Object.fromEntries(QUESTIONS.map((x) => [x.id, x]));
export const questionForField = (field: string): Question | undefined => QUESTIONS.find((x) => x.field === field || x.altFields?.includes(field));
export const REVIEW_ID = "review";

/* ------------------------------ branching ------------------------------ */
export const isVisible = (x: Question, a: ProfileAnswers): boolean => (x.showIf ? x.showIf(a) : true);
export const visibleQuestions = (a: ProfileAnswers): Question[] => QUESTIONS.filter((x) => isVisible(x, a));
export const firstQuestionId = (a: ProfileAnswers): string => visibleQuestions(a)[0]?.id ?? REVIEW_ID;

/** Next visible question after `id` (by graph order), or "review". An id that is no longer visible still moves forward correctly. */
export function nextQuestionId(a: ProfileAnswers, id: string): string {
  const idx = QUESTIONS.findIndex((x) => x.id === id);
  for (let i = idx + 1; i < QUESTIONS.length; i++) if (isVisible(QUESTIONS[i], a)) return QUESTIONS[i].id;
  return REVIEW_ID;
}
/** Previous visible question before `id`; from "review" this is the last visible question. null at the start. */
export function prevQuestionId(a: ProfileAnswers, id: string): string | null {
  const idx = id === REVIEW_ID ? QUESTIONS.length : QUESTIONS.findIndex((x) => x.id === id);
  for (let i = idx - 1; i >= 0; i--) if (isVisible(QUESTIONS[i], a)) return QUESTIONS[i].id;
  return null;
}

export type QStatus = "known" | "unknown" | "skipped" | "unanswered";
export function statusOf(x: Question, a: ProfileAnswers): QStatus {
  const keys = [x.field, ...(x.altFields ?? [])];
  if (keys.some((k) => a[k]?.status === "known")) return "known";
  const s = a[x.field]?.status;
  return s === "unknown" || s === "skipped" ? s : "unanswered";
}

/** Per-section progress for the stepper: answered-or-handled / visible. Documents and Review have no questions. */
export function sectionProgress(a: ProfileAnswers): Record<SectionId, { total: number; handled: number }> {
  const out = Object.fromEntries(SECTIONS.map((s) => [s.id, { total: 0, handled: 0 }])) as Record<SectionId, { total: number; handled: number }>;
  for (const x of visibleQuestions(a)) {
    out[x.section].total++;
    if (statusOf(x, a) !== "unanswered") out[x.section].handled++;
  }
  return out;
}

/* ------------------------------ raw <-> answer ------------------------------ */
export type AnswerErr = "required" | "invalid" | "name" | "phone" | "date" | "age" | "range" | "integer" | "choice" | "income" | "none_mix";
export type BuiltAnswer =
  | { status: "known"; values: Record<string, AnswerValue>; clear: string[] }
  | { status: "unknown" | "skipped" };
export type BuildResult = { ok: true; answer: Extract<BuiltAnswer, { status: "known" }> } | { ok: false; error: AnswerErr };

export const isEmptyRaw = (raw: Raw | null | undefined): boolean => raw === null || raw === undefined || (Array.isArray(raw) ? raw.length === 0 : raw.trim() === "");

/** True for a real, non-future ISO date (yyyy-mm-dd) within 120 years. */
export function isoDateOk(s: string, now = new Date()): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  return !!m && isoDate(+m[1], +m[2], +m[3], now) !== null;
}

/** Validate + convert an editing value into profile values. `now` is injectable for tests. */
export function rawToAnswer(x: Question, raw: Raw | null | undefined, now = new Date()): BuildResult {
  if (isEmptyRaw(raw)) return { ok: false, error: "required" };
  const ok = (values: Record<string, AnswerValue>, clear: string[] = []): BuildResult => ({ ok: true, answer: { status: "known", values, clear } });
  const s = Array.isArray(raw) ? "" : (raw as string).trim();
  switch (x.kind) {
    case "text": {
      if (x.field === "fullName") { const n = parseName(s); return n ? ok({ [x.field]: n }) : { ok: false, error: "name" }; }
      const t = parseFreeText(s, x.field === "address" ? 3 : 2, x.multiline ? 300 : 120);
      return t ? ok({ [x.field]: t }) : { ok: false, error: "invalid" };
    }
    case "phone": { const p = parsePhone(s); return p ? ok({ [x.field]: p }) : { ok: false, error: "phone" }; }
    case "dob": {
      if (s.startsWith("age:")) {
        const n = parseAge(s.slice(4));
        return n === null ? { ok: false, error: "age" } : ok({ age: n }, ["dob"]);
      }
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      const d = m ? isoDate(+m[1], +m[2], +m[3], now) : null;
      return d ? ok({ dob: d }, ["age"]) : { ok: false, error: "date" };
    }
    case "yesno":
      return s === "yes" || s === "no" ? ok({ [x.field]: s === "yes" }) : { ok: false, error: "invalid" };
    case "choice":
    case "select":
      return x.options?.some((o) => o.value === s) ? ok({ [x.field]: s }) : { ok: false, error: "choice" };
    case "multi": {
      const list = Array.isArray(raw) ? raw : [s];
      const valid = list.filter((v) => x.options?.some((o) => o.value === v));
      if (valid.length === 0) return { ok: false, error: "choice" };
      if (valid.includes("none") && valid.length > 1) return { ok: false, error: "none_mix" };
      return ok({ [x.field]: valid });
    }
    case "number": {
      const n = Number(s.replace(/,/g, ""));
      const r = x.number;
      if (!Number.isFinite(n) || !r) return { ok: false, error: "invalid" };
      if (r.integer && !Number.isInteger(n)) return { ok: false, error: "integer" };
      if (n < r.min || n > r.max) return { ok: false, error: "range" };
      return ok({ [x.field]: n });
    }
    case "income": {
      const range = x.rangeField ?? `${x.field}Range`;
      if (s.startsWith("range:")) {
        const id = s.slice(6);
        return INCOME_RANGES[id] ? ok({ [range]: id }, [x.field]) : { ok: false, error: "income" };
      }
      const n = Number(s.replace(/,/g, ""));
      if (!Number.isFinite(n) || n < 0 || n > 1_000_000_000) return { ok: false, error: "income" };
      return ok({ [x.field]: Math.round(n) }, [range]);
    }
  }
}

/** Current stored answer as an editing value. Unknown/skipped answers yield null (they are not a value). */
export function answerToRaw(x: Question, a: ProfileAnswers): Raw | null {
  const v = (k: string) => answerValue(a, k);
  switch (x.kind) {
    case "dob": {
      const dob = v("dob");
      if (typeof dob === "string") return dob;
      const age = v("age");
      return typeof age === "number" ? `age:${age}` : null;
    }
    case "income": {
      const n = v(x.field);
      if (typeof n === "number") return String(n);
      const r = v(x.rangeField ?? `${x.field}Range`);
      return typeof r === "string" ? `range:${r}` : null;
    }
    case "yesno": { const b = v(x.field); return typeof b === "boolean" ? (b ? "yes" : "no") : null; }
    case "multi": { const l = v(x.field); return Array.isArray(l) ? l : null; }
    case "number": { const n = v(x.field); return typeof n === "number" ? String(n) : null; }
    default: { const t = v(x.field); return typeof t === "string" ? t : null; }
  }
}

/** Human text of a raw value for "I understood X": localised, never uses the word "eligible". */
export function describeRaw(x: Question, raw: Raw, locale: Locale): string {
  const s = Array.isArray(raw) ? raw.join(",") : raw;
  const yes = lt(L("Yes", "हाँ", "होय"), locale), no = lt(L("No", "नहीं", "नाही"), locale);
  switch (x.kind) {
    case "yesno": return s === "yes" ? yes : no;
    case "dob":
      return s.startsWith("age:") ? lt(L(`Age ${s.slice(4)} years`, `उम्र ${s.slice(4)} साल`, `वय ${s.slice(4)} वर्षे`), locale) : formatDate(s, locale);
    case "income":
      if (s.startsWith("range:")) return lt(INCOME_RANGES[s.slice(6)]?.label, locale) || s;
      return formatINR(Number(s), locale);
    case "number": return `${formatNumber(Number(s), locale)}${x.number?.unit ? ` ${lt(x.number.unit, locale)}` : ""}`;
    case "phone": return `+91 ${s.slice(0, 5)} ${s.slice(5)}`;
    case "choice": case "select": return lt(x.options?.find((o) => o.value === s)?.label, locale) || s;
    case "multi": return (Array.isArray(raw) ? raw : [s]).map((v) => lt(x.options?.find((o) => o.value === v)?.label, locale) || v).join(", ");
    default: return s;
  }
}

/** Display a stored answer (profile summary). Returns null when nothing is known. */
export function describeStored(x: Question, a: ProfileAnswers, locale: Locale): string | null {
  const raw = answerToRaw(x, a);
  return raw === null ? null : describeRaw(x, raw, locale);
}

/* ------------------------------ voice answer parser ------------------------------ */
export type ParseFail = "empty" | "unrecognised" | "ambiguous" | "out_of_range";
export type ParseOutcome =
  | { ok: true; type: "value"; raw: Raw }
  | { ok: true; type: "unknown" | "skipped" }
  | { ok: false; reason: ParseFail };

const BOUND_RANGE_CUES = {
  below: /\b(below|under|less than|upto|up to|within)\b|से कम|पेक्षा कमी|पर्यंत/u,
  above: /\b(above|over|more than|exceeding)\b|से ज्यादा|से अधिक|पेक्षा जास्त|पेक्षा अधिक/u,
};

/**
 * Per-question voice/typed-transcript parser (en / hi / mr, code-mixing tolerated).
 * Understands "I don't know" / "prefer not to say" / "skip" for any question. Never guesses: returns a failure
 * reason so the UI can ask the user to edit the transcript or use the buttons.
 */
export function parseVoiceAnswer(x: Question, text: string, now = new Date()): ParseOutcome {
  const t = text.trim();
  if (!t) return { ok: false, reason: "empty" };
  const words = norm(t).split(" ").filter(Boolean).length;
  const freeText = x.kind === "text";
  const intent = !freeText || words <= 4 ? parseIntent(t) : null;
  if (intent === "unknown") return x.allowUnknown ? { ok: true, type: "unknown" } : { ok: false, reason: "unrecognised" };
  if (intent === "prefer_not" || intent === "skip") return { ok: true, type: "skipped" };
  const val = (raw: Raw): ParseOutcome => ({ ok: true, type: "value", raw });
  const fail = (reason: ParseFail): ParseOutcome => ({ ok: false, reason });
  switch (x.kind) {
    case "text": {
      const v = x.field === "fullName" ? parseName(t) : parseFreeText(t, x.field === "address" ? 3 : 2, x.multiline ? 300 : 120);
      return v ? val(v) : fail("unrecognised");
    }
    case "phone": { const p = parsePhone(t); return p ? val(p) : fail("unrecognised"); }
    case "dob": {
      const d = parseDate(t, now);
      if (d) return val(d);
      const age = parseAge(t);
      return age !== null ? val(`age:${age}`) : fail("unrecognised");
    }
    case "yesno": { const y = parseYesNo(t); return y ? val(y) : fail("unrecognised"); }
    case "choice": case "select": {
      const m = matchOptions(t, x.options ?? []);
      return m.length === 1 ? val(m[0]) : m.length === 0 ? fail("unrecognised") : fail("ambiguous");
    }
    case "multi": {
      const m = matchOptions(t, x.options ?? []);
      if (m.length === 0) return fail("unrecognised");
      if (m.includes("none") && m.length > 1) return fail("ambiguous");
      return val(m);
    }
    case "number": {
      const n = parseNumber(t);
      if (n === null) return fail("unrecognised");
      const r = x.number!;
      if (n < r.min || n > r.max || (r.integer && !Number.isInteger(n))) return fail("out_of_range");
      return val(String(n));
    }
    case "income": {
      const n = parseNumber(t);
      if (n === null) return fail("unrecognised");
      const nt = norm(t);
      const dir = BOUND_RANGE_CUES.below.test(nt) ? "below" : BOUND_RANGE_CUES.above.test(nt) ? "above" : null;
      if (dir) {
        // "below 1.2 lakh" is a range answer, not an exact amount: only map it when it matches a known bound.
        const hit = Object.entries(INCOME_RANGES).find(([, r]) => (dir === "below" ? r.max === n : r.min === n));
        return hit ? val(`range:${hit[0]}`) : fail("ambiguous");
      }
      return n > 1_000_000_000 ? fail("out_of_range") : val(String(n));
    }
  }
}

/* ------------------------------ income range vs scheme limits ------------------------------ */
/** Thresholds a range may straddle (exclusive of its edges); used to ask for an exact figure. */
export function straddles(rangeId: string, thresholds: number[]): number[] {
  const r = INCOME_RANGES[rangeId];
  if (!r) return [];
  return thresholds.filter((th) => th > r.min && th < r.max);
}
