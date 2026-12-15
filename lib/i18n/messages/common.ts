import type { Messages } from "../types";

/** Shared strings: brand, navigation, actions, statuses, disclaimers. Owned by the foundation. */
export const common: Messages = {
  en: {
    "brand.name": "Saarthi",
    "brand.tagline": "हर कदम आपके साथ",
    "brand.tagline.en": "Har Kadam Aapke Saath",
    "brand.independent": "Saarthi is an independent guidance platform. It is not a government portal and does not make official decisions.",
    "brand.skip": "Skip to main content",

    "nav.home": "Home", "nav.schemes": "Schemes", "nav.howItWorks": "How it Works", "nav.impact": "Impact", "nav.support": "Support",
    "nav.login": "Login", "nav.register": "Register", "nav.getStarted": "Get Started", "nav.talk": "Talk to Saarthi", "nav.logout": "Log out",
    "nav.dashboard": "Dashboard", "nav.mySchemes": "My Schemes", "nav.apply": "Apply", "nav.applications": "Applications",
    "nav.documents": "Documents", "nav.profile": "My Profile", "nav.family": "Family", "nav.access": "Shared access", "nav.nearbyCentres": "Nearby Centres", "nav.notifications": "Notifications",
    "nav.help": "Help & Support", "nav.needHelp": "Need help?", "nav.menu": "Menu", "nav.more": "More",
    "nav.search": "Search schemes, documents or ask Saarthi…", "nav.account": "Account",

    "act.next": "Next", "act.back": "Back", "act.skip": "Skip", "act.save": "Save", "act.cancel": "Cancel", "act.continue": "Continue",
    "act.edit": "Edit", "act.delete": "Delete", "act.retry": "Try again", "act.close": "Close", "act.confirm": "Confirm",
    "act.submit": "Submit", "act.view": "View", "act.viewAll": "View all", "act.viewDetails": "View details", "act.download": "Download",
    "act.replace": "Replace", "act.upload": "Upload", "act.done": "Done", "act.yes": "Yes", "act.no": "No", "act.add": "Add", "act.remove": "Remove",
    "act.listen": "Read aloud", "act.repeat": "Repeat", "act.speak": "Speak", "act.type": "Type", "act.search": "Search", "act.clear": "Clear",
    "act.preferNotToSay": "Prefer not to say", "act.dontKnow": "I don't know", "act.reset": "Reset", "act.copy": "Copy", "act.open": "Open",
    "act.officialSite": "Open official site", "act.learnMore": "Learn more", "act.dismiss": "Dismiss", "act.goHome": "Go to home",

    "state.loading": "Loading…", "state.saving": "Saving…", "state.saved": "Saved", "state.offline": "You are offline. Your work is saved on this device and will continue when you reconnect.",
    "state.error": "Something went wrong. Your data is safe. Please try again.", "state.empty": "Nothing here yet.",
    "state.stale": "This information may be out of date.", "state.unknown": "Unknown", "state.required": "Required", "state.optional": "Optional",
    "state.conditional": "Only if it applies to you",

    "match.appears": "May qualify", "match.needsInfo": "More information needed", "match.doesNot": "Does not currently match",
    "match.provisional": "Provisional: based on the answers you have given so far.",
    "cond.met": "Met", "cond.unmet": "Not met", "cond.unknown": "Unknown",

    "demo.badge": "DEMO", "demo.banner": "Demo mode: synthetic data only. Not an official government service.",
    "demo.ai": "Saarthi AI", "demo.sandbox": "Sandbox", "demo.simulated": "Simulated",
    "demo.unverified": "Demo data: verify against the official guideline before relying on it.",
    "demo.aiNotOfficial": "Read by Saarthi. This is not official verification.",

    "disclaimer.eligibility": "Saarthi shows schemes you may qualify for, based on your answers and published criteria. It does not guarantee eligibility or approval; the department decides.",
    "disclaimer.source": "Source: {source} · checked {date}",

    "lang.en": "English", "lang.hi": "हिन्दी", "lang.mr": "मराठी", "lang.choose": "Language", "lang.selected": "Selected",
    "mode.easy": "Easy mode", "mode.standard": "Standard mode", "mode.easyHint": "Large buttons and simple steps", "mode.standardHint": "Compact layout with sidebar",
    "text.size": "Text size", "text.smaller": "Smaller text", "text.larger": "Larger text", "text.normal": "Normal text",

    "cat.pension": "Pension", "cat.education": "Education", "cat.farming": "Farming", "cat.healthcare": "Healthcare",
    "cat.housing": "Housing", "cat.disability": "Disability", "cat.women-child": "Women & Child", "cat.employment": "Employment",
    "jur.central": "Central", "jur.maharashtra": "Maharashtra",

    "status.draft": "Draft", "status.ready_for_review": "Ready for review", "status.consent_recorded": "Consent recorded",
    "status.handoff_pending": "Handoff pending", "status.submission_pending": "Submission pending", "status.submitted": "Submitted",
    "status.verification": "Verification", "status.department_review": "Department review", "status.correction_requested": "Correction requested",
    "status.approved": "Approved", "status.rejected": "Rejected", "status.disbursement_pending": "Disbursement pending",
    "status.benefit_received": "Benefit received", "status.closed": "Closed", "status.withdrawn": "Withdrawn",
    "source.official": "Official", "source.citizen": "Citizen-reported", "source.demo": "Department update",
    "mode.live": "Live submission", "mode.handoff": "Handoff to official site", "mode.sandbox": "Submit via Saarthi",

    "doc.uploaded": "Uploaded", "doc.reviewed": "Reviewed", "doc.needs_attention": "Needs attention", "doc.expired": "Expired", "doc.missing": "Missing",

    "access.denied.title": "You can't open this page", "access.denied.body": "This page is for a different kind of account, or you need to log in first.",
    "notfound.title": "We couldn't find that page", "notfound.body": "The link may be old. You can go back to the home page or ask Saarthi for help.",
    "date.today": "Today", "unit.days": "{n} days", "unit.perMonth": "per month", "unit.perYear": "per year", "unit.oneTime": "one-time",
  },

  hi: {
    "brand.name": "सारथी",
    "brand.tagline": "हर कदम आपके साथ",
    "brand.independent": "सारथी एक स्वतंत्र मार्गदर्शन मंच है। यह सरकारी पोर्टल नहीं है और कोई आधिकारिक निर्णय नहीं लेता।",
    "brand.skip": "मुख्य सामग्री पर जाएँ",

    "nav.home": "होम", "nav.schemes": "योजनाएँ", "nav.howItWorks": "कैसे काम करता है", "nav.impact": "प्रभाव", "nav.support": "सहायता",
    "nav.login": "लॉगिन", "nav.register": "रजिस्टर करें", "nav.getStarted": "शुरू करें", "nav.talk": "सारथी से बात करें", "nav.logout": "लॉग आउट",
    "nav.dashboard": "डैशबोर्ड", "nav.mySchemes": "मेरी योजनाएँ", "nav.apply": "आवेदन करें", "nav.applications": "आवेदन",
    "nav.documents": "दस्तावेज़", "nav.profile": "मेरी प्रोफ़ाइल", "nav.family": "परिवार", "nav.access": "साझा पहुँच", "nav.nearbyCentres": "नज़दीकी केंद्र", "nav.notifications": "सूचनाएँ",
    "nav.help": "मदद और सहायता", "nav.needHelp": "मदद चाहिए?", "nav.menu": "मेनू", "nav.more": "और",
    "nav.search": "योजनाएँ, दस्तावेज़ खोजें या सारथी से पूछें…", "nav.account": "खाता",

    "act.next": "आगे", "act.back": "पीछे", "act.skip": "छोड़ें", "act.save": "सहेजें", "act.cancel": "रद्द करें", "act.continue": "जारी रखें",
    "act.edit": "बदलें", "act.delete": "हटाएँ", "act.retry": "फिर कोशिश करें", "act.close": "बंद करें", "act.confirm": "पुष्टि करें",
    "act.submit": "जमा करें", "act.view": "देखें", "act.viewAll": "सभी देखें", "act.viewDetails": "विवरण देखें", "act.download": "डाउनलोड",
    "act.replace": "बदलें", "act.upload": "अपलोड", "act.done": "हो गया", "act.yes": "हाँ", "act.no": "नहीं", "act.add": "जोड़ें", "act.remove": "हटाएँ",
    "act.listen": "पढ़कर सुनाएँ", "act.repeat": "दोहराएँ", "act.speak": "बोलें", "act.type": "टाइप करें", "act.search": "खोजें", "act.clear": "साफ़ करें",
    "act.preferNotToSay": "बताना नहीं चाहते", "act.dontKnow": "पता नहीं", "act.reset": "रीसेट", "act.copy": "कॉपी", "act.open": "खोलें",
    "act.officialSite": "आधिकारिक साइट खोलें", "act.learnMore": "और जानें", "act.dismiss": "हटाएँ", "act.goHome": "होम पर जाएँ",

    "state.loading": "लोड हो रहा है…", "state.saving": "सहेजा जा रहा है…", "state.saved": "सहेजा गया", "state.offline": "आप ऑफ़लाइन हैं। आपका काम इस डिवाइस पर सुरक्षित है और जुड़ने पर आगे बढ़ेगा।",
    "state.error": "कुछ गड़बड़ हुई। आपका डेटा सुरक्षित है। कृपया फिर कोशिश करें।", "state.empty": "यहाँ अभी कुछ नहीं है।",
    "state.stale": "यह जानकारी पुरानी हो सकती है।", "state.unknown": "अज्ञात", "state.required": "आवश्यक", "state.optional": "वैकल्पिक",
    "state.conditional": "केवल यदि आप पर लागू हो",

    "match.appears": "पात्र हो सकते हैं", "match.needsInfo": "और जानकारी चाहिए", "match.doesNot": "अभी मेल नहीं खाता",
    "match.provisional": "अस्थायी: अब तक दिए गए आपके उत्तरों पर आधारित।",
    "cond.met": "पूरी", "cond.unmet": "पूरी नहीं", "cond.unknown": "अज्ञात",

    "demo.badge": "डेमो", "demo.banner": "डेमो मोड: केवल काल्पनिक डेटा। यह आधिकारिक सरकारी सेवा नहीं है।",
    "demo.ai": "सारथी एआई", "demo.sandbox": "सैंडबॉक्स", "demo.simulated": "अनुकरणित",
    "demo.unverified": "डेमो डेटा: भरोसा करने से पहले आधिकारिक दिशानिर्देश से जाँचें।",
    "demo.aiNotOfficial": "सारथी ने पढ़ा है। यह आधिकारिक सत्यापन नहीं है।",

    "disclaimer.eligibility": "सारथी आपके उत्तरों और प्रकाशित मानदंडों के आधार पर वे योजनाएँ दिखाता है जिनके लिए आप पात्र हो सकते हैं। यह पात्रता या स्वीकृति की गारंटी नहीं है; निर्णय विभाग करता है।",
    "disclaimer.source": "स्रोत: {source} · जाँचा गया {date}",

    "lang.en": "English", "lang.hi": "हिन्दी", "lang.mr": "मराठी", "lang.choose": "भाषा", "lang.selected": "चयनित",
    "mode.easy": "आसान मोड", "mode.standard": "सामान्य मोड", "mode.easyHint": "बड़े बटन और सरल चरण", "mode.standardHint": "साइडबार के साथ सघन लेआउट",
    "text.size": "अक्षर का आकार", "text.smaller": "छोटे अक्षर", "text.larger": "बड़े अक्षर", "text.normal": "सामान्य अक्षर",

    "cat.pension": "पेंशन", "cat.education": "शिक्षा", "cat.farming": "खेती", "cat.healthcare": "स्वास्थ्य",
    "cat.housing": "आवास", "cat.disability": "दिव्यांगता", "cat.women-child": "महिला एवं बाल", "cat.employment": "रोज़गार",
    "jur.central": "केंद्र", "jur.maharashtra": "महाराष्ट्र",

    "status.draft": "मसौदा", "status.ready_for_review": "समीक्षा हेतु तैयार", "status.consent_recorded": "सहमति दर्ज",
    "status.handoff_pending": "हस्तांतरण लंबित", "status.submission_pending": "जमा करना लंबित", "status.submitted": "जमा किया गया",
    "status.verification": "सत्यापन", "status.department_review": "विभागीय समीक्षा", "status.correction_requested": "सुधार माँगा गया",
    "status.approved": "स्वीकृत", "status.rejected": "अस्वीकृत", "status.disbursement_pending": "भुगतान लंबित",
    "status.benefit_received": "लाभ प्राप्त", "status.closed": "बंद", "status.withdrawn": "वापस लिया",
    "source.official": "आधिकारिक", "source.citizen": "नागरिक द्वारा दर्ज", "source.demo": "विभाग अपडेट",
    "mode.live": "लाइव जमा", "mode.handoff": "आधिकारिक साइट पर हस्तांतरण", "mode.sandbox": "सारथी के माध्यम से जमा",

    "doc.uploaded": "अपलोड किया", "doc.reviewed": "समीक्षित", "doc.needs_attention": "ध्यान चाहिए", "doc.expired": "अवधि समाप्त", "doc.missing": "अनुपलब्ध",

    "access.denied.title": "आप यह पेज नहीं खोल सकते", "access.denied.body": "यह पेज किसी अन्य प्रकार के खाते के लिए है, या पहले लॉगिन करना होगा।",
    "notfound.title": "वह पेज नहीं मिला", "notfound.body": "लिंक पुराना हो सकता है। आप होम पर जा सकते हैं या सारथी से मदद माँग सकते हैं।",
    "date.today": "आज", "unit.days": "{n} दिन", "unit.perMonth": "प्रति माह", "unit.perYear": "प्रति वर्ष", "unit.oneTime": "एकमुश्त",
  },

  mr: {
    "brand.name": "सारथी",
    "brand.tagline": "हर कदम आपके साथ",
    "brand.independent": "सारथी हे स्वतंत्र मार्गदर्शन व्यासपीठ आहे. हे सरकारी पोर्टल नाही आणि अधिकृत निर्णय घेत नाही.",
    "brand.skip": "मुख्य मजकुराकडे जा",

    "nav.home": "मुख्यपृष्ठ", "nav.schemes": "योजना", "nav.howItWorks": "कसे काम करते", "nav.impact": "प्रभाव", "nav.support": "मदत",
    "nav.login": "लॉगिन", "nav.register": "नोंदणी करा", "nav.getStarted": "सुरू करा", "nav.talk": "सारथीशी बोला", "nav.logout": "लॉग आउट",
    "nav.dashboard": "डॅशबोर्ड", "nav.mySchemes": "माझ्या योजना", "nav.apply": "अर्ज करा", "nav.applications": "अर्ज",
    "nav.documents": "कागदपत्रे", "nav.profile": "माझी प्रोफाइल", "nav.family": "कुटुंब", "nav.access": "शेअर केलेला प्रवेश", "nav.nearbyCentres": "जवळची केंद्रे", "nav.notifications": "सूचना",
    "nav.help": "मदत व सहाय्य", "nav.needHelp": "मदत हवी?", "nav.menu": "मेनू", "nav.more": "अधिक",
    "nav.search": "योजना, कागदपत्रे शोधा किंवा सारथीला विचारा…", "nav.account": "खाते",

    "act.next": "पुढे", "act.back": "मागे", "act.skip": "वगळा", "act.save": "जतन करा", "act.cancel": "रद्द करा", "act.continue": "सुरू ठेवा",
    "act.edit": "बदला", "act.delete": "हटवा", "act.retry": "पुन्हा प्रयत्न करा", "act.close": "बंद करा", "act.confirm": "पुष्टी करा",
    "act.submit": "सादर करा", "act.view": "पहा", "act.viewAll": "सर्व पहा", "act.viewDetails": "तपशील पहा", "act.download": "डाउनलोड",
    "act.replace": "बदला", "act.upload": "अपलोड", "act.done": "झाले", "act.yes": "होय", "act.no": "नाही", "act.add": "जोडा", "act.remove": "काढा",
    "act.listen": "वाचून दाखवा", "act.repeat": "पुन्हा सांगा", "act.speak": "बोला", "act.type": "टाइप करा", "act.search": "शोधा", "act.clear": "पुसा",
    "act.preferNotToSay": "सांगू इच्छित नाही", "act.dontKnow": "माहीत नाही", "act.reset": "रीसेट", "act.copy": "कॉपी", "act.open": "उघडा",
    "act.officialSite": "अधिकृत संकेतस्थळ उघडा", "act.learnMore": "अधिक जाणून घ्या", "act.dismiss": "बंद करा", "act.goHome": "मुख्यपृष्ठावर जा",

    "state.loading": "लोड होत आहे…", "state.saving": "जतन होत आहे…", "state.saved": "जतन झाले", "state.offline": "तुम्ही ऑफलाइन आहात. तुमचे काम या उपकरणावर सुरक्षित आहे आणि जोडल्यावर पुढे चालेल.",
    "state.error": "काहीतरी चुकले. तुमचा डेटा सुरक्षित आहे. कृपया पुन्हा प्रयत्न करा.", "state.empty": "येथे अजून काही नाही.",
    "state.stale": "ही माहिती जुनी असू शकते.", "state.unknown": "अज्ञात", "state.required": "आवश्यक", "state.optional": "ऐच्छिक",
    "state.conditional": "फक्त लागू असल्यास",

    "match.appears": "पात्र असू शकता", "match.needsInfo": "अधिक माहिती हवी", "match.doesNot": "सध्या जुळत नाही",
    "match.provisional": "तात्पुरते: आतापर्यंत दिलेल्या उत्तरांवर आधारित.",
    "cond.met": "पूर्ण", "cond.unmet": "पूर्ण नाही", "cond.unknown": "अज्ञात",

    "demo.badge": "डेमो", "demo.banner": "डेमो मोड: फक्त काल्पनिक डेटा. ही अधिकृत सरकारी सेवा नाही.",
    "demo.ai": "सारथी एआय", "demo.sandbox": "सँडबॉक्स", "demo.simulated": "अनुकरणित",
    "demo.unverified": "डेमो डेटा: विश्वास ठेवण्यापूर्वी अधिकृत मार्गदर्शकाशी पडताळा.",
    "demo.aiNotOfficial": "सारथीने वाचले आहे. हे अधिकृत पडताळणी नाही.",

    "disclaimer.eligibility": "सारथी तुमच्या उत्तरांवर आणि प्रकाशित निकषांवर आधारित, तुम्ही पात्र असू शकता अशा योजना दाखवते. ती पात्रतेची किंवा मंजुरीची हमी नाही; निर्णय विभाग घेतो.",
    "disclaimer.source": "स्रोत: {source} · तपासले {date}",

    "lang.en": "English", "lang.hi": "हिन्दी", "lang.mr": "मराठी", "lang.choose": "भाषा", "lang.selected": "निवडले",
    "mode.easy": "सोपा मोड", "mode.standard": "सामान्य मोड", "mode.easyHint": "मोठी बटणे आणि सोपे टप्पे", "mode.standardHint": "साइडबारसह संक्षिप्त मांडणी",
    "text.size": "अक्षरांचा आकार", "text.smaller": "लहान अक्षरे", "text.larger": "मोठी अक्षरे", "text.normal": "सामान्य अक्षरे",

    "cat.pension": "निवृत्तिवेतन", "cat.education": "शिक्षण", "cat.farming": "शेती", "cat.healthcare": "आरोग्य",
    "cat.housing": "घरकुल", "cat.disability": "दिव्यांग", "cat.women-child": "महिला व बाल", "cat.employment": "रोजगार",
    "jur.central": "केंद्र", "jur.maharashtra": "महाराष्ट्र",

    "status.draft": "मसुदा", "status.ready_for_review": "पुनरावलोकनासाठी तयार", "status.consent_recorded": "संमती नोंदवली",
    "status.handoff_pending": "हस्तांतरण प्रलंबित", "status.submission_pending": "सादरीकरण प्रलंबित", "status.submitted": "सादर केले",
    "status.verification": "पडताळणी", "status.department_review": "विभागीय पुनरावलोकन", "status.correction_requested": "दुरुस्ती मागितली",
    "status.approved": "मंजूर", "status.rejected": "नाकारले", "status.disbursement_pending": "वितरण प्रलंबित",
    "status.benefit_received": "लाभ मिळाला", "status.closed": "बंद", "status.withdrawn": "मागे घेतले",
    "source.official": "अधिकृत", "source.citizen": "नागरिकाने नोंदवलेले", "source.demo": "विभाग अद्यतन",
    "mode.live": "थेट सादरीकरण", "mode.handoff": "अधिकृत संकेतस्थळावर हस्तांतरण", "mode.sandbox": "सारथीद्वारे सादर करा",

    "doc.uploaded": "अपलोड केले", "doc.reviewed": "तपासले", "doc.needs_attention": "लक्ष हवे", "doc.expired": "मुदत संपली", "doc.missing": "उपलब्ध नाही",

    "access.denied.title": "तुम्ही हे पान उघडू शकत नाही", "access.denied.body": "हे पान वेगळ्या प्रकारच्या खात्यासाठी आहे, किंवा आधी लॉगिन करावे लागेल.",
    "notfound.title": "ते पान सापडले नाही", "notfound.body": "दुवा जुना असू शकतो. तुम्ही मुख्यपृष्ठावर जाऊ शकता किंवा सारथीकडे मदत मागू शकता.",
    "date.today": "आज", "unit.days": "{n} दिवस", "unit.perMonth": "दरमहा", "unit.perYear": "दरवर्षी", "unit.oneTime": "एकरकमी",
  },
};
