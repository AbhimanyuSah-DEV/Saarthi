import type {
  Benefit, Condition, DocRequirement, DocType, Group, LocalText, Op, Scheme, SchemeCategory, AnswerValue,
} from "@/lib/types";
import { EXTENDED_SCHEMES } from "./schemes.extended";

/**
 * SEED CATALOGUE: 15 central + Maharashtra schemes (PDF §09 target: 15-20).
 *
 * IMPORTANT / HONESTY NOTE: every record here is `verified: false`, `publication: "unverified"`.
 * Criteria and amounts were DRAFTED from public summaries on 2026-12-15 and have NOT been checked against the
 * primary official guideline. The UI shows a "Demo data - verify against official guideline" flag on each one.
 * `sourceDate` is null where the publication date of the source is unknown. Never present these as current rules.
 * Source URLs are official portals (entry points), not scheme-specific guideline PDFs: replace during source review.
 */

const CHECKED = "2026-12-15";
const NOTE = "Drafted from public summaries on 15 Dec 2026. Not yet checked against the primary official guideline. Verify before relying on it.";

/* ---------------- rule builders (trilingual rule text) ---------------- */
const cond = (id: string, field: string, op: Op, value: AnswerValue | number[] | undefined, ruleText: LocalText, mandatory = true): Condition =>
  ({ kind: "condition", id, field, op, value, mandatory, ruleText });
const AND = (...items: (Condition | Group)[]): Group => ({ kind: "group", type: "AND", items });

const ageMin = (n: number) => cond(`age-min-${n}`, "age", "gte", n, { en: `Age ${n} years or above`, hi: `आयु ${n} वर्ष या अधिक`, mr: `वय ${n} वर्षे किंवा अधिक` });
const ageMax = (n: number) => cond(`age-max-${n}`, "age", "lte", n, { en: `Age ${n} years or below`, hi: `आयु ${n} वर्ष या कम`, mr: `वय ${n} वर्षे किंवा कमी` });
const ageBetween = (lo: number, hi: number) => cond(`age-${lo}-${hi}`, "age", "between", [lo, hi], { en: `Age between ${lo} and ${hi} years`, hi: `आयु ${lo} से ${hi} वर्ष के बीच`, mr: `वय ${lo} ते ${hi} वर्षे दरम्यान` });
const incomeMax = (n: number, field = "householdIncome") => cond(`income-${field}-${n}`, field, "lte", n, {
  en: `${field === "householdIncome" ? "Household" : "Individual"} annual income up to ₹${n.toLocaleString("en-IN")}`,
  hi: `${field === "householdIncome" ? "परिवार की" : "व्यक्तिगत"} वार्षिक आय ₹${n.toLocaleString("en-IN")} तक`,
  mr: `${field === "householdIncome" ? "कुटुंबाचे" : "वैयक्तिक"} वार्षिक उत्पन्न ₹${n.toLocaleString("en-IN")} पर्यंत`,
});
const bpl = () => cond("bpl", "isBpl", "eq", true, { en: "Belongs to a BPL / priority household", hi: "बीपीएल / प्राथमिकता परिवार से हैं", mr: "बीपीएल / प्राधान्य कुटुंबातील आहे" });
const inState = (s: string) => cond(`state-${s}`, "state", "eq", s, { en: `Resident of ${s}`, hi: `${s === "Maharashtra" ? "महाराष्ट्र" : s} के निवासी`, mr: `${s === "Maharashtra" ? "महाराष्ट्राचे" : s} रहिवासी` });
const rural = () => cond("rural", "residence", "eq", "rural", { en: "Lives in a rural area", hi: "ग्रामीण क्षेत्र में रहते हैं", mr: "ग्रामीण भागात राहतो/राहते" });
const female = () => cond("female", "gender", "eq", "female", { en: "Woman applicant", hi: "महिला आवेदक", mr: "महिला अर्जदार" });

/* ---------------- document requirement builder ---------------- */
let seq = 0;
const doc = (docType: DocType, necessity: DocRequirement["necessity"], reasonEn: string, alternatives: DocType[] = [], conditionEn?: string): DocRequirement => ({
  id: `req-${++seq}`, docType, necessity, alternatives,
  reason: { en: reasonEn }, ...(conditionEn ? { conditionText: { en: conditionEn } } : {}),
});
const ID = () => doc("aadhaar", "required", "Identity proof", ["address_proof"]);
const BANK = () => doc("bank_passbook", "required", "Account for benefit transfer");
const PHOTO = () => doc("photo", "optional", "Passport-size photograph for the form");

/* ---------------- scheme builder ---------------- */
interface Spec {
  id: string; title: LocalText; department: LocalText; jurisdiction: Scheme["jurisdiction"]; category: SchemeCategory;
  summary: LocalText; benefit: Benefit; rules: Group; documents: DocRequirement[]; steps: string[];
  url: string; sourceUrl?: string; template: string; image: string; tags: string[]; note?: string;
  deadline?: Scheme["deadline"]; processingDays?: number | null; capability?: Scheme["capability"];
}
const mk = (s: Spec): Scheme => ({
  id: s.id, title: s.title, department: s.department, jurisdiction: s.jurisdiction, category: s.category,
  summary: s.summary, benefit: s.benefit, rules: s.rules, documents: s.documents,
  howToApply: s.steps.map((en) => ({ en })), deadline: s.deadline ?? "rolling", processingDays: s.processingDays ?? null,
  officialApplyUrl: s.url, sourceUrl: s.sourceUrl ?? s.url, sourceDate: null, checkedAt: CHECKED, version: 1,
  reviewer: "Saarthi team (draft, unreviewed)", publication: "unverified", verified: false,
  verificationNote: s.note ? `${NOTE} ${s.note}` : NOTE, capability: s.capability ?? "sandbox",
  templateId: s.template, image: s.image, tags: s.tags,
});

const NSAP = "https://nsap.nic.in/";
const MYSCHEME = "https://www.myscheme.gov.in/";
const common = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });

export const SCHEMES: Scheme[] = [
  mk({
    id: "pm-kisan", jurisdiction: "central", category: "farming", template: "farmer", image: "/images/av-farmer.jpg",
    title: common("PM Kisan Samman Nidhi", "पीएम किसान सम्मान निधि", "पीएम किसान सन्मान निधी"),
    department: common("Ministry of Agriculture & Farmers Welfare", "कृषि एवं किसान कल्याण मंत्रालय", "कृषी व शेतकरी कल्याण मंत्रालय"),
    summary: common("Income support to landholding farmer families, paid in instalments.", "भूमिधारक किसान परिवारों को किस्तों में आय सहायता।", "भूधारक शेतकरी कुटुंबांना हप्त्यांमध्ये उत्पन्न सहाय्य."),
    benefit: { type: "cash", amount: 6000, frequency: "yearly", description: common("Up to ₹6,000 per year in three instalments", "प्रति वर्ष ₹6,000 तक, तीन किस्तों में", "दरवर्षी ₹६,००० पर्यंत, तीन हप्त्यांत"), comparable: true, certain: false },
    rules: AND(
      cond("farmer", "isFarmer", "eq", true, common("Farmer family with cultivable land", "कृषि योग्य भूमि वाला किसान परिवार", "लागवडीयोग्य जमीन असलेले शेतकरी कुटुंब")),
      cond("land", "landStatus", "in", ["owner", "joint"], common("Holds land in own or joint name", "अपने या संयुक्त नाम पर भूमि", "स्वतःच्या किंवा संयुक्त नावावर जमीन")),
      cond("tax", "paysIncomeTax", "eq", false, common("Does not pay income tax", "आयकर दाता नहीं", "आयकर भरत नाही")),
      cond("pensioner", "isPensioner", "neq", true, common("Not a higher-pension retiree (advisory)", "उच्च पेंशनभोगी नहीं (सलाह)", "उच्च पेन्शनधारक नाही (सूचक)"), false),
    ),
    documents: [ID(), BANK(), doc("land_record", "required", "Proof of landholding", []), doc("address_proof", "optional", "Address verification", ["aadhaar"])],
    steps: ["Register on the PM-KISAN portal or at a Common Service Centre.", "Enter land details and bank account.", "Complete eKYC and submit for state verification."],
    url: "https://pmkisan.gov.in/", tags: ["farmer", "land", "income support", "kisan", "शेती", "किसान"], processingDays: null,
  }),
  mk({
    id: "ignoaps", jurisdiction: "central", category: "pension", template: "pension", image: "/images/sc-pension.jpg",
    title: common("Indira Gandhi National Old Age Pension", "इंदिरा गांधी राष्ट्रीय वृद्धावस्था पेंशन", "इंदिरा गांधी राष्ट्रीय वृद्धापकाळ निवृत्तिवेतन"),
    department: common("Ministry of Rural Development (NSAP)", "ग्रामीण विकास मंत्रालय (NSAP)", "ग्रामविकास मंत्रालय (NSAP)"),
    summary: common("Monthly pension for senior citizens from BPL households.", "बीपीएल परिवारों के वरिष्ठ नागरिकों को मासिक पेंशन।", "बीपीएल कुटुंबातील ज्येष्ठ नागरिकांना मासिक निवृत्तिवेतन."),
    benefit: { type: "cash", amount: 200, frequency: "monthly", description: common("Monthly pension (central share; states may add more)", "मासिक पेंशन (केंद्र का हिस्सा; राज्य अधिक जोड़ सकते हैं)", "मासिक निवृत्तिवेतन (केंद्राचा वाटा; राज्ये भर घालू शकतात)"), comparable: true, certain: false, exclusiveWith: ["ignwps", "igndps", "shravan-bal"] },
    rules: AND(ageMin(60), bpl()),
    documents: [ID(), doc("age_proof", "required", "Proof of age (60+)", ["aadhaar"]), doc("bpl_card", "required", "Proof of BPL status", ["ration_card"]), BANK(), PHOTO()],
    steps: ["Apply at your gram panchayat / municipal office or state NSAP portal.", "Submit age and BPL proof with bank details.", "Await verification by the district authority."],
    url: NSAP, tags: ["pension", "senior", "old age", "वृद्ध", "पेंशन"], note: "Amounts differ by state.",
  }),
  mk({
    id: "ignwps", jurisdiction: "central", category: "pension", template: "pension", image: "/images/sc-pension.jpg",
    title: common("Indira Gandhi National Widow Pension", "इंदिरा गांधी राष्ट्रीय विधवा पेंशन", "इंदिरा गांधी राष्ट्रीय विधवा निवृत्तिवेतन"),
    department: common("Ministry of Rural Development (NSAP)", "ग्रामीण विकास मंत्रालय (NSAP)", "ग्रामविकास मंत्रालय (NSAP)"),
    summary: common("Monthly pension for widows from BPL households.", "बीपीएल परिवारों की विधवाओं को मासिक पेंशन।", "बीपीएल कुटुंबातील विधवांना मासिक निवृत्तिवेतन."),
    benefit: { type: "cash", amount: 300, frequency: "monthly", description: common("Monthly pension (central share)", "मासिक पेंशन (केंद्र का हिस्सा)", "मासिक निवृत्तिवेतन (केंद्राचा वाटा)"), comparable: true, certain: false, exclusiveWith: ["ignoaps", "igndps", "shravan-bal"] },
    rules: AND(female(), cond("widow", "maritalStatus", "eq", "widowed", common("Widowed", "विधवा", "विधवा")), ageBetween(40, 79), bpl()),
    documents: [ID(), doc("death_certificate", "required", "Proof of husband's death", []), doc("age_proof", "required", "Proof of age", ["aadhaar"]), doc("bpl_card", "required", "BPL status", ["ration_card"]), BANK()],
    steps: ["Apply at your local body office or state NSAP portal.", "Attach death certificate and BPL proof.", "Await verification."],
    url: NSAP, tags: ["widow", "pension", "विधवा"],
  }),
  mk({
    id: "igndps", jurisdiction: "central", category: "disability", template: "pension", image: "/images/sc-pension.jpg",
    title: common("Indira Gandhi National Disability Pension", "इंदिरा गांधी राष्ट्रीय दिव्यांग पेंशन", "इंदिरा गांधी राष्ट्रीय दिव्यांग निवृत्तिवेतन"),
    department: common("Ministry of Rural Development (NSAP)", "ग्रामीण विकास मंत्रालय (NSAP)", "ग्रामविकास मंत्रालय (NSAP)"),
    summary: common("Monthly pension for persons with severe disability from BPL households.", "गंभीर दिव्यांगता वाले बीपीएल व्यक्तियों को मासिक पेंशन।", "तीव्र दिव्यांगत्व असलेल्या बीपीएल व्यक्तींना मासिक निवृत्तिवेतन."),
    benefit: { type: "cash", amount: 300, frequency: "monthly", description: common("Monthly pension (central share)", "मासिक पेंशन (केंद्र का हिस्सा)", "मासिक निवृत्तिवेतन (केंद्राचा वाटा)"), comparable: true, certain: false, exclusiveWith: ["ignoaps", "ignwps", "shravan-bal"] },
    rules: AND(cond("dis", "hasDisability", "eq", true, common("Has a disability", "दिव्यांगता है", "दिव्यांगत्व आहे")), cond("dis80", "disabilityPercent", "gte", 80, common("Disability of 80% or more", "80% या अधिक दिव्यांगता", "८०% किंवा अधिक दिव्यांगत्व")), ageBetween(18, 79), bpl()),
    documents: [ID(), doc("disability_certificate", "required", "Proof of disability percentage", []), doc("bpl_card", "required", "BPL status", ["ration_card"]), BANK()],
    steps: ["Apply through your local body or state NSAP portal.", "Attach the disability certificate.", "Await medical verification if requested."],
    url: NSAP, tags: ["disability", "divyang", "pension", "दिव्यांग"],
  }),
  mk({
    id: "shravan-bal", jurisdiction: "maharashtra", category: "pension", template: "pension", image: "/images/sc-pension.jpg",
    title: common("Shravan Bal Seva State Pension (Maharashtra)", "श्रावण बाळ सेवा राज्य निवृत्ती वेतन (महाराष्ट्र)", "श्रावणबाळ सेवा राज्य निवृत्तिवेतन योजना (महाराष्ट्र)"),
    department: common("Dept. of Social Justice, Maharashtra", "सामाजिक न्याय विभाग, महाराष्ट्र", "सामाजिक न्याय विभाग, महाराष्ट्र"),
    summary: common("State pension for senior citizens of Maharashtra with low household income.", "कम आय वाले महाराष्ट्र के वरिष्ठ नागरिकों के लिए राज्य पेंशन।", "कमी उत्पन्न असलेल्या महाराष्ट्रातील ज्येष्ठ नागरिकांसाठी राज्य निवृत्तिवेतन."),
    benefit: { type: "cash", amount: 1500, frequency: "monthly", description: common("Monthly state pension (amount to be confirmed)", "मासिक राज्य पेंशन (राशि की पुष्टि बाकी)", "मासिक राज्य निवृत्तिवेतन (रक्कम निश्चित करायची)"), comparable: true, certain: false, exclusiveWith: ["ignoaps", "ignwps", "igndps"] },
    rules: AND(inState("Maharashtra"), ageMin(65), incomeMax(21000)),
    documents: [ID(), doc("age_proof", "required", "Proof of age (65+)", ["aadhaar"]), doc("income_certificate", "required", "Income below the limit", []), doc("domicile", "required", "Proof of Maharashtra residence", ["address_proof", "ration_card"]), BANK(), PHOTO()],
    steps: ["Apply at your tehsil office or via the Aaple Sarkar portal.", "Attach age, income and residence proof.", "Await tehsildar verification."],
    url: MYSCHEME, tags: ["pension", "senior", "maharashtra", "श्रावण बाळ", "ज्येष्ठ"], note: "The income limit is from an older public summary and may have been revised.",
  }),
  mk({
    id: "post-matric", jurisdiction: "central", category: "education", template: "scholarship", image: "/images/av-student.jpg",
    title: common("Post Matric Scholarship (SC)", "पोस्ट मैट्रिक छात्रवृत्ति (अनुसूचित जाति)", "पोस्ट मॅट्रिक शिष्यवृत्ती (अनुसूचित जाती)"),
    department: common("Ministry of Social Justice & Empowerment", "सामाजिक न्याय एवं अधिकारिता मंत्रालय", "सामाजिक न्याय व सक्षमीकरण मंत्रालय"),
    summary: common("Financial assistance for higher education of eligible students.", "पात्र विद्यार्थियों की उच्च शिक्षा हेतु आर्थिक सहायता।", "पात्र विद्यार्थ्यांच्या उच्च शिक्षणासाठी आर्थिक सहाय्य."),
    benefit: { type: "cash", amount: null, frequency: "yearly", description: common("Course fee reimbursement plus maintenance allowance (varies by course)", "पाठ्यक्रम शुल्क प्रतिपूर्ति और रखरखाव भत्ता (पाठ्यक्रम अनुसार)", "अभ्यासक्रम शुल्क परतावा व निर्वाह भत्ता (अभ्यासक्रमानुसार)"), comparable: false, certain: false },
    rules: AND(
      cond("student", "isStudent", "eq", true, common("Currently a student", "वर्तमान में विद्यार्थी", "सध्या विद्यार्थी")),
      cond("level", "educationLevel", "in", ["school_11_12", "diploma", "graduate", "postgraduate"], common("Studying after Class 10", "कक्षा 10 के बाद अध्ययनरत", "दहावीनंतर शिक्षण घेत आहे")),
      cond("sc", "category", "eq", "sc", common("Belongs to Scheduled Caste category", "अनुसूचित जाति श्रेणी", "अनुसूचित जाती प्रवर्ग")),
      incomeMax(250000),
    ),
    documents: [ID(), doc("caste_certificate", "required", "Proof of category", []), doc("income_certificate", "required", "Family income below the limit", []), doc("admission_proof", "required", "Proof of current admission", []), doc("marksheet", "required", "Previous qualification", []), BANK()],
    steps: ["Register on the National Scholarship Portal / MahaDBT.", "Fill the application and upload documents.", "Submit and track institute and department verification."],
    url: "https://scholarships.gov.in/", tags: ["scholarship", "student", "education", "शिष्यवृत्ती", "छात्रवृत्ति"], deadline: "rolling", note: "Income limit and eligible courses need confirmation for the current year.",
  }),
  mk({
    id: "nmmss", jurisdiction: "central", category: "education", template: "scholarship", image: "/images/av-student.jpg",
    title: common("National Means-cum-Merit Scholarship", "राष्ट्रीय साधन-सह-मेधा छात्रवृत्ति", "राष्ट्रीय आर्थिक गुणवत्ता शिष्यवृत्ती"),
    department: common("Ministry of Education", "शिक्षा मंत्रालय", "शिक्षण मंत्रालय"),
    summary: common("Scholarship for meritorious students from economically weaker families to reduce school dropout.", "आर्थिक रूप से कमज़ोर मेधावी विद्यार्थियों के लिए छात्रवृत्ति।", "आर्थिकदृष्ट्या दुर्बल गुणवंत विद्यार्थ्यांसाठी शिष्यवृत्ती."),
    benefit: { type: "cash", amount: 12000, frequency: "yearly", description: common("About ₹12,000 per year (to be confirmed)", "लगभग ₹12,000 प्रति वर्ष (पुष्टि बाकी)", "सुमारे ₹१२,००० दरवर्षी (निश्चिती बाकी)"), comparable: true, certain: false },
    rules: AND(
      cond("student", "isStudent", "eq", true, common("Currently a student", "वर्तमान में विद्यार्थी", "सध्या विद्यार्थी")),
      cond("level", "educationLevel", "in", ["school_9_10", "school_11_12"], common("Studying in Class 9 to 12", "कक्षा 9 से 12 में अध्ययनरत", "इयत्ता ९ ते १२ मध्ये शिक्षण")),
      incomeMax(350000),
    ),
    documents: [ID(), doc("income_certificate", "required", "Family income proof", []), doc("marksheet", "required", "Previous class marksheet", []), doc("admission_proof", "required", "School bonafide", []), BANK()],
    steps: ["Apply via the National Scholarship Portal.", "Submit school and income details.", "Selection is merit-based as per the scheme notice."],
    url: "https://scholarships.gov.in/", tags: ["scholarship", "school", "merit", "शिष्यवृत्ती"], note: "Selection is by examination; matching only indicates basic criteria.",
  }),
  mk({
    id: "pmay-g", jurisdiction: "central", category: "housing", template: "generic", image: "/images/sc-house.jpg",
    title: common("PM Awas Yojana (Gramin)", "पीएम आवास योजना (ग्रामीण)", "पीएम आवास योजना (ग्रामीण)"),
    department: common("Ministry of Rural Development", "ग्रामीण विकास मंत्रालय", "ग्रामविकास मंत्रालय"),
    summary: common("Assistance to build a pucca house for eligible rural households.", "पात्र ग्रामीण परिवारों को पक्का मकान बनाने में सहायता।", "पात्र ग्रामीण कुटुंबांना पक्के घर बांधण्यासाठी सहाय्य."),
    benefit: { type: "one-time", amount: 120000, frequency: "one-time", description: common("One-time construction assistance (plains; amount to be confirmed)", "एकमुश्त निर्माण सहायता (मैदानी क्षेत्र; राशि की पुष्टि बाकी)", "एकरकमी बांधकाम सहाय्य (मैदानी; रक्कम निश्चित करायची)"), comparable: false, certain: false },
    rules: AND(rural(), cond("nohouse", "ownsPuccaHouse", "eq", false, common("Does not own a pucca house", "पक्का मकान नहीं है", "पक्के घर नाही")), bpl()),
    documents: [ID(), doc("bpl_card", "required", "Priority household proof", ["ration_card"]), doc("address_proof", "required", "Rural address", ["aadhaar"]), BANK(), doc("land_record", "conditional", "Site ownership where applicable", [], "If you will build on your own land")],
    steps: ["Selection is from the awaas+ / SECC beneficiary list via the gram panchayat.", "Confirm your name with the gram sevak.", "Submit bank and ID details for the instalments."],
    url: "https://pmaymis.gov.in/", tags: ["housing", "house", "home", "आवास", "घर"], note: "Beneficiaries are selected from official lists; matching is indicative.",
  }),
  mk({
    id: "pmjay", jurisdiction: "central", category: "healthcare", template: "generic", image: "/images/sc-health.jpg",
    title: common("Ayushman Bharat PM-JAY", "आयुष्मान भारत पीएम-जेएवाई", "आयुष्मान भारत पीएम-जेएवाय"),
    department: common("National Health Authority", "राष्ट्रीय स्वास्थ्य प्राधिकरण", "राष्ट्रीय आरोग्य प्राधिकरण"),
    summary: common("Health insurance cover for hospitalisation for eligible families.", "पात्र परिवारों के लिए अस्पताल में भर्ती हेतु स्वास्थ्य बीमा।", "पात्र कुटुंबांसाठी रुग्णालयात दाखल होण्यासाठी आरोग्य विमा."),
    benefit: { type: "insurance", amount: 500000, frequency: "yearly", description: common("Health cover up to ₹5 lakh per family per year (to be confirmed)", "प्रति परिवार प्रति वर्ष ₹5 लाख तक स्वास्थ्य कवर (पुष्टि बाकी)", "प्रति कुटुंब दरवर्षी ₹५ लाखांपर्यंत आरोग्य संरक्षण (निश्चिती बाकी)"), comparable: false, certain: false },
    rules: AND(bpl()),
    documents: [ID(), doc("ration_card", "required", "Family membership proof", ["bpl_card"]), doc("address_proof", "optional", "Address", ["aadhaar"])],
    steps: ["Check your family on the PM-JAY beneficiary portal using mobile number.", "Complete eKYC at a Common Service Centre or empanelled hospital.", "Collect your Ayushman card."],
    url: "https://pmjay.gov.in/", tags: ["health", "insurance", "hospital", "आरोग्य", "आयुष्मान"], note: "Eligibility is by SECC / state lists; BPL is used here only as a proxy.",
  }),
  mk({
    id: "mjpjay", jurisdiction: "maharashtra", category: "healthcare", template: "generic", image: "/images/sc-health.jpg",
    title: common("Mahatma Jyotirao Phule Jan Arogya Yojana", "महात्मा ज्योतिराव फुले जन आरोग्य योजना", "महात्मा जोतिराव फुले जन आरोग्य योजना"),
    department: common("State Health Assurance Society, Maharashtra", "राज्य स्वास्थ्य आश्वासन सोसायटी, महाराष्ट्र", "राज्य आरोग्य हमी सोसायटी, महाराष्ट्र"),
    summary: common("Cashless hospital treatment for eligible families of Maharashtra.", "महाराष्ट्र के पात्र परिवारों के लिए नकदरहित अस्पताल उपचार।", "महाराष्ट्रातील पात्र कुटुंबांसाठी रोखरहित रुग्णालय उपचार."),
    benefit: { type: "insurance", amount: 150000, frequency: "yearly", description: common("Health cover (amount to be confirmed)", "स्वास्थ्य कवर (राशि की पुष्टि बाकी)", "आरोग्य संरक्षण (रक्कम निश्चित करायची)"), comparable: false, certain: false },
    rules: AND(inState("Maharashtra"), incomeMax(100000)),
    documents: [ID(), doc("ration_card", "required", "Ration card (category)", []), doc("domicile", "required", "Maharashtra residence", ["address_proof"])],
    steps: ["Visit an empanelled hospital's Arogyamitra desk with your documents.", "Eligibility is checked on the spot.", "Treatment is cashless where eligible."],
    url: "https://www.jeevandayee.gov.in/", tags: ["health", "maharashtra", "hospital", "आरोग्य"], note: "Income limit is from an older public summary; coverage has been expanded in recent years.",
  }),
  mk({
    id: "pmuy", jurisdiction: "central", category: "women-child", template: "generic", image: "/images/sc-lpg.jpg",
    title: common("PM Ujjwala Yojana (LPG)", "पीएम उज्ज्वला योजना (एलपीजी)", "पीएम उज्ज्वला योजना (एलपीजी)"),
    department: common("Ministry of Petroleum & Natural Gas", "पेट्रोलियम एवं प्राकृतिक गैस मंत्रालय", "पेट्रोलियम व नैसर्गिक वायू मंत्रालय"),
    summary: common("LPG connection support for women from eligible households.", "पात्र परिवारों की महिलाओं के लिए एलपीजी कनेक्शन सहायता।", "पात्र कुटुंबांतील महिलांसाठी एलपीजी जोडणी सहाय्य."),
    benefit: { type: "in-kind", amount: null, description: common("LPG connection support (terms to be confirmed)", "एलपीजी कनेक्शन सहायता (शर्तें पुष्टि बाकी)", "एलपीजी जोडणी सहाय्य (अटी निश्चित करायच्या)"), comparable: false, certain: false },
    rules: AND(female(), ageMin(18), bpl(), cond("nolpg", "hasLpg", "eq", false, common("No existing LPG connection in the household", "घर में एलपीजी कनेक्शन नहीं", "घरात एलपीजी जोडणी नाही"))),
    documents: [ID(), doc("bpl_card", "required", "BPL / priority household", ["ration_card"]), doc("address_proof", "required", "Address proof", ["aadhaar"]), BANK(), PHOTO()],
    steps: ["Apply at a nearby LPG distributor or the PMUY portal.", "Submit KYC and BPL proof.", "Connection is issued after verification."],
    url: "https://www.pmuy.gov.in/", tags: ["lpg", "gas", "women", "उज्ज्वला", "गैस"],
  }),
  mk({
    id: "mgnrega", jurisdiction: "central", category: "employment", template: "generic", image: "/images/av-farmer.jpg",
    title: common("MGNREGA Job Card & Work", "मनरेगा जॉब कार्ड और काम", "मनरेगा जॉब कार्ड व काम"),
    department: common("Ministry of Rural Development", "ग्रामीण विकास मंत्रालय", "ग्रामविकास मंत्रालय"),
    summary: common("Guaranteed wage employment for rural households willing to do manual work.", "अकुशल शारीरिक कार्य हेतु इच्छुक ग्रामीण परिवारों को गारंटीकृत मज़दूरी रोज़गार।", "अकुशल शारीरिक कामासाठी इच्छुक ग्रामीण कुटुंबांना हमी रोजगार."),
    benefit: { type: "service", amount: null, description: common("Wage employment (days and wage rate set by the state)", "मज़दूरी रोज़गार (दिन और दर राज्य तय करता है)", "मजुरी रोजगार (दिवस व दर राज्य ठरवते)"), comparable: false, certain: false },
    rules: AND(rural(), ageMin(18)),
    documents: [ID(), doc("photo", "required", "Photograph for the job card", []), doc("address_proof", "required", "Residence in the gram panchayat", ["ration_card"])],
    steps: ["Apply for a job card at your gram panchayat.", "Request work in writing when needed.", "Wages are paid to your bank account."],
    url: "https://nrega.nic.in/", tags: ["job", "employment", "work", "रोज़गार", "रोजगार"],
  }),
  mk({
    id: "apy", jurisdiction: "central", category: "pension", template: "generic", image: "/images/sc-pension.jpg",
    title: common("Atal Pension Yojana", "अटल पेंशन योजना", "अटल पेन्शन योजना"),
    department: common("PFRDA / Ministry of Finance", "पीएफआरडीए / वित्त मंत्रालय", "पीएफआरडीए / वित्त मंत्रालय"),
    summary: common("Contributory pension scheme for workers in the unorganised sector.", "असंगठित क्षेत्र के कामगारों के लिए अंशदायी पेंशन योजना।", "असंघटित क्षेत्रातील कामगारांसाठी अंशदायी निवृत्तिवेतन योजना."),
    benefit: { type: "cash", amount: 1000, amountMax: 5000, frequency: "monthly", description: common("₹1,000 to ₹5,000 monthly pension from age 60 (you contribute)", "60 वर्ष से ₹1,000 से ₹5,000 मासिक पेंशन (आपका अंशदान)", "वय ६० पासून ₹१,००० ते ₹५,००० मासिक निवृत्तिवेतन (तुमचे योगदान)"), comparable: false, certain: false },
    rules: AND(ageBetween(18, 40), cond("bank", "hasBankAccount", "eq", true, common("Has a savings bank account", "बचत बैंक खाता है", "बचत बँक खाते आहे")), cond("tax", "paysIncomeTax", "eq", false, common("Not an income-tax payer", "आयकर दाता नहीं", "आयकर भरत नाही"))),
    documents: [ID(), BANK()],
    steps: ["Visit your bank branch or net-banking and choose the pension amount.", "Set auto-debit from your savings account.", "Contributions continue until age 60."],
    url: "https://www.npscra.nsdl.co.in/", sourceUrl: MYSCHEME, tags: ["pension", "retirement", "unorganised", "पेंशन"],
  }),
  mk({
    id: "ssy", jurisdiction: "central", category: "women-child", template: "generic", image: "/images/av-student.jpg",
    title: common("Sukanya Samriddhi Yojana", "सुकन्या समृद्धि योजना", "सुकन्या समृद्धी योजना"),
    department: common("Ministry of Finance (India Post / banks)", "वित्त मंत्रालय (डाक विभाग / बैंक)", "वित्त मंत्रालय (टपाल / बँका)"),
    summary: common("Savings account for the future education and marriage expenses of a girl child.", "बालिका की भविष्य की शिक्षा और विवाह खर्च हेतु बचत खाता।", "मुलीच्या भविष्यातील शिक्षण व विवाह खर्चासाठी बचत खाते."),
    benefit: { type: "service", amount: null, description: common("Government-set interest on deposits (rate revised periodically)", "जमा पर सरकार द्वारा निर्धारित ब्याज (समय-समय पर संशोधित)", "ठेवींवर शासन-निर्धारित व्याज (वेळोवेळी सुधारित)"), comparable: false, certain: false },
    rules: AND(female(), ageMax(10)),
    documents: [doc("birth_certificate", "required", "Girl child's birth certificate", ["age_proof"]), doc("aadhaar", "required", "Guardian identity", ["address_proof"]), doc("address_proof", "required", "Guardian address", ["aadhaar"])],
    steps: ["Visit a post office or authorised bank with the guardian's ID.", "Open the account with the minimum deposit.", "Deposit regularly as per the scheme rules."],
    url: "https://www.indiapost.gov.in/", sourceUrl: MYSCHEME, tags: ["girl child", "savings", "daughter", "बालिका", "मुलगी"], note: "Applies to a girl child's profile (use Family).",
  }),
  mk({
    id: "pmmvy", jurisdiction: "central", category: "women-child", template: "generic", image: "/images/sc-lpg.jpg",
    title: common("PM Matru Vandana Yojana", "पीएम मातृ वंदना योजना", "पीएम मातृ वंदना योजना"),
    department: common("Ministry of Women & Child Development", "महिला एवं बाल विकास मंत्रालय", "महिला व बालविकास मंत्रालय"),
    summary: common("Cash support for pregnant and lactating women for nutrition and rest.", "गर्भवती और स्तनपान कराने वाली महिलाओं को पोषण हेतु नकद सहायता।", "गर्भवती व स्तनदा मातांना पोषणासाठी रोख सहाय्य."),
    benefit: { type: "one-time", amount: 5000, frequency: "one-time", description: common("About ₹5,000 in instalments (to be confirmed)", "लगभग ₹5,000 किस्तों में (पुष्टि बाकी)", "सुमारे ₹५,००० हप्त्यांमध्ये (निश्चिती बाकी)"), comparable: false, certain: false },
    rules: AND(female(), cond("preg", "pregnantOrLactating", "eq", true, common("Pregnant or lactating", "गर्भवती / स्तनपान", "गर्भवती / स्तनदा")), ageMin(19)),
    documents: [ID(), BANK(), doc("other", "required", "Mother-child protection (MCP) card", [])],
    steps: ["Register at your Anganwadi or health centre.", "Submit the MCP card and bank details.", "Instalments are paid after each health check-up."],
    url: "https://wcd.nic.in/", sourceUrl: MYSCHEME, tags: ["pregnant", "mother", "maternity", "गर्भवती"], note: "Conditions such as first living child need confirmation.",
  }),
  ...EXTENDED_SCHEMES,
];

export const getScheme = (id: string): Scheme | undefined => SCHEMES.find((s) => s.id === id);
export const SCHEME_CATEGORIES: SchemeCategory[] = ["pension", "education", "farming", "healthcare", "housing", "disability", "women-child", "employment"];
