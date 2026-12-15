"use client";
import { useEffect } from "react";
import { registerPageHelp } from "@/lib/ai/page-help";

/** Page-level suggested questions for the assistant on every documents screen. */
export function useDocumentsPageHelp(): void {
  useEffect(() => {
    registerPageHelp({
      routePrefix: "/documents",
      suggestions: [
        { en: "Which documents do I need first?", hi: "मुझे सबसे पहले कौन से दस्तावेज़ चाहिए?", mr: "मला सर्वात आधी कोणती कागदपत्रे हवीत?" },
        { en: "How can I get an income certificate?", hi: "आय प्रमाणपत्र कैसे मिलेगा?", mr: "उत्पन्नाचा दाखला कसा मिळेल?" },
        { en: "The name on my document is spelt differently. What should I do?", hi: "मेरे दस्तावेज़ पर नाम की वर्तनी अलग है। मैं क्या करूँ?", mr: "माझ्या कागदपत्रावरील नावाचे स्पेलिंग वेगळे आहे. काय करू?" },
        { en: "Is my document safe here?", hi: "क्या मेरा दस्तावेज़ यहाँ सुरक्षित है?", mr: "माझे कागदपत्र येथे सुरक्षित आहे का?" },
      ],
    });
  }, []);
}
