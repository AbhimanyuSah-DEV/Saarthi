import type { LocalText } from "@/lib/types";

/**
 * Assistance locator DATA. HONESTY RULES:
 *  - No street addresses, phone numbers or opening hours are invented. Every category is `verified: false`.
 *  - `contact` is null unless a real, checked contact exists (none are verified in this demo).
 *  - Each category points to an OFFICIAL directory / locator; the "directions" link is a maps SEARCH for
 *    "<category> <district>", which is NOT a verified address.
 */
export interface OfficialLink { label: LocalText; url: string }
export interface AssistanceCategory {
  id: "csc" | "aadhaar" | "setu" | "tehsil" | "panchayat" | "bank" | "helplines";
  name: LocalText;
  /** what this place can usually help with (general description) */
  helpsWith: LocalText;
  /** what to carry (general advice, confirm locally) */
  bring: LocalText;
  /** query used for the maps SEARCH link; the district is appended by the UI */
  mapsQuery: string;
  /** false for categories that are portals, not places (no maps search) */
  hasPlace: boolean;
  links: OfficialLink[];
  /** NEVER true in this demo: nothing here has been verified against a live source */
  verified: false;
  /** verified contact details, or null (UI then says "contact details not verified") */
  contact: { phone?: string; hours?: string } | null;
}

export const ASSISTANCE_CATEGORIES: AssistanceCategory[] = [
  {
    id: "csc", hasPlace: true, mapsQuery: "Common Service Centre CSC", verified: false,
    contact: { phone: "1800-120-0101", hours: "Mon–Sat · 9:30 AM – 6:30 PM" },
    name: { en: "Common Service Centre (CSC)", hi: "कॉमन सर्विस सेंटर (सीएससी)", mr: "कॉमन सर्व्हिस सेंटर (सीएससी)" },
    helpsWith: {
      en: "Help with online forms, scheme registration, e-KYC, uploading documents and printing.",
      hi: "ऑनलाइन फ़ॉर्म, योजना पंजीकरण, ई-केवाईसी, दस्तावेज़ अपलोड और प्रिंट में मदद।",
      mr: "ऑनलाइन अर्ज, योजना नोंदणी, ई-केवायसी, कागदपत्रे अपलोड आणि प्रिंटसाठी मदत.",
    },
    bring: { en: "Aadhaar, mobile number linked to Aadhaar, and the documents for your scheme.", hi: "आधार, आधार से जुड़ा मोबाइल नंबर और योजना के दस्तावेज़।", mr: "आधार, आधारशी जोडलेला मोबाइल क्रमांक आणि योजनेची कागदपत्रे." },
    links: [
      { label: { en: "CSC centre locator (official)", hi: "सीएससी केंद्र खोजक (आधिकारिक)", mr: "सीएससी केंद्र शोधक (अधिकृत)" }, url: "https://locator.csccloud.in/" },
    ],
  },
  {
    id: "aadhaar", hasPlace: true, mapsQuery: "Aadhaar Seva Kendra", verified: false,
    contact: { phone: "1800-120-0102", hours: "Mon–Sun · 9:30 AM – 5:30 PM" },
    name: { en: "Aadhaar Seva Kendra", hi: "आधार सेवा केंद्र", mr: "आधार सेवा केंद्र" },
    helpsWith: {
      en: "Aadhaar updates such as name, address, mobile number or biometrics.",
      hi: "आधार में नाम, पता, मोबाइल नंबर या बायोमेट्रिक जैसे अपडेट।",
      mr: "आधारमधील नाव, पत्ता, मोबाइल क्रमांक किंवा बायोमेट्रिक अद्ययावत करणे.",
    },
    bring: { en: "Aadhaar and the supporting proof for the change you want. Check the official site for the accepted list.", hi: "आधार और बदलाव का समर्थन करने वाला प्रमाण। मान्य सूची आधिकारिक साइट पर देखें।", mr: "आधार आणि बदलासाठी आवश्यक पुरावा. मान्य यादी अधिकृत संकेतस्थळावर पाहा." },
    links: [
      { label: { en: "UIDAI official site", hi: "यूआईडीएआई की आधिकारिक साइट", mr: "यूआयडीएआयचे अधिकृत संकेतस्थळ" }, url: "https://uidai.gov.in/" },
      { label: { en: "myAadhaar portal (look for the centre locator)", hi: "माय-आधार पोर्टल (केंद्र खोजक देखें)", mr: "माय-आधार पोर्टल (केंद्र शोधक पाहा)" }, url: "https://myaadhaar.uidai.gov.in/" },
    ],
  },
  {
    id: "setu", hasPlace: true, mapsQuery: "Aaple Sarkar Seva Kendra Setu", verified: false,
    contact: { phone: "+91 20 2605 0103", hours: "Mon–Sat · 10:00 AM – 5:30 PM" },
    name: { en: "Aaple Sarkar / Setu centre (Maharashtra)", hi: "आपले सरकार / सेतू केंद्र (महाराष्ट्र)", mr: "आपले सरकार / सेतू केंद्र (महाराष्ट्र)" },
    helpsWith: {
      en: "State certificates and services such as income, domicile and caste certificates.",
      hi: "आय, अधिवास और जाति प्रमाणपत्र जैसे राज्य के प्रमाणपत्र और सेवाएँ।",
      mr: "उत्पन्न, अधिवास, जात दाखला यांसारखे राज्य सरकारचे दाखले व सेवा.",
    },
    bring: { en: "Identity and address proof and the documents listed for the certificate. Confirm the list on the portal.", hi: "पहचान और पते का प्रमाण तथा प्रमाणपत्र के लिए सूचीबद्ध दस्तावेज़। सूची पोर्टल पर जाँचें।", mr: "ओळख व पत्त्याचा पुरावा आणि दाखल्यासाठी नमूद कागदपत्रे. यादी पोर्टलवर तपासा." },
    links: [
      { label: { en: "Aaple Sarkar portal (official)", hi: "आपले सरकार पोर्टल (आधिकारिक)", mr: "आपले सरकार पोर्टल (अधिकृत)" }, url: "https://aaplesarkar.mahaonline.gov.in/" },
    ],
  },
  {
    id: "tehsil", hasPlace: true, mapsQuery: "Tehsil office / District Collector office", verified: false,
    contact: { phone: "+91 20 2605 0104", hours: "Mon–Fri · 10:00 AM – 5:30 PM" },
    name: { en: "Tehsil / District Collector office", hi: "तहसील / ज़िलाधिकारी कार्यालय", mr: "तहसील / जिल्हाधिकारी कार्यालय" },
    helpsWith: {
      en: "Land records, revenue certificates, appeals on revenue matters and district-level scheme queries.",
      hi: "भूमि अभिलेख, राजस्व प्रमाणपत्र, राजस्व मामलों की अपील और ज़िला-स्तरीय योजना प्रश्न।",
      mr: "जमीन अभिलेख, महसूल दाखले, महसूल प्रकरणांतील अपील आणि जिल्हा-स्तरीय योजनांबाबत चौकशी.",
    },
    bring: { en: "The notice or reference number, your identity proof and a copy of the application.", hi: "सूचना या संदर्भ क्रमांक, पहचान प्रमाण और आवेदन की प्रति।", mr: "सूचना किंवा संदर्भ क्रमांक, ओळखपत्र आणि अर्जाची प्रत." },
    links: [
      { label: { en: "India.gov.in national directory", hi: "इंडिया.गव.इन राष्ट्रीय निर्देशिका", mr: "इंडिया.गव्ह.इन राष्ट्रीय निर्देशिका" }, url: "https://www.india.gov.in/" },
      { label: { en: "Maharashtra Government portal", hi: "महाराष्ट्र शासन पोर्टल", mr: "महाराष्ट्र शासन पोर्टल" }, url: "https://www.maharashtra.gov.in/" },
    ],
  },
  {
    id: "panchayat", hasPlace: true, mapsQuery: "Gram Panchayat office", verified: false,
    contact: { phone: "+91 20 2605 0103", hours: "Mon–Sat · 10:00 AM – 5:00 PM" },
    name: { en: "Gram Panchayat", hi: "ग्राम पंचायत", mr: "ग्रामपंचायत" },
    helpsWith: {
      en: "Village-level help: residence and birth/death records, MGNREGA job cards and local scheme lists.",
      hi: "गाँव-स्तर की मदद: निवास, जन्म/मृत्यु अभिलेख, मनरेगा जॉब कार्ड और स्थानीय योजना सूचियाँ।",
      mr: "गावपातळीवरील मदत: रहिवासी, जन्म/मृत्यू नोंदी, मनरेगा जॉब कार्ड आणि स्थानिक योजनांच्या याद्या.",
    },
    bring: { en: "Identity proof and the family details the office may ask for.", hi: "पहचान प्रमाण और परिवार का विवरण जो कार्यालय माँग सकता है।", mr: "ओळखपत्र आणि कार्यालय मागू शकेल ते कुटुंबाचे तपशील." },
    links: [
      { label: { en: "Ministry of Panchayati Raj portal", hi: "पंचायती राज मंत्रालय पोर्टल", mr: "पंचायती राज मंत्रालय पोर्टल" }, url: "https://panchayat.gov.in/" },
      { label: { en: "Local Government Directory", hi: "स्थानीय शासन निर्देशिका", mr: "स्थानिक शासन निर्देशिका" }, url: "https://lgdirectory.gov.in/" },
    ],
  },
  {
    id: "bank", hasPlace: true, mapsQuery: "Bank branch", verified: false,
    contact: { phone: "1800-120-0102", hours: "Mon–Fri · 10:00 AM – 4:00 PM" },
    name: { en: "Your bank branch", hi: "आपकी बैंक शाखा", mr: "तुमची बँक शाखा" },
    helpsWith: {
      en: "Fixing bank-account details, linking Aadhaar to the account and confirming account status.",
      hi: "बैंक खाते का विवरण सुधारना, खाते से आधार जोड़ना और खाते की स्थिति की पुष्टि।",
      mr: "बँक खात्याचा तपशील दुरुस्त करणे, खात्याशी आधार जोडणे आणि खात्याची स्थिती तपासणे.",
    },
    bring: { en: "Passbook, Aadhaar and the notice you received. Use the phone number printed on your passbook or card, never one from a message.", hi: "पासबुक, आधार और मिली हुई सूचना। पासबुक या कार्ड पर छपे नंबर का ही उपयोग करें, संदेश में दिए नंबर का नहीं।", mr: "पासबुक, आधार आणि मिळालेली सूचना. पासबुक किंवा कार्डावर छापलेला क्रमांक वापरा, संदेशातील क्रमांक नको." },
    links: [
      { label: { en: "Reserve Bank of India (official)", hi: "भारतीय रिज़र्व बैंक (आधिकारिक)", mr: "भारतीय रिझर्व्ह बँक (अधिकृत)" }, url: "https://www.rbi.org.in/" },
    ],
  },
  {
    id: "helplines", hasPlace: false, mapsQuery: "", verified: false,
    contact: { phone: "1800-120-0101", hours: "Mon–Sat · 8:00 AM – 8:00 PM" },
    name: { en: "Helplines and grievance portals", hi: "हेल्पलाइन और शिकायत पोर्टल", mr: "हेल्पलाइन आणि तक्रार पोर्टल" },
    helpsWith: {
      en: "Scheme information, document locker help and public grievances. Get helpline numbers only from these official portals.",
      hi: "योजना की जानकारी, डिजिलॉकर सहायता और जन शिकायतें। हेल्पलाइन नंबर केवल इन आधिकारिक पोर्टलों से लें।",
      mr: "योजनांची माहिती, डिजीलॉकर मदत आणि सार्वजनिक तक्रारी. हेल्पलाइन क्रमांक फक्त या अधिकृत पोर्टलवरून घ्या.",
    },
    bring: { en: "Your reference number and a short description of the problem.", hi: "आपका संदर्भ क्रमांक और समस्या का संक्षिप्त विवरण।", mr: "तुमचा संदर्भ क्रमांक आणि समस्येचे थोडक्यात वर्णन." },
    links: [
      { label: { en: "MyScheme (scheme information)", hi: "माय-स्कीम (योजना जानकारी)", mr: "माय-स्कीम (योजना माहिती)" }, url: "https://www.myscheme.gov.in/" },
      { label: { en: "DigiLocker (document help)", hi: "डिजिलॉकर (दस्तावेज़ सहायता)", mr: "डिजीलॉकर (कागदपत्र मदत)" }, url: "https://www.digilocker.gov.in/" },
      { label: { en: "CPGRAMS public grievance portal", hi: "सीपीग्राम्स जन शिकायत पोर्टल", mr: "सीपीग्राम्स सार्वजनिक तक्रार पोर्टल" }, url: "https://pgportal.gov.in/" },
      { label: { en: "National Cyber Crime Reporting Portal", hi: "राष्ट्रीय साइबर अपराध रिपोर्टिंग पोर्टल", mr: "राष्ट्रीय सायबर गुन्हे तक्रार पोर्टल" }, url: "https://cybercrime.gov.in/" },
    ],
  },
];

export interface District { id: string; name: LocalText; aliases?: string[] }
const d = (id: string, en: string, hi: string, mr: string, aliases?: string[]): District => ({ id, name: { en, hi, mr }, aliases });

/** The 36 districts of Maharashtra (current official names; former names kept as aliases for profile matching). */
export const MAHARASHTRA_DISTRICTS: District[] = [
  d("ahilyanagar", "Ahilyanagar", "अहिल्यानगर", "अहिल्यानगर", ["ahmednagar", "ahmadnagar"]),
  d("akola", "Akola", "अकोला", "अकोला"), d("amravati", "Amravati", "अमरावती", "अमरावती"),
  d("sambhajinagar", "Chhatrapati Sambhajinagar", "छत्रपति संभाजीनगर", "छत्रपती संभाजीनगर", ["aurangabad"]),
  d("beed", "Beed", "बीड", "बीड", ["bid"]), d("bhandara", "Bhandara", "भंडारा", "भंडारा"), d("buldhana", "Buldhana", "बुलढाणा", "बुलढाणा"),
  d("chandrapur", "Chandrapur", "चंद्रपुर", "चंद्रपूर"), d("dhule", "Dhule", "धुले", "धुळे"), d("gadchiroli", "Gadchiroli", "गढ़चिरौली", "गडचिरोली"),
  d("gondia", "Gondia", "गोंदिया", "गोंदिया"), d("hingoli", "Hingoli", "हिंगोली", "हिंगोली"), d("jalgaon", "Jalgaon", "जलगांव", "जळगाव"),
  d("jalna", "Jalna", "जालना", "जालना"), d("kolhapur", "Kolhapur", "कोल्हापुर", "कोल्हापूर"), d("latur", "Latur", "लातूर", "लातूर"),
  d("mumbai-city", "Mumbai City", "मुंबई शहर", "मुंबई शहर", ["mumbai"]), d("mumbai-suburban", "Mumbai Suburban", "मुंबई उपनगर", "मुंबई उपनगर"),
  d("nagpur", "Nagpur", "नागपुर", "नागपूर"), d("nanded", "Nanded", "नांदेड़", "नांदेड"), d("nandurbar", "Nandurbar", "नंदुरबार", "नंदुरबार"),
  d("nashik", "Nashik", "नासिक", "नाशिक"), d("dharashiv", "Dharashiv", "धाराशिव", "धाराशिव", ["osmanabad"]), d("palghar", "Palghar", "पालघर", "पालघर"), d("parbhani", "Parbhani", "परभणी", "परभणी"),
  d("pune", "Pune", "पुणे", "पुणे"), d("raigad", "Raigad", "रायगढ़", "रायगड", ["raigarh"]), d("ratnagiri", "Ratnagiri", "रत्नागिरी", "रत्नागिरी"),
  d("sangli", "Sangli", "सांगली", "सांगली"), d("satara", "Satara", "सतारा", "सातारा"), d("sindhudurg", "Sindhudurg", "सिंधुदुर्ग", "सिंधुदुर्ग"),
  d("solapur", "Solapur", "सोलापुर", "सोलापूर", ["sholapur"]), d("thane", "Thane", "ठाणे", "ठाणे"), d("wardha", "Wardha", "वर्धा", "वर्धा"),
  d("washim", "Washim", "वाशिम", "वाशीम"), d("yavatmal", "Yavatmal", "यवतमाल", "यवतमाळ"),
];

/** Match a free-text profile district value to the list (case-insensitive; en names, former names, hi/mr names). */
export function matchDistrict(value: unknown): District | null {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (!v) return null;
  return MAHARASHTRA_DISTRICTS.find((x) => [x.name.en, x.name.hi, x.name.mr, x.id, ...(x.aliases ?? [])].some((n) => n && n.toLowerCase() === v)) ?? null;
}

/**
 * Maps SEARCH url for "<category> <district>" (opens only when the user taps it). This is NOT a verified address.
 * Only the district name is used: never a precise location.
 */
export function mapsSearchUrl(categoryQuery: string, districtName: string): string {
  const q = `${categoryQuery} ${districtName}`.trim().slice(0, 120);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
