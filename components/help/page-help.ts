import { registerPageHelp } from "@/lib/ai/page-help";

/** Assistant suggestions for the help tools (side-effect module, idempotent). */
registerPageHelp({
  routePrefix: "/help/scam",
  suggestions: [
    { en: "How can I tell if a message about a scheme is fake?", hi: "मैं कैसे पहचानूँ कि किसी योजना का संदेश नकली है?", mr: "योजनेचा संदेश बनावट आहे हे कसे ओळखावे?" },
    { en: "What should I do if I already shared my OTP?", hi: "अगर मैंने ओटीपी साझा कर दिया तो क्या करूँ?", mr: "मी ओटीपी शेअर केला असेल तर काय करावे?" },
    { en: "Where do I report a fraud message?", hi: "धोखाधड़ी वाला संदेश कहाँ रिपोर्ट करूँ?", mr: "फसवणुकीचा संदेश कुठे कळवावा?" },
  ],
});
registerPageHelp({
  routePrefix: "/help/notice",
  suggestions: [
    { en: "What does this notice mean for my application?", hi: "इस सूचना का मेरे आवेदन के लिए क्या मतलब है?", mr: "या सूचनेचा माझ्या अर्जासाठी काय अर्थ आहे?" },
    { en: "How do I correct my application after a notice?", hi: "सूचना के बाद आवेदन में सुधार कैसे करूँ?", mr: "सूचनेनंतर अर्जात दुरुस्ती कशी करावी?" },
    { en: "What is e-KYC and Aadhaar seeding?", hi: "ई-केवाईसी और आधार सीडिंग क्या है?", mr: "ई-केवायसी आणि आधार सीडिंग म्हणजे काय?" },
  ],
});
registerPageHelp({
  routePrefix: "/help/assistance",
  suggestions: [
    { en: "Which office can help me with an income certificate?", hi: "आय प्रमाणपत्र में कौन सा कार्यालय मदद करेगा?", mr: "उत्पन्नाच्या दाखल्यासाठी कोणते कार्यालय मदत करेल?" },
    { en: "What should I carry to a Common Service Centre?", hi: "कॉमन सर्विस सेंटर पर क्या लेकर जाऊँ?", mr: "कॉमन सर्व्हिस सेंटरला काय घेऊन जावे?" },
    { en: "Can someone help me fill the form with my permission?", hi: "क्या कोई मेरी अनुमति से फ़ॉर्म भरने में मदद कर सकता है?", mr: "माझ्या परवानगीने कोणी अर्ज भरण्यास मदत करू शकेल का?" },
  ],
});
