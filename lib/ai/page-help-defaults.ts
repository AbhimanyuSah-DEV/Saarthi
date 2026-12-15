import type { LocalText } from "../types";
import { getPageHelp } from "./page-help";

/**
 * Sensible default suggested questions per route (used when a page has not called `registerPageHelp`).
 * The longest matching prefix wins. Keep each list to <= 4 short, plain-language questions.
 */
const Q = (en: string, hi: string, mr: string): LocalText => ({ en, hi, mr });

const GENERAL: LocalText[] = [
  Q("Which schemes may I qualify for?", "मैं किन योजनाओं के लिए पात्र हो सकता/सकती हूँ?", "मी कोणत्या योजनांसाठी पात्र असू शकतो/शकते?"),
  Q("What documents do I need?", "मुझे कौन से दस्तावेज़ चाहिए?", "मला कोणती कागदपत्रे लागतील?"),
  Q("How do I check my application status?", "अपने आवेदन की स्थिति कैसे देखूँ?", "माझ्या अर्जाची स्थिती कशी पाहू?"),
  Q("Is this message a scam?", "क्या यह संदेश धोखाधड़ी है?", "हा संदेश फसवणूक आहे का?"),
];

const DEFAULTS: { prefix: string; suggestions: LocalText[] }[] = [
  { prefix: "/dashboard", suggestions: [
    Q("What should I do next?", "मुझे आगे क्या करना चाहिए?", "मी पुढे काय करावे?"),
    Q("Which schemes may I qualify for?", "मैं किन योजनाओं के लिए पात्र हो सकता/सकती हूँ?", "मी कोणत्या योजनांसाठी पात्र असू शकतो/शकते?"),
    Q("What documents am I missing?", "मेरे कौन से दस्तावेज़ बाकी हैं?", "माझी कोणती कागदपत्रे बाकी आहेत?"),
  ] },
  { prefix: "/onboarding", suggestions: [
    Q("Why do you ask this question?", "आप यह सवाल क्यों पूछ रहे हैं?", "तुम्ही हा प्रश्न का विचारता?"),
    Q("What if I don't know the answer?", "अगर मुझे जवाब नहीं पता तो?", "उत्तर माहीत नसेल तर?"),
    Q("Is my information safe?", "क्या मेरी जानकारी सुरक्षित है?", "माझी माहिती सुरक्षित आहे का?"),
  ] },
  { prefix: "/profile", suggestions: [
    Q("Which answers are still missing?", "मेरे कौन से उत्तर बाकी हैं?", "माझी कोणती उत्तरे बाकी आहेत?"),
    Q("Why do you ask about category or disability?", "आप श्रेणी या दिव्यांगता के बारे में क्यों पूछते हैं?", "तुम्ही प्रवर्ग किंवा दिव्यांगत्वाबद्दल का विचारता?"),
  ] },
  { prefix: "/family", suggestions: [
    Q("How do I add a family member?", "परिवार का सदस्य कैसे जोड़ूँ?", "कुटुंबातील सदस्य कसा जोडू?"),
    Q("Who can see their information?", "उनकी जानकारी कौन देख सकता है?", "त्यांची माहिती कोण पाहू शकतो?"),
  ] },
  { prefix: "/schemes", suggestions: [
    Q("Which pension schemes are there?", "पेंशन की कौन सी योजनाएँ हैं?", "निवृत्तिवेतनाच्या कोणत्या योजना आहेत?"),
    Q("Why does it say 'may qualify'?", "यहाँ 'पात्र हो सकते हैं' क्यों लिखा है?", "'पात्र असू शकता' असे का लिहिले आहे?"),
    Q("What documents do I need?", "मुझे कौन से दस्तावेज़ चाहिए?", "मला कोणती कागदपत्रे लागतील?"),
  ] },
  { prefix: "/my-schemes", suggestions: [
    Q("Why is this scheme shown for me?", "यह योजना मुझे क्यों दिखाई गई?", "ही योजना मला का दाखवली?"),
    Q("What information is still needed?", "और कौन सी जानकारी चाहिए?", "आणखी कोणती माहिती हवी?"),
  ] },
  { prefix: "/compare", suggestions: [Q("Which one needs fewer documents?", "किसमें कम दस्तावेज़ लगते हैं?", "कशासाठी कमी कागदपत्रे लागतात?")] },
  { prefix: "/benefits", suggestions: [Q("Is this amount certain?", "क्या यह राशि पक्की है?", "ही रक्कम निश्चित आहे का?")] },
  { prefix: "/roadmap", suggestions: [Q("What can I do to improve my chances?", "मैं क्या कर सकता/सकती हूँ?", "मी काय करू शकतो/शकते?")] },
  { prefix: "/apply", suggestions: [
    Q("What does this field mean?", "इस खाने का क्या मतलब है?", "या रकान्याचा अर्थ काय?"),
    Q("Which documents do I need to attach?", "कौन से दस्तावेज़ लगाने हैं?", "कोणती कागदपत्रे जोडायची?"),
    Q("Can I save and come back later?", "क्या मैं सहेजकर बाद में आ सकता/सकती हूँ?", "मी जतन करून नंतर येऊ शकतो/शकते का?"),
  ] },
  { prefix: "/applications", suggestions: [
    Q("What does this status mean?", "इस स्थिति का क्या मतलब है?", "या स्थितीचा अर्थ काय?"),
    Q("What should I do next?", "मुझे आगे क्या करना चाहिए?", "मी पुढे काय करावे?"),
    Q("Why is it taking long?", "इसमें देर क्यों हो रही है?", "उशीर का होत आहे?"),
    Q("Help me write a complaint", "शिकायत लिखने में मदद करें", "तक्रार लिहिण्यास मदत करा"),
  ] },
  { prefix: "/documents", suggestions: [
    Q("Which documents are missing?", "कौन से दस्तावेज़ बाकी हैं?", "कोणती कागदपत्रे बाकी आहेत?"),
    Q("How do I get an income certificate?", "आय प्रमाणपत्र कैसे मिलेगा?", "उत्पन्न दाखला कसा मिळेल?"),
    Q("Why was my document flagged?", "मेरे दस्तावेज़ पर निशान क्यों लगा?", "माझ्या कागदपत्रावर खूण का आली?"),
  ] },
  { prefix: "/notifications", suggestions: [
    Q("What does this notification mean?", "इस सूचना का क्या मतलब है?", "या सूचनेचा अर्थ काय?"),
    Q("How do I stop reminders?", "रिमाइंडर कैसे बंद करूँ?", "स्मरणे कशी बंद करू?"),
  ] },
  { prefix: "/help/scam", suggestions: [Q("How can I tell a scam message?", "धोखाधड़ी वाला संदेश कैसे पहचानूँ?", "फसवणुकीचा संदेश कसा ओळखू?")] },
  { prefix: "/help/notice", suggestions: [Q("Explain this notice simply", "इस नोटिस को आसान भाषा में समझाएँ", "ही नोटीस सोप्या भाषेत समजावा")] },
  { prefix: "/help/assistance", suggestions: [Q("Where can I get in-person help?", "मुझे सामने बैठकर मदद कहाँ मिलेगी?", "प्रत्यक्ष मदत कुठे मिळेल?")] },
  { prefix: "/help", suggestions: [
    Q("Is this message a scam?", "क्या यह संदेश धोखाधड़ी है?", "हा संदेश फसवणूक आहे का?"),
    Q("Where can I get in-person help?", "मुझे सामने बैठकर मदद कहाँ मिलेगी?", "प्रत्यक्ष मदत कुठे मिळेल?"),
  ] },
  { prefix: "/access", suggestions: [Q("What can a helper see?", "सहायक क्या देख सकता है?", "मदतनीस काय पाहू शकतो?")] },
];

/** Suggestions for the current route: page-registered first, then route defaults, then general questions. */
export function getSuggestions(pathname: string): LocalText[] {
  const registered = getPageHelp(pathname);
  if (registered?.suggestions.length) return registered.suggestions;
  let best: { prefix: string; suggestions: LocalText[] } | null = null;
  for (const d of DEFAULTS) {
    if (pathname === d.prefix || pathname.startsWith(d.prefix + "/")) if (!best || d.prefix.length > best.prefix.length) best = d;
  }
  return best?.suggestions ?? GENERAL;
}

/** Routes where the user fills in something form-like (used for proactive "stuck" help). */
const FORM_ROUTE_PREFIXES = ["/onboarding", "/apply", "/profile", "/documents/upload", "/family"];
const FORM_ROUTE_SUFFIXES = ["/edit", "/correction", "/grievance"];
export function isFormLikeRoute(pathname: string): boolean {
  if (FORM_ROUTE_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"))) return true;
  return pathname.startsWith("/applications/") && FORM_ROUTE_SUFFIXES.some((s) => pathname.endsWith(s));
}

/** Pull `{schemeId, applicationId}` out of the URL (and `?scheme=`). Pure. */
export function parseRouteIds(pathname: string, search = ""): { schemeId?: string; applicationId?: string; step?: string } {
  const out: { schemeId?: string; applicationId?: string; step?: string } = {};
  const sm = /^\/schemes\/([a-z0-9-]+)/.exec(pathname);
  if (sm) out.schemeId = sm[1];
  const am = /^\/applications\/([A-Za-z0-9-]+)(?:\/([a-z]+))?/.exec(pathname);
  if (am && am[1] !== "new") { out.applicationId = am[1]; if (am[2]) out.step = am[2]; }
  const q = /[?&]scheme=([a-z0-9-]+)/.exec(search);
  if (q) out.schemeId = q[1];
  const oq = /^\/onboarding(?:\/([a-z]+))?/.exec(pathname);
  if (oq) out.step = oq[1] ?? "questions";
  return out;
}
