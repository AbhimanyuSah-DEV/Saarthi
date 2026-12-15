import type { DocType, LocalText } from "@/lib/types";

/**
 * Document type catalogue: labels, how to obtain it, and the (candidate) official acquisition portal.
 * URLs are official entry points; confirm exact service pages during source review.
 */
export interface DocCatalogEntry {
  label: LocalText;
  howToGet: LocalText;
  officialUrl?: string;
  /** physical centre hint (no invented addresses) */
  centre?: LocalText;
  /** identity/bank numbers are masked in the UI */
  masked?: boolean;
  /** typical extraction field keys, used by the mock extractor */
  fields: string[];
}

export const DOC_CATALOG: Record<DocType, DocCatalogEntry> = {
  aadhaar: {
    label: { en: "Aadhaar card", hi: "आधार कार्ड", mr: "आधार कार्ड" },
    howToGet: { en: "Download e-Aadhaar from the UIDAI website or visit an Aadhaar Seva Kendra.", hi: "UIDAI वेबसाइट से ई-आधार डाउनलोड करें या आधार सेवा केंद्र जाएँ।", mr: "UIDAI संकेतस्थळावरून ई-आधार डाउनलोड करा किंवा आधार सेवा केंद्रात जा." },
    officialUrl: "https://uidai.gov.in/", masked: true, fields: ["fullName", "dob", "idNumber", "address"],
  },
  age_proof: {
    label: { en: "Age / date-of-birth proof", hi: "आयु / जन्म तिथि प्रमाण", mr: "वय / जन्मतारीख पुरावा" },
    howToGet: { en: "Birth certificate, school leaving certificate or any government-issued document showing date of birth.", hi: "जन्म प्रमाणपत्र, स्कूल छोड़ने का प्रमाणपत्र या जन्म तिथि वाला कोई सरकारी दस्तावेज़।", mr: "जन्म दाखला, शाळा सोडल्याचा दाखला किंवा जन्मतारीख असलेले शासकीय कागदपत्र." },
    fields: ["fullName", "dob"],
  },
  address_proof: {
    label: { en: "Address proof", hi: "पते का प्रमाण", mr: "पत्त्याचा पुरावा" },
    howToGet: { en: "Ration card, electricity bill, voter ID, or Aadhaar with current address.", hi: "राशन कार्ड, बिजली बिल, मतदाता पहचान पत्र या वर्तमान पते वाला आधार।", mr: "रेशन कार्ड, वीज बिल, मतदार ओळखपत्र किंवा सध्याच्या पत्त्याचे आधार." },
    fields: ["fullName", "address"],
  },
  income_certificate: {
    label: { en: "Income certificate", hi: "आय प्रमाणपत्र", mr: "उत्पन्नाचा दाखला" },
    howToGet: { en: "Apply for an income certificate on the Aaple Sarkar portal or at your tehsil office.", hi: "आपले सरकार पोर्टल या तहसील कार्यालय में आय प्रमाणपत्र के लिए आवेदन करें।", mr: "आपले सरकार पोर्टलवर किंवा तहसील कार्यालयात उत्पन्नाच्या दाखल्यासाठी अर्ज करा." },
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/", centre: { en: "Tehsil office / Setu Suvidha Kendra", hi: "तहसील कार्यालय / सेतु सुविधा केंद्र", mr: "तहसील कार्यालय / सेतू सुविधा केंद्र" },
    fields: ["fullName", "annualIncome", "issueDate", "validTill"],
  },
  bank_passbook: {
    label: { en: "Bank passbook", hi: "बैंक पासबुक", mr: "बँक पासबुक" },
    howToGet: { en: "First page of your passbook or a cancelled cheque showing account number and IFSC.", hi: "पासबुक का पहला पन्ना या खाता संख्या और IFSC वाला रद्द चेक।", mr: "पासबुकचे पहिले पान किंवा खाते क्रमांक व IFSC असलेला रद्द धनादेश." },
    masked: true, fields: ["fullName", "accountNumber", "ifsc"],
  },
  caste_certificate: {
    label: { en: "Caste certificate", hi: "जाति प्रमाणपत्र", mr: "जात प्रमाणपत्र" },
    howToGet: { en: "Apply on the Aaple Sarkar portal; needed only for category-based schemes.", hi: "आपले सरकार पोर्टल पर आवेदन करें; केवल श्रेणी-आधारित योजनाओं के लिए आवश्यक।", mr: "आपले सरकार पोर्टलवर अर्ज करा; फक्त प्रवर्गाधारित योजनांसाठी आवश्यक." },
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/", fields: ["fullName", "category", "issueDate"],
  },
  disability_certificate: {
    label: { en: "Disability certificate", hi: "दिव्यांगता प्रमाणपत्र", mr: "दिव्यांग प्रमाणपत्र" },
    howToGet: { en: "Issued by a government medical board; apply through the UDID portal.", hi: "सरकारी चिकित्सा बोर्ड द्वारा जारी; UDID पोर्टल से आवेदन करें।", mr: "शासकीय वैद्यकीय मंडळाकडून; UDID पोर्टलद्वारे अर्ज करा." },
    officialUrl: "https://www.swavlambancard.gov.in/", fields: ["fullName", "disabilityPercent", "issueDate"],
  },
  land_record: {
    label: { en: "Land record (7/12 extract)", hi: "भूमि अभिलेख (7/12 उतारा)", mr: "जमीन अभिलेख (७/१२ उतारा)" },
    howToGet: { en: "Download your 7/12 and 8A extract from the Maharashtra land records portal.", hi: "महाराष्ट्र भूमि अभिलेख पोर्टल से 7/12 और 8A उतारा डाउनलोड करें।", mr: "महाराष्ट्र भूमी अभिलेख पोर्टलवरून ७/१२ व ८अ उतारा डाउनलोड करा." },
    officialUrl: "https://bhulekh.mahabhumi.gov.in/", fields: ["fullName", "surveyNumber", "area"],
  },
  ration_card: {
    label: { en: "Ration card", hi: "राशन कार्ड", mr: "रेशन कार्ड" },
    howToGet: { en: "Issued by the food & civil supplies department; check status on the state portal.", hi: "खाद्य एवं नागरिक आपूर्ति विभाग द्वारा जारी; राज्य पोर्टल पर स्थिति देखें।", mr: "अन्न व नागरी पुरवठा विभागाकडून; राज्य पोर्टलवर स्थिती पहा." },
    officialUrl: "https://rcms.mahafood.gov.in/", fields: ["fullName", "cardNumber", "cardType"],
  },
  bpl_card: {
    label: { en: "BPL card / priority household proof", hi: "बीपीएल कार्ड / प्राथमिकता परिवार प्रमाण", mr: "बीपीएल कार्ड / प्राधान्य कुटुंब पुरावा" },
    howToGet: { en: "From your gram panchayat / municipal office or ration card category.", hi: "ग्राम पंचायत / नगर कार्यालय या राशन कार्ड श्रेणी से।", mr: "ग्रामपंचायत / नगरपालिका कार्यालयातून किंवा रेशन कार्ड प्रवर्गातून." },
    fields: ["fullName", "cardNumber"],
  },
  photo: {
    label: { en: "Passport-size photograph", hi: "पासपोर्ट आकार की फ़ोटो", mr: "पासपोर्ट आकाराचा फोटो" },
    howToGet: { en: "A recent colour photograph with a plain background.", hi: "सादे पृष्ठभूमि वाली हाल की रंगीन फ़ोटो।", mr: "साध्या पार्श्वभूमीचा अलीकडील रंगीत फोटो." },
    fields: [],
  },
  marksheet: {
    label: { en: "Previous marksheet", hi: "पिछली अंकतालिका", mr: "मागील गुणपत्रिका" },
    howToGet: { en: "From your school / college or board website.", hi: "अपने स्कूल / कॉलेज या बोर्ड की वेबसाइट से।", mr: "तुमच्या शाळा / महाविद्यालय किंवा मंडळाच्या संकेतस्थळावरून." },
    fields: ["fullName", "percentage", "year"],
  },
  admission_proof: {
    label: { en: "Admission / bonafide proof", hi: "प्रवेश / बोनाफाइड प्रमाण", mr: "प्रवेश / बोनाफाईड पुरावा" },
    howToGet: { en: "Bonafide certificate or fee receipt from your institution.", hi: "संस्था से बोनाफाइड प्रमाणपत्र या फीस रसीद।", mr: "संस्थेकडून बोनाफाईड प्रमाणपत्र किंवा फी पावती." },
    fields: ["fullName", "institution", "course"],
  },
  domicile: {
    label: { en: "Domicile certificate", hi: "अधिवास प्रमाणपत्र", mr: "अधिवास प्रमाणपत्र" },
    howToGet: { en: "Apply on the Aaple Sarkar portal or at the tehsil office.", hi: "आपले सरकार पोर्टल या तहसील कार्यालय में आवेदन करें।", mr: "आपले सरकार पोर्टल किंवा तहसील कार्यालयात अर्ज करा." },
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/", fields: ["fullName", "address"],
  },
  death_certificate: {
    label: { en: "Husband's death certificate", hi: "पति का मृत्यु प्रमाणपत्र", mr: "पतीचा मृत्यू दाखला" },
    howToGet: { en: "From the local registrar of births & deaths.", hi: "स्थानीय जन्म-मृत्यु रजिस्ट्रार से।", mr: "स्थानिक जन्म-मृत्यू निबंधकाकडून." },
    fields: ["fullName", "issueDate"],
  },
  birth_certificate: {
    label: { en: "Birth certificate", hi: "जन्म प्रमाणपत्र", mr: "जन्म दाखला" },
    howToGet: { en: "From the local registrar of births & deaths.", hi: "स्थानीय जन्म-मृत्यु रजिस्ट्रार से।", mr: "स्थानिक जन्म-मृत्यू निबंधकाकडून." },
    fields: ["fullName", "dob"],
  },
  other: {
    label: { en: "Other document", hi: "अन्य दस्तावेज़", mr: "इतर कागदपत्र" },
    howToGet: { en: "Any additional supporting document.", hi: "कोई भी अतिरिक्त सहायक दस्तावेज़।", mr: "कोणतेही अतिरिक्त पुरावे." },
    fields: [],
  },
};

/** Types offered in the "common documents" list of the bulk upload screen (Reference A). */
export const COMMON_DOC_TYPES: DocType[] = [
  "aadhaar", "address_proof", "income_certificate", "bank_passbook", "caste_certificate", "disability_certificate", "other",
];
