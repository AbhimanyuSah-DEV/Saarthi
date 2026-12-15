import type { LocalText } from "@/lib/types";

/**
 * Small trilingual glossary for government notices (PURE data). `patterns` are matched against the notice text;
 * `term` is how the term is written in each language; `meaning` is a plain-language explanation. Wording is
 * deliberately cautious: it explains what a term usually means, it never decides an outcome for the person.
 */
export type NoticeTermId =
  | "ekyc" | "aadhaar_seeding" | "bank_mismatch" | "dbt_npci" | "income_certificate" | "caste_certificate" | "domicile"
  | "verification" | "rejection" | "appeal" | "correction" | "missing_documents" | "life_certificate" | "hearing"
  | "instalment" | "suspension" | "recovery" | "approval_mention";

export interface GlossaryEntry { id: NoticeTermId; patterns: RegExp[]; term: LocalText; meaning: LocalText }

export const GLOSSARY: GlossaryEntry[] = [
  {
    id: "ekyc", patterns: [/\be-?kyc\b|\bkyc\b|केवाईसी|केवायसी/iu],
    term: { en: "e-KYC", hi: "ई-केवाईसी", mr: "ई-केवायसी" },
    meaning: {
      en: "Electronic identity confirmation, usually with Aadhaar and an OTP or fingerprint, to show the beneficiary is a real, current person.",
      hi: "आधार और ओटीपी या फ़िंगरप्रिंट से पहचान की ऑनलाइन पुष्टि, ताकि पता चले कि लाभार्थी वास्तविक और मौजूदा व्यक्ति है।",
      mr: "आधार आणि ओटीपी किंवा बोटांच्या ठशाने केली जाणारी ऑनलाइन ओळख पडताळणी, म्हणजे लाभार्थी खरी व सध्याची व्यक्ती असल्याची खात्री.",
    },
  },
  {
    id: "aadhaar_seeding", patterns: [/aadhaar\s*(?:seeding|seeded|linking|linked|link)|\bseeding\b|आधार\s*(?:सीडिंग|सिडिंग|लिंक|जोड)/iu],
    term: { en: "Aadhaar seeding / linking", hi: "आधार सीडिंग / लिंकिंग", mr: "आधार सीडिंग / जोडणी" },
    meaning: {
      en: "Linking your Aadhaar number to your bank account or scheme record so that payments and identity can be matched.",
      hi: "आपका आधार नंबर बैंक खाते या योजना के रिकॉर्ड से जोड़ना, ताकि भुगतान और पहचान का मिलान हो सके।",
      mr: "तुमचा आधार क्रमांक बँक खाते किंवा योजनेच्या नोंदीशी जोडणे, म्हणजे पैसे व ओळख यांची जुळवणी होते.",
    },
  },
  {
    id: "bank_mismatch", patterns: [/(?:bank|account)[^.\n]{0,30}(?:mismatch|does not match|not match|invalid|inactive|closed|incorrect)|(?:mismatch|invalid|inactive)[^.\n]{0,20}(?:bank|account)|खाता[^.\n]{0,25}(?:मेल नहीं|गलत|निष्क्रिय|बंद)|खाते[^.\n]{0,25}(?:जुळत नाही|चुकीचे|निष्क्रिय|बंद)/iu],
    term: { en: "Bank account mismatch", hi: "बैंक खाता मेल नहीं खाना", mr: "बँक खाते जुळत नसणे" },
    meaning: {
      en: "The bank details (name, account number or IFSC) on record do not match the bank's records, so payment may fail until they are corrected.",
      hi: "रिकॉर्ड में दिए बैंक विवरण (नाम, खाता संख्या या आईएफ़एससी) बैंक के रिकॉर्ड से मेल नहीं खाते, इसलिए सुधार होने तक भुगतान रुक सकता है।",
      mr: "नोंदीतील बँक तपशील (नाव, खाते क्रमांक किंवा आयएफएससी) बँकेच्या नोंदींशी जुळत नाहीत, त्यामुळे दुरुस्ती होईपर्यंत पैसे येणे थांबू शकते.",
    },
  },
  {
    id: "dbt_npci", patterns: [/\bnpci\b|\bdbt\b|direct benefit transfer|एनपीसीआई|डीबीटी|प्रत्यक्ष लाभ/iu],
    term: { en: "DBT / NPCI mapping", hi: "डीबीटी / एनपीसीआई मैपिंग", mr: "डीबीटी / एनपीसीआय मॅपिंग" },
    meaning: {
      en: "Direct Benefit Transfer sends money straight to your bank account. NPCI mapping links your Aadhaar to the account that should receive it.",
      hi: "डीबीटी में पैसा सीधे आपके बैंक खाते में आता है। एनपीसीआई मैपिंग आपके आधार को उस खाते से जोड़ती है जिसमें पैसा आना है।",
      mr: "डीबीटीमध्ये पैसे थेट तुमच्या बँक खात्यात येतात. एनपीसीआय मॅपिंगमुळे तुमचा आधार त्या खात्याशी जोडला जातो.",
    },
  },
  {
    id: "income_certificate", patterns: [/income (?:certificate|proof)|उत्पन्न(?:ाचा)? (?:प्रमाणपत्र|दाखला)|आय प्रमाण ?पत्र|आय का प्रमाण/iu],
    term: { en: "Income certificate", hi: "आय प्रमाणपत्र", mr: "उत्पन्नाचा दाखला" },
    meaning: {
      en: "A document from the revenue office stating your family's yearly income. Many schemes use it to check income limits.",
      hi: "राजस्व कार्यालय का दस्तावेज़ जिसमें परिवार की वार्षिक आय लिखी होती है। कई योजनाएँ आय-सीमा जाँचने के लिए इसे माँगती हैं।",
      mr: "महसूल कार्यालयाकडून मिळणारा दाखला ज्यात कुटुंबाचे वार्षिक उत्पन्न लिहिलेले असते. अनेक योजना उत्पन्न मर्यादा तपासण्यासाठी तो मागतात.",
    },
  },
  {
    id: "caste_certificate", patterns: [/caste (?:certificate|validity)|जाति प्रमाण ?पत्र|जात प्रमाणपत्र|जात वैधता/iu],
    term: { en: "Caste certificate / validity", hi: "जाति प्रमाणपत्र", mr: "जात प्रमाणपत्र / वैधता" },
    meaning: {
      en: "Official proof of your category, needed for schemes reserved for particular categories.",
      hi: "आपकी श्रेणी का आधिकारिक प्रमाण, जो किसी विशेष श्रेणी के लिए बनी योजनाओं में चाहिए होता है।",
      mr: "तुमच्या प्रवर्गाचा अधिकृत पुरावा, विशिष्ट प्रवर्गासाठी असलेल्या योजनांसाठी लागतो.",
    },
  },
  {
    id: "domicile", patterns: [/domicile|residence certificate|resident certificate|अधिवास|निवास प्रमाण|रहिवासी दाखला/iu],
    term: { en: "Domicile / residence certificate", hi: "अधिवास / निवास प्रमाणपत्र", mr: "अधिवास / रहिवासी दाखला" },
    meaning: {
      en: "Proof that you live in a state or district, often asked for state-level schemes.",
      hi: "इस बात का प्रमाण कि आप किसी राज्य या ज़िले के निवासी हैं; राज्य की योजनाओं में अक्सर माँगा जाता है।",
      mr: "तुम्ही एखाद्या राज्याचे किंवा जिल्ह्याचे रहिवासी असल्याचा पुरावा; राज्याच्या योजनांमध्ये अनेकदा मागितला जातो.",
    },
  },
  {
    id: "verification", patterns: [/\bverif(?:y|ied|ication)\b|सत्यापन|पडताळणी|तपासणी/iu],
    term: { en: "Verification", hi: "सत्यापन", mr: "पडताळणी" },
    meaning: {
      en: "The department is checking your details or documents. It is a step in the process, not a final decision.",
      hi: "विभाग आपके विवरण या दस्तावेज़ों की जाँच कर रहा है। यह प्रक्रिया का एक चरण है, अंतिम निर्णय नहीं।",
      mr: "विभाग तुमचे तपशील किंवा कागदपत्रे तपासत आहे. हा प्रक्रियेतील एक टप्पा आहे, अंतिम निर्णय नाही.",
    },
  },
  {
    id: "rejection", patterns: [/\brejected\b|\brejection\b|not approved|disqualif|अस्वीकृत|खारिज|निरस्त|नामंजूर|फेटाळ/iu],
    term: { en: "Rejection", hi: "अस्वीकृति", mr: "नामंजूर / फेटाळले" },
    meaning: {
      en: "The notice appears to say the application was not accepted. Look for the stated reason and whether you can correct it or appeal.",
      hi: "सूचना से लगता है कि आवेदन स्वीकार नहीं हुआ। बताया गया कारण देखें और यह भी कि सुधार या अपील की जा सकती है या नहीं।",
      mr: "सूचनेवरून अर्ज स्वीकारला गेला नाही असे दिसते. सांगितलेले कारण पाहा आणि दुरुस्ती किंवा अपील करता येते का ते तपासा.",
    },
  },
  {
    id: "appeal", patterns: [/\bappeal\b|review petition|reconsider|अपील|पुनर्विचार|अपिल|पुनर्विलोकन/iu],
    term: { en: "Appeal", hi: "अपील", mr: "अपील" },
    meaning: {
      en: "A formal request asking a higher officer to look at a decision again. It usually has a time limit.",
      hi: "किसी निर्णय पर वरिष्ठ अधिकारी से दोबारा विचार करने का औपचारिक अनुरोध। इसकी आमतौर पर समय-सीमा होती है।",
      mr: "एखाद्या निर्णयावर वरिष्ठ अधिकाऱ्याने पुन्हा विचार करावा यासाठी केलेली औपचारिक विनंती. यासाठी सहसा मुदत असते.",
    },
  },
  {
    id: "correction", patterns: [/\bcorrect(?:ion|ed)?\b|\bresubmit\b|\bre-submit\b|\brectif|discrepanc|सुधार|दुरुस्ती|त्रुटि|त्रुटी|पुनः जमा|पुन्हा सादर/iu],
    term: { en: "Correction / resubmission", hi: "सुधार / पुनः जमा", mr: "दुरुस्ती / पुन्हा सादर करणे" },
    meaning: {
      en: "Something in the application needs fixing and sending again. The original is kept; a corrected version is added.",
      hi: "आवेदन में कुछ सुधारकर दोबारा भेजना है। मूल आवेदन सुरक्षित रहता है; सुधारा हुआ संस्करण जुड़ता है।",
      mr: "अर्जात काही दुरुस्त करून पुन्हा पाठवायचे आहे. मूळ अर्ज तसाच राहतो; दुरुस्त केलेली आवृत्ती जोडली जाते.",
    },
  },
  {
    id: "missing_documents", patterns: [/(?:missing|pending|required|incomplete|not (?:uploaded|submitted))[^.\n]{0,20}(?:document|certificate|proof)|documents? (?:are |is )?(?:missing|pending|required)|दस्तावेज़?[^.\n]{0,20}(?:अधूरे|लंबित|आवश्यक|नहीं)|कागदपत्रे[^.\n]{0,20}(?:अपूर्ण|प्रलंबित|आवश्यक)/iu],
    term: { en: "Missing documents", hi: "दस्तावेज़ अधूरे", mr: "कागदपत्रे अपूर्ण" },
    meaning: {
      en: "One or more documents were not received or could not be read. Send them again before the date given.",
      hi: "एक या अधिक दस्तावेज़ नहीं मिले या पढ़े नहीं जा सके। बताई गई तारीख से पहले उन्हें दोबारा भेजें।",
      mr: "एक किंवा अधिक कागदपत्रे मिळाली नाहीत किंवा वाचता आली नाहीत. दिलेल्या तारखेपूर्वी ती पुन्हा पाठवा.",
    },
  },
  {
    id: "life_certificate", patterns: [/life certificate|jeevan pramaan|जीवन प्रमाण|हयातीचा/iu],
    term: { en: "Life certificate", hi: "जीवन प्रमाण पत्र", mr: "हयातीचा दाखला" },
    meaning: {
      en: "Yearly proof that a pension holder is alive, needed so that the pension continues.",
      hi: "पेंशनधारक के जीवित होने का वार्षिक प्रमाण, ताकि पेंशन चलती रहे।",
      mr: "पेन्शनधारक हयात असल्याचा वार्षिक पुरावा, जेणेकरून पेन्शन सुरू राहते.",
    },
  },
  {
    id: "hearing", patterns: [/\bhearing\b|personal appearance|appear (?:before|in person)|सुनवाई|सुनावणी|व्यक्तिशः उपस्थित|प्रत्यक्ष हजर/iu],
    term: { en: "Hearing / personal appearance", hi: "सुनवाई / व्यक्तिगत उपस्थिति", mr: "सुनावणी / प्रत्यक्ष हजर राहणे" },
    meaning: {
      en: "You are asked to attend an office on a given date to explain or show documents.",
      hi: "आपसे किसी तारीख को कार्यालय में आकर अपनी बात रखने या दस्तावेज़ दिखाने को कहा गया है।",
      mr: "तुम्हाला ठरलेल्या तारखेला कार्यालयात येऊन म्हणणे मांडण्यास किंवा कागदपत्रे दाखवण्यास सांगितले आहे.",
    },
  },
  {
    id: "instalment", patterns: [/instal?lment|किस्त|हप्ता/iu],
    term: { en: "Instalment", hi: "किस्त", mr: "हप्ता" },
    meaning: {
      en: "One part of a benefit that is paid in several parts over time.",
      hi: "लाभ का वह हिस्सा जो कई बार में, समय-समय पर दिया जाता है।",
      mr: "लाभ अनेक टप्प्यांत दिला जातो तेव्हा त्यातील एक भाग.",
    },
  },
  {
    id: "suspension", patterns: [/\bsuspend(?:ed)?\b|on hold|withheld|स्थगित|थांबवले|रोक दी/iu],
    term: { en: "Suspended / on hold", hi: "स्थगित / रोका गया", mr: "स्थगित / थांबवले" },
    meaning: {
      en: "Payments or processing are paused, often until you complete a pending step such as verification.",
      hi: "भुगतान या प्रक्रिया रोकी गई है, अक्सर सत्यापन जैसा कोई लंबित चरण पूरा होने तक।",
      mr: "पैसे किंवा प्रक्रिया थांबवली आहे, अनेकदा पडताळणीसारखा प्रलंबित टप्पा पूर्ण होईपर्यंत.",
    },
  },
  {
    id: "recovery", patterns: [/\brecover(?:y|ed)\b|वसूली|वसुली/iu],
    term: { en: "Recovery of amount", hi: "राशि की वसूली", mr: "रकमेची वसुली" },
    meaning: {
      en: "The notice may be asking for money already paid to be returned. Do not pay anyone directly; confirm with the office named on the notice first.",
      hi: "सूचना में पहले दी गई राशि लौटाने को कहा गया हो सकता है। किसी को सीधे भुगतान न करें; पहले सूचना में लिखे कार्यालय से पुष्टि करें।",
      mr: "आधी दिलेली रक्कम परत करण्यास सांगितले असू शकते. कोणालाही थेट पैसे देऊ नका; आधी सूचनेवरील कार्यालयाकडे खात्री करा.",
    },
  },
  {
    id: "approval_mention", patterns: [/(?<!not |un|dis)\b(?:approved|sanctioned)\b|(?<!अ)स्वीकृत|(?<!ना)मंजूर/iu],
    term: { en: "Approval mentioned", hi: "स्वीकृति का उल्लेख", mr: "मंजुरीचा उल्लेख" },
    meaning: {
      en: "The text mentions approval. Saarthi cannot confirm this: check the status on the official portal.",
      hi: "पाठ में स्वीकृति का उल्लेख है। सारथी इसकी पुष्टि नहीं कर सकता; आधिकारिक पोर्टल पर स्थिति जाँचें।",
      mr: "मजकुरात मंजुरीचा उल्लेख आहे. सारथी याची खात्री देऊ शकत नाही; अधिकृत पोर्टलवर स्थिती तपासा.",
    },
  },
];
