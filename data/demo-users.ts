import type { Locale, LocalText, SessionUser } from "@/lib/types";

/**
 * SYNTHETIC demo accounts only (PDF 4.2, 19). None of these people exist; mobile numbers and e-mail
 * addresses are placeholders on the reserved `.example` domain. Demo accounts are isolated from real ones
 * (`isDemo: true`) and cannot be used for anything outside this prototype.
 *
 * Credentials: this is a MOCK auth layer. We never store a plain password. Each demo account keeps only
 * a salted hash (`passwordHash` = hashString(`${passwordSalt}:${password}`)). `hashString` (cyrb53) is NOT a
 * password-hashing function; the real backend replaces all of this with Supabase Auth (argon2/bcrypt, httpOnly
 * cookies). The shared demo password is deliberately public and shown on the login screen.
 */
export const DEMO_PASSWORD_HINT = "Demo@2026";

export type DemoPersonaKind = "farmer" | "senior" | "student" | "woman_delayed" | "family" | "artisan_disability" | "maternal" | "operator" | "admin" | "officer";

export interface DemoUser {
  user: SessionUser;
  kind: DemoPersonaKind;
  locale: Locale;
  label: LocalText;
  description: LocalText;
  /** optional portrait (existing local assets only) */
  photo?: string;
  passwordSalt: string;
  passwordHash: string;
}

const CREATED = "2026-12-01T00:00:00.000Z";
const u = (id: string, name: string, role: SessionUser["role"], mobile: string, email: string): SessionUser =>
  ({ id, name, role, mobile, email, isDemo: true, createdAt: CREATED });

export const DEMO_USERS: DemoUser[] = [
  {
    user: u("demo-ramesh", "Ramesh Patil", "citizen", "9000000001", "ramesh.patil@demo.example"),
    kind: "farmer", locale: "mr", photo: "/images/av-farmer.jpg",
    label: { en: "Ramesh Patil, farmer", hi: "रमेश पाटिल, किसान", mr: "रमेश पाटील, शेतकरी" },
    description: {
      en: "62, Marathi-speaking farmer (1.4 ha, Wardha). Complete profile ready for agriculture, pension & housing matches.",
      hi: "62 वर्ष, मराठी भाषी किसान (1.4 हेक्टेयर, वर्धा)। कृषि, पेंशन और आवास मिलान के लिए पूर्ण प्रोफ़ाइल।",
      mr: "62 वर्षे, मराठी भाषिक शेतकरी (1.4 हेक्टर, वर्धा). कृषी, पेन्शन व घरकुल योजनांसाठी पूर्ण प्रोफाइल.",
    },
    passwordSalt: "saarthi-demo-demo-ramesh", passwordHash: "00d00c686976f1",
  },
  {
    user: u("demo-savitri", "Savitri Deshmukh", "citizen", "9000000002", "savitri.deshmukh@demo.example"),
    kind: "senior", locale: "hi", photo: "/images/av-oldwoman.jpg",
    label: { en: "Savitri Deshmukh, senior citizen", hi: "सावित्री देशमुख, वरिष्ठ नागरिक", mr: "सावित्री देशमुख, ज्येष्ठ नागरिक" },
    description: {
      en: "69, widow, Hindi-speaking. Profile already filled in, so you can jump straight to matches and documents.",
      hi: "69 वर्ष, विधवा, हिन्दी भाषी। प्रोफ़ाइल पहले से भरी है, सीधे मिलान और दस्तावेज़ देखें।",
      mr: "69 वर्षे, विधवा, हिंदी भाषिक. प्रोफाइल आधीच भरलेली आहे, थेट जुळणाऱ्या योजना आणि कागदपत्रे पहा.",
    },
    passwordSalt: "saarthi-demo-demo-savitri", passwordHash: "10960b98735976",
  },
  {
    user: u("demo-priya", "Priya Patil", "citizen", "9000000003", "priya.patil@demo.example"),
    kind: "family", locale: "en", photo: "/images/av-student.jpg",
    label: { en: "Priya Patil, adult daughter", hi: "प्रिया पाटिल, वयस्क बेटी", mr: "प्रिया पाटील, प्रौढ मुलगी" },
    description: {
      en: "Helps her parents as a trusted family member with documents and application drafts.",
      hi: "भरोसेमंद पारिवारिक सदस्य के रूप में माता-पिता के दस्तावेज़ों और आवेदन में मदद करती हैं।",
      mr: "विश्वासू कुटुंब सदस्य म्हणून आई-वडिलांच्या कागदपत्रांत आणि अर्जात मदत करते.",
    },
    passwordSalt: "saarthi-demo-demo-priya", passwordHash: "13bd85d3d66dd1",
  },
  {
    user: u("demo-aarav", "Aarav Kulkarni", "citizen", "9000000004", "aarav.kulkarni@demo.example"),
    kind: "student", locale: "en", photo: "/images/av-student.jpg",
    label: { en: "Aarav Kulkarni, college student", hi: "आरव कुलकर्णी, कॉलेज विद्यार्थी", mr: "आरव कुलकर्णी, महाविद्यालयीन विद्यार्थी" },
    description: {
      en: "20, engineering student in Pune seeking scholarships. Partially filled profile + marksheet.",
      hi: "20 वर्ष, पुणे में छात्रवृत्ति की तलाश में विद्यार्थी। आंशिक प्रोफ़ाइल और अंकतालिका।",
      mr: "२० वर्षे, पुण्यात शिष्यवृत्ती शोधणारा विद्यार्थी. अर्धवट भरलेली प्रोफाइल व गुणपत्रिका.",
    },
    passwordSalt: "saarthi-demo-demo-aarav", passwordHash: "1db6722fdc8396",
  },
  {
    user: u("demo-sunita", "Sunita Jadhav", "citizen", "9000000005", "sunita.jadhav@demo.example"),
    kind: "woman_delayed", locale: "mr", photo: "/images/av-oldwoman.jpg",
    label: { en: "Sunita Jadhav, rural woman (delay + correction)", hi: "सुनीता जाधव, ग्रामीण महिला (विलंब + सुधार)", mr: "सुनीता जाधव, ग्रामीण महिला (विलंब + दुरुस्ती)" },
    description: {
      en: "34, rural Maharashtra. Tracking an active application and resolving a pending document correction.",
      hi: "34 वर्ष, ग्रामीण महाराष्ट्र। सक्रिय आवेदन ट्रैक कर रही हैं और लंबित सुधार पूरा कर रही हैं।",
      mr: "३४ वर्षे, ग्रामीण महाराष्ट्र. सक्रिय अर्जाचा मागोवा घेत असून प्रलंबित दुरुस्ती पूर्ण करत आहे.",
    },
    passwordSalt: "saarthi-demo-demo-sunita", passwordHash: "12aae50748871d",
  },
  {
    user: u("demo-vikram", "Vikram Shinde", "citizen", "9000000006", "vikram.shinde@demo.example"),
    kind: "artisan_disability", locale: "mr", photo: "/images/av-farmer.jpg",
    label: { en: "Vikram Shinde, rural artisan (50% disability)", hi: "विक्रम शिंदे, ग्रामीण कारीगर (50% दिव्यांगता)", mr: "विक्रम शिंदे, ग्रामीण कारागीर (50% दिव्यांगत्व)" },
    description: {
      en: "38, Solapur artisan with 50% locomotor disability (OBC). Tailored for disability, skill & self-employment schemes.",
      hi: "38 वर्ष, सोलापुर के कारीगर, 50% दिव्यांगता (ओबीसी)। दिव्यांगता, कौशल और स्वरोजगार योजनाओं के लिए।",
      mr: "38 वर्षे, सोलापूरचे कारागीर, 50% दिव्यांगत्व (ओबीसी). दिव्यांग, कौशल्य व स्वयंरोजगार योजनांसाठी.",
    },
    passwordSalt: "saarthi-demo-demo-vikram", passwordHash: "1523053272f402",
  },
  {
    user: u("demo-ananya", "Ananya Verma", "citizen", "9000000007", "ananya.verma@demo.example"),
    kind: "maternal", locale: "hi", photo: "/images/av-student.jpg",
    label: { en: "Ananya Verma, expecting mother", hi: "अनन्या वर्मा, गर्भवती माता", mr: "अनन्या वर्मा, गरोदर माता" },
    description: {
      en: "26, urban Nagpur resident expecting first child. Tailored for maternity nutrition, health & women schemes.",
      hi: "26 वर्ष, नागपुर निवासी, गर्भवती माता। मातृत्व पोषण, स्वास्थ्य और महिला योजनाओं के लिए।",
      mr: "26 वर्षे, नागपूर रहिवासी, गरोदर माता. मातृत्व पोषण, आरोग्य आणि महिला योजनांसाठी.",
    },
    passwordSalt: "saarthi-demo-demo-ananya", passwordHash: "1523053272f402",
  },
  {
    user: u("demo-operator", "Assisted-Service Operator", "operator", "9000000010", "operator@demo.example"),
    kind: "operator", locale: "en",
    label: { en: "Assisted-Service Operator", hi: "सहायता-सेवा ऑपरेटर", mr: "सहाय्य-सेवा ऑपरेटर" },
    description: {
      en: "Assisted-service operator: works only with a citizen's consent, scope by scope.",
      hi: "सहायता-सेवा ऑपरेटर: केवल नागरिक की सहमति से, दायरे के अनुसार काम करता है।",
      mr: "सहाय्य-सेवा ऑपरेटर: फक्त नागरिकाच्या संमतीने, व्याप्तीनुसार काम करतो.",
    },
    passwordSalt: "saarthi-demo-demo-operator", passwordHash: "06947323cf5452",
  },
  {
    user: u("demo-admin", "Platform Administrator", "admin", "9000000011", "admin@demo.example"),
    kind: "admin", locale: "en",
    label: { en: "Platform Administrator", hi: "मंच प्रशासक", mr: "व्यासपीठ प्रशासक" },
    description: {
      en: "Saarthi Administration: scheme records, sources and aggregated barrier analytics.",
      hi: "सारथी प्रशासन: योजना रिकॉर्ड, स्रोत और समेकित बाधा विश्लेषण।",
      mr: "सारथी प्रशासन: योजना नोंदी, स्रोत आणि एकत्रित अडथळा विश्लेषण.",
    },
    passwordSalt: "saarthi-demo-demo-admin", passwordHash: "0033b801fce506",
  },
  {
    user: u("demo-officer", "Department Officer", "officer", "9000000012", "officer@demo.example"),
    kind: "officer", locale: "en",
    label: { en: "Department Officer", hi: "विभागीय अधिकारी", mr: "विभागीय अधिकारी" },
    description: {
      en: "Department review workspace: verifies documents, requests corrections, and updates application stages.",
      hi: "विभागीय समीक्षा कार्यक्षेत्र: दस्तावेज़ सत्यापन, सुधार अनुरोध और आवेदन चरण अपडेट।",
      mr: "विभागीय पुनरावलोकन कार्यक्षेत्र: कागदपत्रे तपासणी, दुरुस्ती विनंती आणि अर्जाचे टप्पे अद्यतन.",
    },
    passwordSalt: "saarthi-demo-demo-officer", passwordHash: "18bf8c46bf75fc",
  },
];

export const getDemoUser = (id: string): DemoUser | undefined => DEMO_USERS.find((d) => d.user.id === id);
export const DEMO_IDS = DEMO_USERS.map((d) => d.user.id);
