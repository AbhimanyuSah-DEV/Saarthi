import { registerPageHelp } from "@/lib/ai/page-help";

/** Page-level suggested questions for the assistant (idempotent per route prefix). */
export function registerApplicationHelp(): void {
  registerPageHelp({
    routePrefix: "/apply",
    suggestions: [
      { en: "Which scheme should I apply for first?", hi: "मुझे पहले किस योजना के लिए आवेदन करना चाहिए?", mr: "मी आधी कोणत्या योजनेसाठी अर्ज करावा?" },
      { en: "What is the difference between manual and AI mode?", hi: "मैनुअल और एआई मोड में क्या अंतर है?", mr: "मॅन्युअल आणि एआय मोडमध्ये काय फरक आहे?" },
    ],
  });
  registerPageHelp({
    routePrefix: "/applications",
    suggestions: [
      { en: "What does my application status mean?", hi: "मेरे आवेदन की स्थिति का क्या मतलब है?", mr: "माझ्या अर्जाच्या स्थितीचा अर्थ काय?" },
      { en: "What should I do next?", hi: "मुझे आगे क्या करना चाहिए?", mr: "मी पुढे काय करावे?" },
      { en: "Why is my application delayed?", hi: "मेरा आवेदन देर से क्यों है?", mr: "माझा अर्ज उशिरा का आहे?" },
    ],
  });
  registerPageHelp({
    routePrefix: "/applications/edit",
    suggestions: [
      { en: "How do I fill this field?", hi: "यह जानकारी कैसे भरूँ?", mr: "ही माहिती कशी भरू?" },
    ],
  });
}
