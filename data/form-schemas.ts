import type { FormField, FormSchema, LocalText } from "@/lib/types";

/**
 * Versioned application form templates (PRD 4.6). Manual and AI modes render the SAME schema.
 * `profileKey` = prefill from confirmed profile; `docType` = linked vault document; `sensitive` = masked in preview / read-aloud.
 * Validation: `pattern` (regex source), `min` / `max`, `showIf` for conditional visibility.
 * NOTE: authority wording is generic on purpose: the real recipient is taken from the scheme record when verified.
 */
const L = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });
const opt = (value: string, en: string, hi: string, mr: string) => ({ value, label: L(en, hi, mr) });

const SEC = {
  personal: { id: "personal", title: L("Applicant details", "आवेदक का विवरण", "अर्जदाराचा तपशील") },
  contact: { id: "contact", title: L("Contact and address", "संपर्क और पता", "संपर्क व पत्ता") },
  household: { id: "household", title: L("Household", "परिवार", "कुटुंब") },
  education: { id: "education", title: L("Education", "शिक्षा", "शिक्षण") },
  land: { id: "land", title: L("Land details", "भूमि का विवरण", "जमिनीचा तपशील") },
  bank: { id: "bank", title: L("Identity and bank", "पहचान और बैंक", "ओळख व बँक") },
  declaration: { id: "declaration", title: L("Declaration", "घोषणा", "घोषणा") },
} as const;

const IFSC = "^[A-Za-z]{4}0[A-Za-z0-9]{6}$";

type Sec = keyof typeof SEC;
const f = (section: Sec, x: Omit<FormField, "section">): FormField => ({ section, ...x });

const fullName = f("personal", { id: "fullName", type: "text", required: true, profileKey: "fullName", label: L("Full name (as on Aadhaar)", "पूरा नाम (आधार के अनुसार)", "पूर्ण नाव (आधारप्रमाणे)"), help: L("Write it exactly as it appears on your identity document.", "इसे पहचान पत्र के अनुसार ही लिखें।", "ओळखपत्रावर आहे तसेच लिहा.") });
const dob = f("personal", { id: "dob", type: "date", required: true, profileKey: "dob", docType: "age_proof", label: L("Date of birth", "जन्म तिथि", "जन्मतारीख") });
const gender = f("personal", {
  id: "gender", type: "radio", required: true, profileKey: "gender", label: L("Gender", "लिंग", "लिंग"),
  options: [opt("female", "Female", "महिला", "स्त्री"), opt("male", "Male", "पुरुष", "पुरुष"), opt("other", "Other", "अन्य", "इतर")],
});
const mobile = f("contact", { id: "mobile", type: "phone", required: true, profileKey: "mobile", pattern: "^[6-9]\\d{9}$", patternMessage: L("Enter a 10-digit mobile number starting with 6, 7, 8 or 9.", "6, 7, 8 या 9 से शुरू होने वाला 10 अंकों का मोबाइल नंबर लिखें।", "6, 7, 8 किंवा 9 ने सुरू होणारा 10 अंकी मोबाइल क्रमांक लिहा."), label: L("Mobile number", "मोबाइल नंबर", "मोबाइल क्रमांक") });
const address = f("contact", { id: "address", type: "textarea", required: true, profileKey: "address", docType: "address_proof", label: L("Residential address", "निवास का पता", "राहण्याचा पत्ता"), help: L("House / village, taluka, PIN code.", "मकान / गाँव, तालुका, पिन कोड।", "घर / गाव, तालुका, पिन कोड.") });
const district = f("contact", { id: "district", type: "text", required: true, profileKey: "district", label: L("District", "ज़िला", "जिल्हा") });
const state = f("contact", { id: "state", type: "text", required: true, profileKey: "state", label: L("State", "राज्य", "राज्य") });
const residence = f("contact", { id: "residence", type: "radio", required: true, profileKey: "residence", label: L("Area", "क्षेत्र", "क्षेत्र"), options: [opt("rural", "Rural", "ग्रामीण", "ग्रामीण"), opt("urban", "Urban", "शहरी", "शहरी")] });
const maritalStatus = f("personal", {
  id: "maritalStatus", type: "select", required: false, profileKey: "maritalStatus", label: L("Marital status", "वैवाहिक स्थिति", "वैवाहिक स्थिती"),
  options: [opt("single", "Single", "अविवाहित", "अविवाहित"), opt("married", "Married", "विवाहित", "विवाहित"), opt("widowed", "Widowed", "विधवा / विधुर", "विधवा / विधुर"), opt("divorced", "Divorced", "तलाकशुदा", "घटस्फोटित")],
});
const aadhaarNumber = f("bank", { id: "aadhaarNumber", type: "text", required: true, sensitive: true, docType: "aadhaar", pattern: "^\\d{12}$", patternMessage: L("Aadhaar has 12 digits. Remove spaces and check the number against your card.", "आधार में 12 अंक होते हैं। स्पेस हटाएँ और कार्ड से मिलाएँ।", "आधारमध्ये 12 अंक असतात. मोकळी जागा काढा आणि कार्डाशी पडताळा."), label: L("Aadhaar number", "आधार संख्या", "आधार क्रमांक"), help: L("Shown masked in preview and never read aloud by default.", "पूर्वावलोकन में छिपा रहता है और डिफ़ॉल्ट रूप से पढ़कर नहीं सुनाया जाता।", "पूर्वावलोकनात लपवलेला असतो आणि आपोआप वाचला जात नाही.") });
const bankAccount = f("bank", { id: "bankAccount", type: "text", required: true, sensitive: true, docType: "bank_passbook", pattern: "^\\d{9,18}$", patternMessage: L("Bank account numbers have 9 to 18 digits. Copy it from your passbook without spaces.", "बैंक खाता संख्या 9 से 18 अंकों की होती है। पासबुक से बिना स्पेस के लिखें।", "बँक खाते क्रमांक 9 ते 18 अंकी असतो. पासबुकवरून मोकळ्या जागेशिवाय लिहा."), label: L("Bank account number", "बैंक खाता संख्या", "बँक खाते क्रमांक") });
const ifsc = f("bank", { id: "ifsc", type: "text", required: true, docType: "bank_passbook", pattern: IFSC, patternMessage: L("IFSC has 11 characters: 4 letters, a zero, then 6 letters or digits (for example SBIN0001234).", "IFSC में 11 अक्षर होते हैं: 4 अक्षर, शून्य, फिर 6 अक्षर/अंक (जैसे SBIN0001234)।", "IFSC मध्ये 11 अक्षरे असतात: 4 अक्षरे, शून्य, नंतर 6 अक्षरे/अंक (उदा. SBIN0001234)."), label: L("Bank IFSC code", "बैंक IFSC कोड", "बँक IFSC कोड") });
const householdIncome = f("household", { id: "householdIncome", type: "number", required: true, profileKey: "householdIncome", docType: "income_certificate", min: 0, max: 100000000, label: L("Household annual income (₹)", "परिवार की वार्षिक आय (₹)", "कुटुंबाचे वार्षिक उत्पन्न (₹)"), help: L("Write the figure as per your income certificate. Do not round it to fit a limit.", "आय प्रमाणपत्र के अनुसार संख्या लिखें। सीमा में लाने के लिए बदलें नहीं।", "उत्पन्न दाखल्याप्रमाणे आकडा लिहा. मर्यादेत बसवण्यासाठी बदलू नका.") });
const isBpl = f("household", { id: "isBpl", type: "radio", required: false, profileKey: "isBpl", label: L("BPL / priority household", "बीपीएल / प्राथमिकता परिवार", "बीपीएल / प्राधान्य कुटुंब"), options: [opt("yes", "Yes", "हाँ", "होय"), opt("no", "No", "नहीं", "नाही")] });
const householdSize = f("household", { id: "householdSize", type: "number", required: false, profileKey: "householdSize", min: 1, max: 40, label: L("People in household", "परिवार के सदस्य", "कुटुंबातील सदस्य") });
const declaration = f("declaration", { id: "declaration", type: "checkbox", required: true, label: L("I declare that the information given is true to the best of my knowledge.", "मैं घोषणा करता/करती हूँ कि दी गई जानकारी मेरी जानकारी में सही है।", "मी घोषित करतो/करते की दिलेली माहिती माझ्या माहितीनुसार खरी आहे.") });
const additional = f("declaration", { id: "additionalInfo", type: "textarea", required: false, label: L("Anything else you want to tell the department (optional)", "विभाग को कुछ और बताना हो तो लिखें (वैकल्पिक)", "विभागाला आणखी काही सांगायचे असल्यास लिहा (ऐच्छिक)") });

const COMMON_HEAD = [fullName, dob, gender, mobile, address, district, state, residence];
const COMMON_TAIL = [aadhaarNumber, bankAccount, ifsc, declaration, additional];

export const FORM_SCHEMAS: Record<string, FormSchema> = {
  pension: {
    id: "pension", version: 1,
    title: L("Pension application", "पेंशन आवेदन", "पेन्शन अर्ज"),
    recipientAuthority: L("District / Taluka social-welfare pension office (as listed by the scheme)", "ज़िला / तालुका समाज कल्याण पेंशन कार्यालय (योजना के अनुसार)", "जिल्हा / तालुका समाज कल्याण पेन्शन कार्यालय (योजनेनुसार)"),
    sections: [SEC.personal, SEC.contact, SEC.household, SEC.bank, SEC.declaration],
    fields: [
      ...COMMON_HEAD, maritalStatus, householdIncome, isBpl,
      f("household", { id: "nomineeName", type: "text", required: false, label: L("Nominee name (optional)", "नामित व्यक्ति का नाम (वैकल्पिक)", "नामनिर्देशित व्यक्तीचे नाव (ऐच्छिक)") }),
      f("household", { id: "otherPension", type: "radio", required: true, profileKey: "isPensioner", label: L("Do you already receive another pension?", "क्या आपको पहले से कोई अन्य पेंशन मिलती है?", "तुम्हाला आधीच दुसरी पेन्शन मिळते का?"), options: [opt("yes", "Yes", "हाँ", "होय"), opt("no", "No", "नहीं", "नाही")] }),
      f("household", { id: "otherPensionDetails", type: "text", required: true, showIf: { field: "otherPension", equals: "yes" }, label: L("Which pension, and how much per month?", "कौन सी पेंशन और प्रति माह कितनी?", "कोणती पेन्शन आणि दरमहा किती?") }),
      ...COMMON_TAIL,
    ],
  },
  scholarship: {
    id: "scholarship", version: 1,
    title: L("Scholarship application", "छात्रवृत्ति आवेदन", "शिष्यवृत्ती अर्ज"),
    recipientAuthority: L("Scholarship cell of the department / institution nodal officer (as listed by the scheme)", "विभाग की छात्रवृत्ति शाखा / संस्था नोडल अधिकारी (योजना के अनुसार)", "विभागाचा शिष्यवृत्ती कक्ष / संस्था नोडल अधिकारी (योजनेनुसार)"),
    sections: [SEC.personal, SEC.contact, SEC.education, SEC.household, SEC.bank, SEC.declaration],
    fields: [
      ...COMMON_HEAD,
      f("education", { id: "institution", type: "text", required: true, profileKey: "institution", docType: "admission_proof", label: L("Institution name", "संस्था का नाम", "संस्थेचे नाव") }),
      f("education", { id: "course", type: "text", required: true, label: L("Course / class", "पाठ्यक्रम / कक्षा", "अभ्यासक्रम / वर्ग") }),
      f("education", {
        id: "educationLevel", type: "select", required: true, profileKey: "educationLevel", label: L("Education level", "शिक्षा स्तर", "शिक्षण स्तर"),
        options: [opt("school_9_10", "Class 9 to 10", "कक्षा 9 से 10", "इयत्ता 9 ते 10"), opt("school_11_12", "Class 11 to 12", "कक्षा 11 से 12", "इयत्ता 11 ते 12"), opt("diploma", "Diploma", "डिप्लोमा", "पदविका"), opt("graduate", "Graduate", "स्नातक", "पदवी"), opt("postgraduate", "Postgraduate", "स्नातकोत्तर", "पदव्युत्तर")],
      }),
      f("education", { id: "lastPercentage", type: "number", required: true, docType: "marksheet", min: 0, max: 100, label: L("Marks in last exam (%)", "पिछली परीक्षा में अंक (%)", "मागील परीक्षेतील गुण (%)"), help: L("As printed on your marksheet.", "अंकपत्र पर छपे अनुसार।", "गुणपत्रिकेवर छापल्याप्रमाणे.") }),
      f("education", { id: "academicYear", type: "text", required: true, pattern: "^\\d{4}-\\d{2}$", patternMessage: L("Write the academic year like 2026-27.", "शैक्षणिक वर्ष ऐसे लिखें: 2026-27।", "शैक्षणिक वर्ष असे लिहा: 2026-27."), label: L("Academic year", "शैक्षणिक वर्ष", "शैक्षणिक वर्ष") }),
      f("household", {
        id: "category", type: "select", required: false, sensitive: true, profileKey: "category", docType: "caste_certificate", label: L("Social category (optional)", "सामाजिक श्रेणी (वैकल्पिक)", "सामाजिक प्रवर्ग (ऐच्छिक)"),
        help: L("Needed only for category-based benefits. Used only to check scheme rules. You may leave it blank.", "केवल श्रेणी-आधारित लाभ के लिए। केवल योजना नियम जाँचने के लिए। चाहें तो खाली छोड़ें।", "फक्त प्रवर्गावर आधारित लाभांसाठी. फक्त योजनेचे नियम तपासण्यासाठी. हवे असल्यास रिकामे ठेवा."),
        options: [opt("general", "General", "सामान्य", "सर्वसाधारण"), opt("obc", "OBC", "ओबीसी", "ओबीसी"), opt("sc", "SC", "अनुसूचित जाति", "अनुसूचित जाती"), opt("st", "ST", "अनुसूचित जनजाति", "अनुसूचित जमाती"), opt("other", "Other", "अन्य", "इतर")],
      }),
      householdIncome,
      ...COMMON_TAIL,
    ],
  },
  farmer: {
    id: "farmer", version: 1,
    title: L("Farmer benefit application", "किसान लाभ आवेदन", "शेतकरी लाभ अर्ज"),
    recipientAuthority: L("Village revenue / agriculture department nodal officer (as listed by the scheme)", "ग्राम राजस्व / कृषि विभाग नोडल अधिकारी (योजना के अनुसार)", "ग्राम महसूल / कृषी विभाग नोडल अधिकारी (योजनेनुसार)"),
    sections: [SEC.personal, SEC.contact, SEC.land, SEC.household, SEC.bank, SEC.declaration],
    fields: [
      ...COMMON_HEAD,
      f("land", {
        id: "landStatus", type: "select", required: true, profileKey: "landStatus", label: L("Land holding", "भूमि स्वामित्व", "जमीन धारणा"),
        options: [opt("owner", "Own land", "अपनी भूमि", "स्वतःची जमीन"), opt("joint", "Joint ownership", "संयुक्त स्वामित्व", "संयुक्त मालकी"), opt("tenant", "Tenant / lease", "बटाईदार / पट्टा", "भाडेकरू / कुळ"), opt("landless", "No land", "भूमिहीन", "जमीन नाही")],
      }),
      f("land", { id: "landholdingHa", type: "number", required: true, profileKey: "landholdingHa", min: 0, max: 1000, showIf: { field: "landStatus", in: ["owner", "joint", "tenant"] }, label: L("Land area (hectares)", "भूमि क्षेत्र (हेक्टेयर)", "जमिनीचे क्षेत्र (हेक्टर)") }),
      f("land", { id: "surveyNumber", type: "text", required: true, docType: "land_record", showIf: { field: "landStatus", in: ["owner", "joint"] }, label: L("Survey / Gat number (7/12)", "सर्वे / गट क्रमांक (7/12)", "सर्वे / गट क्रमांक (7/12)"), help: L("From your 7/12 extract.", "आपके 7/12 उतारे से।", "तुमच्या 7/12 उताऱ्यावरून.") }),
      f("household", { id: "paysIncomeTax", type: "radio", required: true, profileKey: "paysIncomeTax", label: L("Does anyone in the family pay income tax?", "क्या परिवार में कोई आयकर देता है?", "कुटुंबात कोणी आयकर भरतो का?"), options: [opt("yes", "Yes", "हाँ", "होय"), opt("no", "No", "नहीं", "नाही")] }),
      ...COMMON_TAIL,
    ],
  },
  generic: {
    id: "generic", version: 1,
    title: L("Scheme application", "योजना आवेदन", "योजना अर्ज"),
    recipientAuthority: L("Implementing department of the scheme (as listed by the scheme)", "योजना का कार्यान्वयन विभाग (योजना के अनुसार)", "योजनेचा अंमलबजावणी विभाग (योजनेनुसार)"),
    sections: [SEC.personal, SEC.contact, SEC.household, SEC.bank, SEC.declaration],
    fields: [...COMMON_HEAD, maritalStatus, householdSize, householdIncome, isBpl, ...COMMON_TAIL],
  },
};

export function getFormSchema(templateId: string): FormSchema {
  return FORM_SCHEMAS[templateId] ?? FORM_SCHEMAS.generic;
}
