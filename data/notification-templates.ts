import type { LocalText, NotificationKind } from "@/lib/types";

/**
 * Default trilingual notification templates (PRD 4.9). Wording rule: what happened, why it matters, ONE next action.
 * Placeholders: {scheme} {date} {days} {doc}. Templates never contain identity or bank numbers.
 */
export interface NotificationTemplate { kind: NotificationKind; title: LocalText; body: LocalText }

export const TEMPLATE_VARS = ["scheme", "date", "days", "doc"] as const;
export const SAMPLE_VARS: Record<(typeof TEMPLATE_VARS)[number], LocalText> = {
  scheme: { en: "Old Age Pension (sample)", hi: "वृद्धावस्था पेंशन (नमूना)", mr: "वृद्धापकाळ निवृत्तिवेतन (नमुना)" },
  date: { en: "20 Dec 2026", hi: "20 दिसंबर 2026", mr: "20 डिसेंबर 2026" },
  days: { en: "5", hi: "5", mr: "5" },
  doc: { en: "income certificate", hi: "आय प्रमाण पत्र", mr: "उत्पन्नाचा दाखला" },
};

export const DEFAULT_TEMPLATES: NotificationTemplate[] = [
  { kind: "new_match",
    title: { en: "A scheme may match you", hi: "एक योजना आपसे मेल खा सकती है", mr: "एक योजना तुमच्याशी जुळू शकते" },
    body: { en: "{scheme} may qualify for you based on your answers. Open it to see what is still needed.", hi: "आपके उत्तरों के आधार पर {scheme} के लिए आप पात्र हो सकते हैं। क्या बाकी है, यह देखने के लिए खोलें।", mr: "तुमच्या उत्तरांनुसार {scheme} साठी तुम्ही पात्र असू शकता. अजून काय हवे ते पाहण्यासाठी उघडा." } },
  { kind: "deadline",
    title: { en: "A deadline is close", hi: "अंतिम तिथि पास है", mr: "अंतिम मुदत जवळ आहे" },
    body: { en: "{scheme} closes on {date}. Continue your draft before then.", hi: "{scheme} {date} को बंद होगी। उससे पहले अपना मसौदा पूरा करें।", mr: "{scheme} {date} रोजी बंद होईल. त्यापूर्वी तुमचा मसुदा पूर्ण करा." } },
  { kind: "document",
    title: { en: "A document needs attention", hi: "एक दस्तावेज़ पर ध्यान दें", mr: "एका कागदपत्राकडे लक्ष द्या" },
    body: { en: "Your {doc} expires in {days} days. Upload a new copy to keep your drafts ready.", hi: "आपका {doc} {days} दिन में समाप्त होगा। मसौदे तैयार रखने के लिए नई प्रति अपलोड करें।", mr: "तुमचा {doc} {days} दिवसांत संपेल. मसुदे तयार ठेवण्यासाठी नवी प्रत अपलोड करा." } },
  { kind: "draft_reminder",
    title: { en: "Your draft is waiting", hi: "आपका मसौदा इंतज़ार कर रहा है", mr: "तुमचा मसुदा वाट पाहत आहे" },
    body: { en: "Your {scheme} draft is saved. Continue where you stopped.", hi: "आपका {scheme} मसौदा सहेजा हुआ है। जहाँ रुके थे वहीं से जारी रखें।", mr: "तुमचा {scheme} मसुदा जतन केला आहे. जिथे थांबला होता तिथून पुढे चला." } },
  { kind: "receipt",
    title: { en: "Demo receipt saved", hi: "डेमो रसीद सहेजी गई", mr: "डेमो पावती जतन केली" },
    body: { en: "Your sandbox application for {scheme} was recorded. This is a demo, not an official submission. Open it to keep the receipt.", hi: "{scheme} के लिए आपका सैंडबॉक्स आवेदन दर्ज हुआ। यह डेमो है, आधिकारिक जमा नहीं। रसीद सहेजने के लिए खोलें।", mr: "{scheme} साठीचा तुमचा सँडबॉक्स अर्ज नोंदवला गेला. हे डेमो आहे, अधिकृत सादरीकरण नाही. पावती जतन करण्यासाठी उघडा." } },
  { kind: "status",
    title: { en: "Status update", hi: "स्थिति अपडेट", mr: "स्थिती अपडेट" },
    body: { en: "There is a new status on your {scheme} application. Open it to read the details.", hi: "आपके {scheme} आवेदन की नई स्थिति आई है। विवरण पढ़ने के लिए खोलें।", mr: "तुमच्या {scheme} अर्जाची नवी स्थिती आली आहे. तपशील वाचण्यासाठी उघडा." } },
  { kind: "correction",
    title: { en: "A correction is needed", hi: "सुधार की ज़रूरत है", mr: "दुरुस्ती आवश्यक आहे" },
    body: { en: "The reviewer asked for a change to your {scheme} application. Make the correction by {date}.", hi: "समीक्षक ने आपके {scheme} आवेदन में बदलाव माँगा है। {date} तक सुधार करें।", mr: "तपासनीसाने तुमच्या {scheme} अर्जात बदल मागितला आहे. {date} पर्यंत दुरुस्ती करा." } },
  { kind: "delay",
    title: { en: "Taking longer than expected", hi: "उम्मीद से ज़्यादा समय लग रहा है", mr: "अपेक्षेपेक्षा जास्त वेळ लागत आहे" },
    body: { en: "Your {scheme} application is taking longer than usual. You can raise a query from the application page.", hi: "आपके {scheme} आवेदन में सामान्य से अधिक समय लग रहा है। आवेदन पृष्ठ से प्रश्न दर्ज कर सकते हैं।", mr: "तुमच्या {scheme} अर्जाला नेहमीपेक्षा जास्त वेळ लागत आहे. अर्जाच्या पानावरून तुम्ही चौकशी नोंदवू शकता." } },
  { kind: "decision",
    title: { en: "A decision was recorded", hi: "निर्णय दर्ज हुआ", mr: "निर्णय नोंदवला गेला" },
    body: { en: "A decision was recorded for your {scheme} application. Open it to read the reason and your options.", hi: "आपके {scheme} आवेदन पर निर्णय दर्ज हुआ है। कारण और विकल्प पढ़ने के लिए खोलें।", mr: "तुमच्या {scheme} अर्जावर निर्णय नोंदवला गेला आहे. कारण आणि पर्याय वाचण्यासाठी उघडा." } },
  { kind: "disbursement",
    title: { en: "Benefit payment update", hi: "लाभ भुगतान अपडेट", mr: "लाभ देयक अपडेट" },
    body: { en: "There is a payment update for {scheme}. Check your bank statement and record it in Saarthi.", hi: "{scheme} के भुगतान का अपडेट है। अपना बैंक विवरण जाँचें और सारथी में दर्ज करें।", mr: "{scheme} च्या देयकाचा अपडेट आहे. तुमचे बँक विवरण तपासा आणि सारथीमध्ये नोंदवा." } },
  { kind: "renewal",
    title: { en: "Renewal is due", hi: "नवीनीकरण का समय", mr: "नूतनीकरणाची वेळ" },
    body: { en: "{scheme} needs a renewal or re-verification by {date}. Start it now.", hi: "{scheme} का नवीनीकरण या पुन: सत्यापन {date} तक करना है। अभी शुरू करें।", mr: "{scheme} चे नूतनीकरण किंवा पुनर्पडताळणी {date} पर्यंत करायची आहे. आता सुरू करा." } },
  { kind: "family",
    title: { en: "Family update you agreed to", hi: "परिवार का अपडेट जिसकी आपने सहमति दी", mr: "कुटुंबाचा अपडेट ज्याला तुम्ही संमती दिली" },
    body: { en: "There is an update on an application you were allowed to follow. Open Shared with me to see it.", hi: "एक आवेदन का अपडेट है जिसे आप देख सकते हैं। देखने के लिए 'मेरे साथ साझा' खोलें।", mr: "तुम्हाला पाहण्याची परवानगी असलेल्या अर्जाचा अपडेट आहे. पाहण्यासाठी 'माझ्यासोबत शेअर केलेले' उघडा." } },
];

/** Guard: no identity / bank / contact data in a template. Returns a list of problem codes. */
export type TemplateProblem = "too_long" | "empty" | "long_number" | "contact" | "unknown_var";
export function validateTemplateText(text: string): TemplateProblem[] {
  const out: TemplateProblem[] = [];
  const t = text.trim();
  if (!t) return ["empty"];
  if (t.length > 280) out.push("too_long");
  if (/\d[\d\s-]{8,}\d/.test(t)) out.push("long_number"); // Aadhaar / bank / mobile shaped
  if (/[^\s@]+@[^\s@]+\.[^\s@]+/.test(t) || /https?:\/\//i.test(t)) out.push("contact");
  const vars = [...t.matchAll(/\{([a-zA-Z]+)\}/g)].map((m) => m[1]);
  if (vars.some((v) => !(TEMPLATE_VARS as readonly string[]).includes(v))) out.push("unknown_var");
  return out;
}
export function renderTemplate(text: string, vars: Record<string, string>): string {
  return text.replace(/\{([a-zA-Z]+)\}/g, (m, k: string) => vars[k] ?? m);
}
