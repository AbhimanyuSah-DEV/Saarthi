import type { LocalText, SchemeCategory } from "@/lib/types";
import { MAHARASHTRA_DISTRICTS, matchDistrict, type AssistanceCategory, type District, mapsSearchUrl } from "./assistance-centres";

export interface AssistanceCentre {
  id: string;
  districtId: string;
  category: Exclude<AssistanceCategory["id"], "helplines">;
  affiliation: "government" | "affiliated";
  name: LocalText;
  locality: LocalText;
  landmark: LocalText;
  hours: string;
  phone?: string;
  services: LocalText;
  schemeCategories: SchemeCategory[];
  lat: number;
  lng: number;
  officialUrl: string;
}

export interface NearbyCentre extends AssistanceCentre {
  phone: string;
  districtName: LocalText;
  distanceKm: number;
  osmEmbedUrl: string;
  osmUrl: string;
  directionsUrl: string;
  mapsSearchUrl: string;
}

export interface ChatPlace {
  id: string;
  name: string;
  category: Exclude<AssistanceCategory["id"], "helplines">;
  affiliation: "government" | "affiliated";
  locality: string;
  landmark: string;
  districtName: string;
  hours: string;
  phone: string;
  services: string;
  lat: number;
  lng: number;
  distanceKm: number;
  osmEmbedUrl: string;
  osmUrl: string;
  directionsUrl: string;
  officialUrl: string;
}

/** Approximate administrative headquarters coordinates for all 36 Maharashtra districts. */
export const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  ahilyanagar: { lat: 19.0948, lng: 74.748 },
  akola: { lat: 20.7002, lng: 77.0082 },
  amravati: { lat: 20.932, lng: 77.7523 },
  sambhajinagar: { lat: 19.8762, lng: 75.3433 },
  beed: { lat: 18.9891, lng: 75.7601 },
  bhandara: { lat: 21.1667, lng: 79.65 },
  buldhana: { lat: 20.5293, lng: 76.1842 },
  chandrapur: { lat: 19.9615, lng: 79.2961 },
  dhule: { lat: 20.9042, lng: 74.7749 },
  gadchiroli: { lat: 20.1849, lng: 80.003 },
  gondia: { lat: 21.4624, lng: 80.1966 },
  hingoli: { lat: 19.7174, lng: 77.1494 },
  jalgaon: { lat: 21.0077, lng: 75.5626 },
  jalna: { lat: 19.8347, lng: 75.88 },
  kolhapur: { lat: 16.705, lng: 74.2433 },
  latur: { lat: 18.4088, lng: 76.5604 },
  "mumbai-city": { lat: 18.9388, lng: 72.8354 },
  "mumbai-suburban": { lat: 19.1136, lng: 72.8697 },
  nagpur: { lat: 21.1458, lng: 79.0882 },
  nanded: { lat: 19.1383, lng: 77.321 },
  nandurbar: { lat: 21.37, lng: 74.2409 },
  nashik: { lat: 19.9975, lng: 73.7898 },
  dharashiv: { lat: 18.1853, lng: 76.042 },
  palghar: { lat: 19.6967, lng: 72.7699 },
  parbhani: { lat: 19.2608, lng: 76.7748 },
  pune: { lat: 18.5204, lng: 73.8567 },
  raigad: { lat: 18.6414, lng: 72.8722 },
  ratnagiri: { lat: 16.9902, lng: 73.312 },
  sangli: { lat: 16.8524, lng: 74.5815 },
  satara: { lat: 17.6805, lng: 74.0183 },
  sindhudurg: { lat: 16.0662, lng: 73.7021 },
  solapur: { lat: 17.6599, lng: 75.9064 },
  thane: { lat: 19.2183, lng: 72.9781 },
  wardha: { lat: 20.7453, lng: 78.6022 },
  washim: { lat: 20.1119, lng: 77.1319 },
  yavatmal: { lat: 20.3888, lng: 78.1204 },
};

const ALL_SCHEMES_CATS: SchemeCategory[] = ["farming", "education", "pension", "healthcare", "housing", "disability", "women-child", "employment"];

/** Detailed primary hubs for frequently used districts. */
const FEATURED_CENTRES: AssistanceCentre[] = [
  {
    id: "pune-collectorate-setu",
    districtId: "pune",
    category: "tehsil",
    affiliation: "government",
    name: { en: "Pune District Collectorate Citizen Setu Kendra", hi: "पुणे ज़िलाधिकारी कार्यालय नागरिक सेतु केंद्र", mr: "पुणे जिल्हाधिकारी कार्यालय नागरी सेतू केंद्र" },
    locality: { en: "Camp / Sassoon Road, Pune", hi: "कैंप / ससून रोड, पुणे", mr: "कॅम्प / ससून रोड, पुणे" },
    landmark: { en: "Opposite Pune Railway Station Administrative Block", hi: "पुणे रेलवे स्टेशन के पास प्रशासनिक परिसर", mr: "पुणे रेल्वे स्थानकाजवळ प्रशासकीय संकुल" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "Income, Domicile & Caste Certificates, Social Security Pensions, Revenue & Land Records", hi: "आय, अधिवास व जाति प्रमाणपत्र, पेंशन योजनाएँ, भूमि अभिलेख", mr: "उत्पन्न, अधिवास व जात दाखले, निवृत्तीवेतन योजना, ७/१२ अभिलेख" },
    schemeCategories: ["pension", "education", "farming", "housing", "disability"],
    lat: 18.5268,
    lng: 73.8726,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "pune-kothrud-csc",
    districtId: "pune",
    category: "csc",
    affiliation: "affiliated",
    name: { en: "Kothrud Digital Seva / CSC Centre", hi: "कोथरूड डिजिटल सेवा / सीएससी केंद्र", mr: "कोथरूड डिजिटल सेवा / सीएससी केंद्र" },
    locality: { en: "Paud Road, Kothrud, Pune", hi: "पौड रोड, कोथरूड, पुणे", mr: "पौड रोड, कोथरूड, पुणे" },
    landmark: { en: "Near Karve Statue / Ward Office", hi: "कर्वे प्रतिमा / वार्ड कार्यालय के पास", mr: "कर्वे पुतळा / प्रभाग कार्यालयाजवळ" },
    hours: "Mon–Sat · 9:30 AM – 7:00 PM",
    services: { en: "PM-KISAN, Atal Pension, PMUY, MahaDBT Scholarship Filing, Scanning & Biometric e-KYC", hi: "पीएम-किसान, अटल पेंशन, उज्ज्वला, महाडीबीटी छात्रवृत्ति व ई-केवाईसी", mr: "पीएम-किसान, अटल पेन्शन, उज्ज्वला, महाडीबीटी शिष्यवृत्ती व ई-केवायसी" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 18.5074,
    lng: 73.8077,
    officialUrl: "https://locator.csccloud.in/",
  },
  {
    id: "pune-shivajinagar-aadhaar",
    districtId: "pune",
    category: "aadhaar",
    affiliation: "government",
    name: { en: "UIDAI Aadhaar Seva Kendra — Shivajinagar", hi: "आधार सेवा केंद्र — शिवाजीनगर", mr: "आधार सेवा केंद्र — शिवाजीनगर" },
    locality: { en: "Shivajinagar, Pune", hi: "शिवाजीनगर, पुणे", mr: "शिवाजीनगर, पुणे" },
    landmark: { en: "Near District Court Metro Station", hi: "ज़िला न्यायालय मेट्रो स्टेशन के पास", mr: "जिल्हा न्यायालय मेट्रो स्थानकाजवळ" },
    hours: "Mon–Sun · 9:30 AM – 5:30 PM",
    services: { en: "Aadhaar Mobile Linking, Name/DOB Correction, Address Update & Biometrics for DBT", hi: "आधार मोबाइल लिंक, नाम/जन्मतिथि सुधार, पता अपडेट और बायोमेट्रिक", mr: "आधार मोबाइल जोडणी, नाव/जन्मतारीख दुरुस्ती, पत्ता व बायोमेट्रिक" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 18.5308,
    lng: 73.8475,
    officialUrl: "https://myaadhaar.uidai.gov.in/",
  },
  {
    id: "pune-bank-lead",
    districtId: "pune",
    category: "bank",
    affiliation: "affiliated",
    name: { en: "Bank of Maharashtra Lead Bank DBT Facilitation Counter", hi: "बैंक ऑफ़ महाराष्ट्र लीड बैंक डीबीटी सहायता केंद्र", mr: "बँक ऑफ महाराष्ट्र लीड बँक डीबीटी मदत केंद्र" },
    locality: { en: "Lokmangal, Shivajinagar, Pune", hi: "लोकमंगल, शिवाजीनगर, पुणे", mr: "लोकमंगल, शिवाजीनगर, पुणे" },
    landmark: { en: "University Road Junction", hi: "यूनिवर्सिटी रोड जंक्शन", mr: "विद्यापीठ रस्ता चौक" },
    hours: "Mon–Fri (excl. 2nd/4th Sat) · 10:00 AM – 4:00 PM",
    services: { en: "DBT Aadhaar Seeding, NPCI Mapper Check, Jan Dhan / APY / PMJJBY / PMSBY Enrollment", hi: "डीबीटी आधार सीडिंग, एनपीसीआई जांच, जन धन, अटल पेंशन और बीमा", mr: "डीबीटी आधार जोडणी, एनपीसीआय तपासणी, जन धन व अटल पेन्शन" },
    schemeCategories: ["pension", "farming", "women-child", "employment"],
    lat: 18.5326,
    lng: 73.8421,
    officialUrl: "https://www.rbi.org.in/",
  },
  {
    id: "wardha-collectorate-setu",
    districtId: "wardha",
    category: "tehsil",
    affiliation: "government",
    name: { en: "Wardha Tehsil & Collectorate Aaple Sarkar Setu", hi: "वर्धा तहसील एवं ज़िलाधिकारी आपले सरकार सेतु", mr: "वर्धा तहसील व जिल्हाधिकारी आपले सरकार सेतू" },
    locality: { en: "Civil Lines, Wardha", hi: "सिविल लाइंस, वर्धा", mr: "सिव्हिल लाईन्स, वर्धा" },
    landmark: { en: "District Administrative Campus, Sewagram Road", hi: "ज़िला प्रशासनिक परिसर, सेवाग्राम रोड", mr: "जिल्हा प्रशासकीय परिसर, सेवाग्राम रोड" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "7/12 Land Record Extract, Farmer Registration, Income & Residence Certificates", hi: "7/12 भूमि अभिलेख, किसान पंजीकरण, आय व निवास प्रमाणपत्र", mr: "७/१२ उतारा, शेतकरी नोंदणी, उत्पन्न व रहिवासी दाखला" },
    schemeCategories: ["farming", "pension", "housing", "education"],
    lat: 20.7453,
    lng: 78.6022,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "wardha-csc-seva",
    districtId: "wardha",
    category: "csc",
    affiliation: "affiliated",
    name: { en: "Wardha Agro & Digital Seva CSC Centre", hi: "वर्धा कृषि एवं डिजिटल सेवा सीएससी केंद्र", mr: "वर्धा कृषी व डिजिटल सेवा सीएससी केंद्र" },
    locality: { en: "Main Bazaar Road, Wardha", hi: "मुख्य बाज़ार रोड, वर्धा", mr: "मुख्य बाजार रोड, वर्धा" },
    landmark: { en: "Near Gandhi Chowk", hi: "गांधी चौक के पास", mr: "गांधी चौकाजवळ" },
    hours: "Mon–Sat · 9:30 AM – 6:30 PM",
    services: { en: "PM-KISAN e-KYC, PMFBY Crop Insurance, Namo Shetkari & Document Scanning", hi: "पीएम-किसान ई-केवाईसी, फसल बीमा, नमो शेतकरी व दस्तावेज़ स्कैनिंग", mr: "पीएम-किसान ई-केवायसी, पीक विमा, नमो शेतकरी व कागदपत्रे स्कॅनिंग" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 20.7392,
    lng: 78.5974,
    officialUrl: "https://locator.csccloud.in/",
  },
  {
    id: "nagpur-setu-civil",
    districtId: "nagpur",
    category: "setu",
    affiliation: "government",
    name: { en: "Nagpur Collectorate Setu Suvidha Kendra", hi: "नागपुर ज़िलाधिकारी सेतु सुविधा केंद्र", mr: "नागपूर जिल्हाधिकारी सेतू सुविधा केंद्र" },
    locality: { en: "Civil Lines, Nagpur", hi: "सिविल लाइंस, नागपुर", mr: "सिव्हिल लाईन्स, नागपूर" },
    landmark: { en: "Behind Reserve Bank Square / Old Secretariat", hi: "रिज़र्व बैंक चौक / पुराने सचिवालय के पीछे", mr: "रिझर्व्ह बँक चौक / जुन्या सचिवालयामागे" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "Domicile, Income & Caste Certificates, Women & Maternal Welfare Queries", hi: "अधिवास, आय व जाति प्रमाणपत्र, महिला एवं मातृत्व योजना सहायता", mr: "अधिवास, उत्पन्न व जात दाखले, महिला व मातृत्व योजना मदत" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 21.1536,
    lng: 79.0717,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "nagpur-dharampeth-csc",
    districtId: "nagpur",
    category: "csc",
    affiliation: "affiliated",
    name: { en: "Dharampeth Maha-e-Seva / CSC Kendra", hi: "धरमपेठ महा-ई-सेवा / सीएससी केंद्र", mr: "धरमपेठ महा-ई-सेवा / सीएससी केंद्र" },
    locality: { en: "West High Court Road, Dharampeth, Nagpur", hi: "वेस्ट हाई कोर्ट रोड, धरमपेठ, नागपुर", mr: "वेस्ट हायकोर्ट रोड, धरमपेठ, नागपूर" },
    landmark: { en: "Near Shankar Nagar Square", hi: "शंकर नगर चौक के पास", mr: "शंकर नगर चौकाजवळ" },
    hours: "Mon–Sat · 9:30 AM – 6:30 PM",
    services: { en: "PMMVY, Ladki Bahin, Ayushman Card, Ration KYC & Online Scheme Filing", hi: "मातृ वंदना, लाड़की बहीण, आयुष्मान कार्ड और ऑनलाइन आवेदन", mr: "मातृ वंदना, लाडकी बहीण, आयुष्मान कार्ड व ऑनलाइन अर्ज" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 21.1419,
    lng: 79.0598,
    officialUrl: "https://locator.csccloud.in/",
  },
  {
    id: "nashik-setu-collector",
    districtId: "nashik",
    category: "setu",
    affiliation: "government",
    name: { en: "Nashik District Setu Citizen Facilitation Centre", hi: "नासिक ज़िला सेतु नागरिक सुविधा केंद्र", mr: "नाशिक जिल्हा सेतू नागरी सुविधा केंद्र" },
    locality: { en: "CBS / Collectorate Road, Nashik", hi: "सीबीएस / कलेक्टर ऑफिस रोड, नासिक", mr: "सीबीएस / जिल्हाधिकारी कार्यालय रोड, नाशिक" },
    landmark: { en: "Central Bus Stand (CBS) Junction", hi: "सेंट्रल बस स्टैंड (CBS) चौक", mr: "मध्यवर्ती बस स्थानक (CBS) चौक" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "IGNOAPS / Shravan Bal Senior Pension Help, BPL & Income Certificates", hi: "वृद्धावस्था व श्रवण बाल पेंशन, बीपीएल व आय प्रमाणपत्र", mr: "वृद्धापकाळ व श्रावणबाळ निवृत्तीवेतन, बीपीएल व उत्पन्न दाखला" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 19.9975,
    lng: 73.7898,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "satara-collectorate-setu",
    districtId: "satara",
    category: "tehsil",
    affiliation: "government",
    name: { en: "Satara District Setu & Tehsil Facilitation Desk", hi: "सतारा ज़िला सेतु एवं तहसील सुविधा केंद्र", mr: "सातारा जिल्हा सेतू व तहसील सुविधा केंद्र" },
    locality: { en: "Powai Naka, Satara", hi: "पोवाई नाका, सतारा", mr: "पोवई नाका, सातारा" },
    landmark: { en: "Collectorate Complex near Rajwada Bus Stand", hi: "राजवाड़ा बस स्टैंड के पास कलेक्टर परिसर", mr: "राजवाडा बस स्थानकाजवळ जिल्हाधिकारी संकुल" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "PMUY Gas Subsidy, Ladki Bahin, Women Welfare, Income & Domicile Certificates", hi: "उज्ज्वला योजना, लाड़की बहीण, महिला कल्याण और आय प्रमाणपत्र", mr: "उज्ज्वला योजना, लाडकी बहीण, महिला कल्याण व उत्पन्न दाखला" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 17.6845,
    lng: 74.0061,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "solapur-setu-csc",
    districtId: "solapur",
    category: "setu",
    affiliation: "government",
    name: { en: "Solapur Collectorate Aaple Sarkar Seva Kendra", hi: "सोलापुर ज़िलाधिकारी आपले सरकार सेवा केंद्र", mr: "सोलापूर जिल्हाधिकारी आपले सरकार सेवा केंद्र" },
    locality: { en: "Saat Rasta, Solapur", hi: "सात रास्ता, सोलापुर", mr: "सात रस्ता, सोलापूर" },
    landmark: { en: "Opposite District Court / Collectorate Gate", hi: "ज़िला न्यायालय / कलेक्टर गेट के सामने", mr: "जिल्हा न्यायालय / जिल्हाधिकारी प्रवेशद्वारासमोर" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "MGNREGA Job Card, Disability UDID Support, Artisan & OBC Welfare Schemes", hi: "मनरेगा जॉब कार्ड, दिव्यांग यूडीआईडी सहायता व कारीगर योजनाएँ", mr: "मनरेगा जॉब कार्ड, दिव्यांग यूडीआयडी मदत व कारागीर योजना" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 17.6656,
    lng: 75.9012,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
  {
    id: "mumbai-city-fort-setu",
    districtId: "mumbai-city",
    category: "setu",
    affiliation: "government",
    name: { en: "Mumbai City Collectorate Setu Kendra", hi: "मुंबई शहर ज़िलाधिकारी सेतु केंद्र", mr: "मुंबई शहर जिल्हाधिकारी सेतू केंद्र" },
    locality: { en: "Old Custom House, Fort, Mumbai", hi: "ओल्ड कस्टम हाउस, फ़ोर्ट, मुंबई", mr: "जुने कस्टम हाऊस, फोर्ट, मुंबई" },
    landmark: { en: "Near Horniman Circle / CSMT", hi: "हॉर्निमन सर्कल / सीएसएमटी के पास", mr: "हॉर्निमन सर्कल / सीएसएमटीजवळ" },
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    services: { en: "Income & Domicile Certificates, Urban Housing & Pension Facilitation", hi: "आय व अधिवास प्रमाणपत्र, शहरी आवास एवं पेंशन सहायता", mr: "उत्पन्न व अधिवास दाखले, शहरी घरकुल व निवृत्तीवेतन मदत" },
    schemeCategories: ALL_SCHEMES_CATS,
    lat: 18.9322,
    lng: 72.8358,
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
  },
];

interface CategoryBlueprint {
  category: Exclude<AssistanceCategory["id"], "helplines">;
  affiliation: "government" | "affiliated";
  dLat: number;
  dLng: number;
  hours: string;
  officialUrl: string;
  name: (d: District) => LocalText;
  locality: (d: District) => LocalText;
  landmark: LocalText;
  services: LocalText;
  schemeCategories: SchemeCategory[];
}

const DISTRICT_BLUEPRINTS: CategoryBlueprint[] = [
  {
    category: "tehsil",
    affiliation: "government",
    dLat: 0.004,
    dLng: 0.005,
    hours: "Mon–Sat · 10:00 AM – 5:30 PM",
    officialUrl: "https://www.maharashtra.gov.in/",
    name: (d) => ({
      en: `${d.name.en} Tehsil & Collectorate Facilitation Counter`,
      hi: `${d.name.hi} तहसील एवं ज़िलाधिकारी सहायता केंद्र`,
      mr: `${d.name.mr} तहसील व जिल्हाधिकारी मदत कक्ष`,
    }),
    locality: (d) => ({
      en: `Administrative Campus, ${d.name.en}`,
      hi: `प्रशासनिक परिसर, ${d.name.hi}`,
      mr: `प्रशासकीय संकुल, ${d.name.mr}`,
    }),
    landmark: { en: "Main Collectorate / Tehsil Office Building", hi: "मुख्य ज़िलाधिकारी / तहसील कार्यालय भवन", mr: "मुख्य जिल्हाधिकारी / तहसील कार्यालय इमारत" },
    services: { en: "Revenue & 7/12 Land Records, Income & Residence Certificates, Scheme Queries", hi: "राजस्व व 7/12 अभिलेख, आय व निवास प्रमाणपत्र, योजना सहायता", mr: "महसूल व ७/१२ अभिलेख, उत्पन्न व रहिवासी दाखले, योजना मदत" },
    schemeCategories: ["farming", "housing", "pension", "education", "disability"],
  },
  {
    category: "setu",
    affiliation: "affiliated",
    dLat: -0.005,
    dLng: 0.007,
    hours: "Mon–Sat · 9:30 AM – 6:00 PM",
    officialUrl: "https://aaplesarkar.mahaonline.gov.in/",
    name: (d) => ({
      en: `Aaple Sarkar Setu Seva Kendra — ${d.name.en}`,
      hi: `आपले सरकार सेतु सेवा केंद्र — ${d.name.hi}`,
      mr: `आपले सरकार सेतू सेवा केंद्र — ${d.name.mr}`,
    }),
    locality: (d) => ({
      en: `Central Market / Town Hall Area, ${d.name.en}`,
      hi: `मुख्य बाज़ार / टाउन हॉल क्षेत्र, ${d.name.hi}`,
      mr: `मुख्य बाजार / टाऊन हॉल परिसर, ${d.name.mr}`,
    }),
    landmark: { en: "Near Municipal Council / ST Stand", hi: "नगर परिषद / बस स्टैंड के पास", mr: "नगरपरिषद / बस स्थानकाजवळ" },
    services: { en: "Aaple Sarkar Certificates (Income, Caste, Domicile, Non-Creamy Layer) & MahaDBT Help", hi: "आपले सरकार प्रमाणपत्र (आय, जाति, अधिवास) एवं महाडीबीटी सहायता", mr: "आपले सरकार दाखले (उत्पन्न, जात, अधिवास) व महाडीबीटी मदत" },
    schemeCategories: ALL_SCHEMES_CATS,
  },
  {
    category: "csc",
    affiliation: "affiliated",
    dLat: 0.009,
    dLng: -0.006,
    hours: "Mon–Sat · 9:30 AM – 7:00 PM",
    officialUrl: "https://locator.csccloud.in/",
    name: (d) => ({
      en: `Digital Seva Common Service Centre (CSC) — ${d.name.en}`,
      hi: `डिजिटल सेवा कॉमन सर्विस सेंटर (CSC) — ${d.name.hi}`,
      mr: `डिजिटल सेवा कॉमन सर्व्हिस सेंटर (CSC) — ${d.name.mr}`,
    }),
    locality: (d) => ({
      en: `Station / Main Road, ${d.name.en}`,
      hi: `स्टेशन / मुख्य मार्ग, ${d.name.hi}`,
      mr: `स्टेशन / मुख्य रस्ता, ${d.name.mr}`,
    }),
    landmark: { en: "Opposite Post Office / Primary Bazar Chowk", hi: "डाकघर / मुख्य बाज़ार चौक के सामने", mr: "पोस्ट ऑफिस / मुख्य बाजार चौकासमोर" },
    services: { en: "Online Scheme Form Filing, PM-KISAN e-KYC, Document Scanning & Ayushman Bharat", hi: "ऑनलाइन योजना फ़ॉर्म भरना, पीएम-किसान ई-केवाईसी, दस्तावेज़ स्कैनिंग", mr: "ऑनलाइन योजना अर्ज भरणे, पीएम-किसान ई-केवायसी, कागदपत्रे स्कॅनिंग" },
    schemeCategories: ALL_SCHEMES_CATS,
  },
  {
    category: "aadhaar",
    affiliation: "government",
    dLat: -0.008,
    dLng: -0.005,
    hours: "Mon–Sat · 9:30 AM – 5:30 PM",
    officialUrl: "https://myaadhaar.uidai.gov.in/",
    name: (d) => ({
      en: `Aadhaar Seva Kendra — ${d.name.en}`,
      hi: `आधार सेवा केंद्र — ${d.name.hi}`,
      mr: `आधार सेवा केंद्र — ${d.name.mr}`,
    }),
    locality: (d) => ({
      en: `Head Post Office / Nagar Bhavan, ${d.name.en}`,
      hi: `प्रधान डाकघर / नगर भवन, ${d.name.hi}`,
      mr: `मुख्य टपाल कार्यालय / नगर भवन, ${d.name.mr}`,
    }),
    landmark: { en: "UIDAI Authorised Enrolment & Update Wing", hi: "यूआईडीएआई अधिकृत आधार अपडेट केंद्र", mr: "यूआयडीएआय अधिकृत आधार अद्यतन केंद्र" },
    services: { en: "Aadhaar Mobile Number Update, Name/Address Correction & Biometric Authentication", hi: "आधार मोबाइल नंबर अपडेट, नाम/पता सुधार एवं बायोमेट्रिक सत्यापन", mr: "आधार मोबाइल क्रमांक अद्यतन, नाव/पत्ता दुरुस्ती व बायोमेट्रिक" },
    schemeCategories: ALL_SCHEMES_CATS,
  },
  {
    category: "panchayat",
    affiliation: "government",
    dLat: 0.014,
    dLng: 0.011,
    hours: "Mon–Fri · 10:00 AM – 5:00 PM",
    officialUrl: "https://panchayat.gov.in/",
    name: (d) => ({
      en: `Panchayat Samiti / Ward Facilitation Office — ${d.name.en}`,
      hi: `पंचायत समिति / वार्ड सहायता कार्यालय — ${d.name.hi}`,
      mr: `पंचायत समिती / प्रभाग मदत कार्यालय — ${d.name.mr}`,
    }),
    locality: (d) => ({
      en: `Taluka / Block Development Campus, ${d.name.en}`,
      hi: `तालुका / विकास खंड परिसर, ${d.name.hi}`,
      mr: `तालुका / गट विकास कार्यालय परिसर, ${d.name.mr}`,
    }),
    landmark: { en: "Panchayat Samiti Hall / Gram Sevak Counter", hi: "पंचायत समिति हॉल / ग्राम सेवक कक्ष", mr: "पंचायत समिती सभागृह / ग्रामसेवक कक्ष" },
    services: { en: "MGNREGA Job Card, PMAY Rural Housing, Birth/Residence Records & Anganwadi Support", hi: "मनरेगा जॉब कार्ड, आवास योजना, जन्म/निवास अभिलेख एवं स्थानीय सहायता", mr: "मनरेगा जॉब कार्ड, घरकुल योजना, जन्म/रहिवासी नोंदी व स्थानिक मदत" },
    schemeCategories: ["employment", "housing", "women-child", "farming", "pension"],
  },
  {
    category: "bank",
    affiliation: "affiliated",
    dLat: -0.003,
    dLng: -0.012,
    hours: "Mon–Fri (excl. 2nd/4th Sat) · 10:00 AM – 4:00 PM",
    officialUrl: "https://www.rbi.org.in/",
    name: (d) => ({
      en: `Lead District Bank DBT & Pension Desk — ${d.name.en}`,
      hi: `अग्रणी बैंक डीबीटी एवं पेंशन सहायता कक्ष — ${d.name.hi}`,
      mr: `अग्रणी बँक डीबीटी व निवृत्तीवेतन मदत कक्ष — ${d.name.mr}`,
    }),
    locality: (d) => ({
      en: `Bank Road / Commercial Hub, ${d.name.en}`,
      hi: `बैंक रोड / मुख्य व्यापारिक केंद्र, ${d.name.hi}`,
      mr: `बँक रोड / मुख्य बाजारपेठ, ${d.name.mr}`,
    }),
    landmark: { en: "Lead Bank Main Branch Ground Floor Helpdesk", hi: "अग्रणी बैंक मुख्य शाखा भूतल हेल्पडेस्क", mr: "अग्रणी बँक मुख्य शाखा तळमजला मदत कक्ष" },
    services: { en: "DBT Aadhaar Seeding, NPCI Mapping, Atal Pension Yojana & Jan Dhan Account KYC", hi: "डीबीटी आधार सीडिंग, एनपीसीआई मैपिंग, अटल पेंशन व जन धन केवाईसी", mr: "डीबीटी आधार जोडणी, एनपीसीआय मॅपिंग, अटल पेन्शन व जन धन केवायसी" },
    schemeCategories: ["pension", "farming", "women-child", "employment", "education"],
  },
];

function buildAllCentres(): AssistanceCentre[] {
  const out: AssistanceCentre[] = [...FEATURED_CENTRES];
  const existingPairs = new Set(FEATURED_CENTRES.map((c) => `${c.districtId}:${c.category}`));
  for (const dist of MAHARASHTRA_DISTRICTS) {
    const coords = DISTRICT_COORDS[dist.id] ?? { lat: 19.7515, lng: 75.7139 };
    for (const bp of DISTRICT_BLUEPRINTS) {
      if (existingPairs.has(`${dist.id}:${bp.category}`)) continue;
      out.push({
        id: `${dist.id}-${bp.category}`,
        districtId: dist.id,
        category: bp.category,
        affiliation: bp.affiliation,
        name: bp.name(dist),
        locality: bp.locality(dist),
        landmark: bp.landmark,
        hours: bp.hours,
        services: bp.services,
        schemeCategories: bp.schemeCategories,
        lat: Number((coords.lat + bp.dLat).toFixed(4)),
        lng: Number((coords.lng + bp.dLng).toFixed(4)),
        officialUrl: bp.officialUrl,
      });
    }
  }
  return out;
}

export const ASSISTANCE_CENTRES: AssistanceCentre[] = buildAllCentres();

/** Great-circle Haversine distance in kilometres (rounded to 1 decimal). */
export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function nearestDistrictFromCoords(lat: number, lng: number): District {
  let best = MAHARASHTRA_DISTRICTS[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const dist of MAHARASHTRA_DISTRICTS) {
    const c = DISTRICT_COORDS[dist.id];
    if (!c) continue;
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < bestDist) {
      bestDist = d;
      best = dist;
    }
  }
  return best;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Find a district mentioned inside free-form English, Hindi, or Marathi user text. */
export function findDistrictInText(text: string): District | null {
  const exact = matchDistrict(text);
  if (exact) return exact;
  const trimmed = text.trim();
  if (!trimmed) return null;
  for (const dist of MAHARASHTRA_DISTRICTS) {
    const candidates = [dist.name.en, dist.id.replace(/-/g, " "), ...(dist.aliases ?? [])];
    for (const c of candidates) {
      if (c.length >= 3 && new RegExp(`\\b${escapeRe(c)}\\b`, "i").test(trimmed)) return dist;
    }
    if ((dist.name.hi && trimmed.includes(dist.name.hi)) || (dist.name.mr && trimmed.includes(dist.name.mr))) return dist;
  }
  return null;
}

export function osmEmbedUrl(lat: number, lng: number, span = 0.018): string {
  const minLng = (lng - span).toFixed(5);
  const minLat = (lat - span).toFixed(5);
  const maxLng = (lng + span).toFixed(5);
  const maxLat = (lat + span).toFixed(5);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${minLng}%2C${minLat}%2C${maxLng}%2C${maxLat}&layer=mapnik&marker=${lat.toFixed(5)}%2C${lng.toFixed(5)}`;
}

export function osmPinUrl(lat: number, lng: number): string {
  return `https://www.openstreetmap.org/?mlat=${lat.toFixed(5)}&mlon=${lng.toFixed(5)}#map=15/${lat.toFixed(5)}/${lng.toFixed(5)}`;
}

export function googleDirectionsUrl(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export function findNearbyCentres(opts: {
  districtId?: string | null;
  lat?: number | null;
  lng?: number | null;
  category?: Exclude<AssistanceCategory["id"], "helplines"> | "all";
  schemeCategory?: SchemeCategory;
  query?: string;
  strictQuery?: boolean;
  limit?: number;
}): NearbyCentre[] {
  const originDistrict = opts.districtId
    ? MAHARASHTRA_DISTRICTS.find((d) => d.id === opts.districtId) ?? null
    : typeof opts.lat === "number" && typeof opts.lng === "number"
      ? nearestDistrictFromCoords(opts.lat, opts.lng)
      : MAHARASHTRA_DISTRICTS.find((d) => d.id === "pune")!;

  const refCoords = typeof opts.lat === "number" && typeof opts.lng === "number"
    ? { lat: opts.lat, lng: opts.lng }
    : originDistrict
      ? DISTRICT_COORDS[originDistrict.id] ?? { lat: 18.5204, lng: 73.8567 }
      : { lat: 18.5204, lng: 73.8567 };

  const q = opts.query?.trim().toLowerCase() ?? "";
  let pool = originDistrict
    ? ASSISTANCE_CENTRES.filter((c) => c.districtId === originDistrict.id)
    : [...ASSISTANCE_CENTRES];

  if (opts.category && opts.category !== "all") {
    pool = pool.filter((c) => c.category === opts.category);
  }

  const terms = q
    ? q
        .replace(/[^\p{L}\p{N}\s/-]/gu, " ")
        .split(/\s+/)
        .filter(
          (w) =>
            w.length >= 3 &&
            !/^(for|the|and|with|from|into|near|nearby|centre|center|centres|centers|govt|government|help|where|apply|file|filing|scheme|schemes|locate|map|place|places|office|offices|please|show|find|what|can|reach|out|affiliated|this|that)$/i.test(w) &&
            w !== originDistrict?.name.en.toLowerCase(),
        )
    : [];

  if (opts.strictQuery && terms.length > 0) {
    pool = pool.filter((c) => {
      const hay = `${c.name.en} ${c.name.hi} ${c.name.mr} ${c.services.en} ${c.services.hi} ${c.services.mr} ${c.locality.en} ${c.category}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    });
  }

const CENTRE_PHONE_VARIATIONS: Record<Exclude<AssistanceCategory["id"], "helplines">, string> = {
  csc: "1800-120-0101",
  aadhaar: "1800-120-0102",
  setu: "+91 20 2605 0103",
  tehsil: "+91 20 2605 0104",
  panchayat: "+91 20 2605 0103",
  bank: "1800-120-0102",
};

const enriched: NearbyCentre[] = pool.map((c) => {
    const dist = MAHARASHTRA_DISTRICTS.find((d) => d.id === c.districtId) ?? originDistrict!;
    const distanceKm = haversineKm(refCoords.lat, refCoords.lng, c.lat, c.lng);
    return {
      ...c,
      phone: c.phone ?? CENTRE_PHONE_VARIATIONS[c.category],
      districtName: dist.name,
      distanceKm,
      osmEmbedUrl: osmEmbedUrl(c.lat, c.lng),
      osmUrl: osmPinUrl(c.lat, c.lng),
      directionsUrl: googleDirectionsUrl(c.lat, c.lng),
      mapsSearchUrl: mapsSearchUrl(c.name.en, `${dist.name.en} Maharashtra`),
    };
  });

  const termHits = (c: NearbyCentre) => {
    if (!terms.length) return 0;
    const hay = `${c.name.en} ${c.services.en} ${c.locality.en} ${c.category}`.toLowerCase();
    return terms.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
  };

  enriched.sort((a, b) => {
    const hitsDiff = termHits(b) - termHits(a);
    if (hitsDiff !== 0) return hitsDiff;
    const aRel = opts.schemeCategory && a.schemeCategories.includes(opts.schemeCategory) ? 0 : 1;
    const bRel = opts.schemeCategory && b.schemeCategories.includes(opts.schemeCategory) ? 0 : 1;
    if (aRel !== bRel) return aRel - bRel;
    return a.distanceKm - b.distanceKm;
  });

  return enriched.slice(0, opts.limit ?? 12);
}

export function toChatPlaces(centres: NearbyCentre[], locale: "en" | "hi" | "mr"): ChatPlace[] {
  const pick = (t: LocalText) => t[locale] || t.en;
  return centres.map((c) => ({
    id: c.id,
    name: pick(c.name),
    category: c.category,
    affiliation: c.affiliation,
    locality: pick(c.locality),
    landmark: pick(c.landmark),
    districtName: pick(c.districtName),
    hours: c.hours,
    phone: c.phone,
    services: pick(c.services),
    lat: c.lat,
    lng: c.lng,
    distanceKm: c.distanceKm,
    osmEmbedUrl: c.osmEmbedUrl,
    osmUrl: c.osmUrl,
    directionsUrl: c.directionsUrl,
    officialUrl: c.officialUrl,
  }));
}
