import type { LocalText, Scheme } from "./types";

export type OfflineVisitRequirement = "online_only" | "optional_centre" | "offline_required";

export interface SchemeProcessInfo {
  requirement: OfflineVisitRequirement;
  centreName: LocalText;
  note: LocalText;
}

const OFFLINE_CENTRE_PATTERNS: { re: RegExp; name: LocalText }[] = [
  {
    re: /\b(gram\s*panchayat|gram\s*sabha)\b/i,
    name: { en: "Gram Panchayat / Municipal Office", hi: "ग्राम पंचायत / नगर कार्यालय", mr: "ग्रामपंचायत / नगर कार्यालय" },
  },
  {
    re: /\b(tehsil|tahsil|setu|aaple\s*sarkar|collector|taluka|sdo)\b/i,
    name: { en: "Tehsil / Aaple Sarkar Setu Kendra", hi: "तहसील / आपले सरकार सेतु केंद्र", mr: "तहसील / आपले सरकार सेतू केंद्र" },
  },
  {
    re: /\b(csc|common\s*service\s*cent(?:re|er)|maha[- ]?e[- ]?seva)\b/i,
    name: { en: "Common Service Centre (CSC)", hi: "कॉमन सर्विस सेंटर (CSC)", mr: "कॉमन सर्व्हिस सेंटर (CSC)" },
  },
  {
    re: /\b(bank\s*branch|lending\s*bank|public\s*sector\s*bank|bank)\b/i,
    name: { en: "Bank Branch", hi: "बैंक शाखा", mr: "बँक शाखा" },
  },
  {
    re: /\b(anganwadi|primary\s*health|phc|hospital|medical\s*board|jan\s*aushadhi|asha)\b/i,
    name: { en: "Health Centre / Anganwadi / Hospital", hi: "स्वास्थ्य केंद्र / आंगनवाड़ी / अस्पताल", mr: "आरोग्य केंद्र / अंगणवाडी / रुग्णालय" },
  },
  {
    re: /\b(divyang|disability\s*cent(?:re|er)|alimco|wcd|social\s*welfare|women\s*&\s*child|ulb|municipal|school|headmaster|college|institute)\b/i,
    name: { en: "Concerned Local / Department Office", hi: "संबंधित स्थानीय / विभागीय कार्यालय", mr: "संबंधित स्थानिक / विभागीय कार्यालय" },
  },
];

/**
 * Deterministically derives whether a scheme can be completed fully online,
 * optionally via an offline centre, or requires visiting an offline centre.
 */
export function getSchemeProcessInfo(scheme: Scheme): SchemeProcessInfo {
  const stepsText = scheme.howToApply.map((s) => s.en).join(" ");
  const hasPortalOrOnline = /\b(portal|online|mahadbt|nsp|nsap|epfo|umang|digilocker|skill\s*india|rojgar|swayamsiddha|nari\s*shakti|maan-dhan|app|ekyc|saarthi)\b/i.test(stepsText);
  const hasOrChoice = /\b(or\s+at|portal\s+or|online\s+or|or\s+through|or\s+visit|optionally)\b/i.test(stepsText);
  const matchedCentre = OFFLINE_CENTRE_PATTERNS.find((p) => p.re.test(stepsText));
  const explicitVisitOnly = /\b(visit\s+nearest|apply\s+at|register\s+at|register\s+through|submit\s+.*\b(office|centre|sabha|panchayat|anganwadi|camp)\b|biometric\s+registration\s+at|through\s+school\s+headmaster|through\s+anganwadi|with\s+gram\s+sabha|opt\s+in\s+via\s+your\s+bank)\b/i.test(stepsText);
  const mentionsInPersonVerification = /\b(verify|verification|biometric|in[- ]person|inspect|camp)\b/i.test(stepsText) && Boolean(matchedCentre);

  if (matchedCentre && !hasOrChoice && (explicitVisitOnly || !hasPortalOrOnline || mentionsInPersonVerification)) {
    return {
      requirement: "offline_required",
      centreName: matchedCentre.name,
      note: {
        en: `Includes an in-person step or local verification at ${matchedCentre.name.en}. Carry original documents when you visit.`,
        hi: `इसमें ${matchedCentre.name.hi} पर प्रत्यक्ष प्रक्रिया या सत्यापन शामिल है। जाते समय मूल दस्तावेज़ साथ रखें।`,
        mr: `यामध्ये ${matchedCentre.name.mr} येथे प्रत्यक्ष टप्पा किंवा पडताळणी समाविष्ट आहे. जाताना मूळ कागदपत्रे सोबत ठेवा.`,
      },
    };
  }

  if (matchedCentre || scheme.capability === "handoff") {
    const centre = matchedCentre?.name ?? {
      en: "Common Service Centre (CSC) / Setu Kendra",
      hi: "कॉमन सर्विस सेंटर (CSC) / सेतु केंद्र",
      mr: "कॉमन सर्व्हिस सेंटर (CSC) / सेतू केंद्र",
    };
    return {
      requirement: "optional_centre",
      centreName: centre,
      note: {
        en: `You can prepare and submit online, or visit a nearby ${centre.en} if you need biometric eKYC or guided help.`,
        hi: `आप ऑनलाइन आवेदन कर सकते हैं, या बायोमेट्रिक ई-केवाईसी व मदद के लिए नज़दीकी ${centre.hi} जा सकते हैं।`,
        mr: `तुम्ही ऑनलाइन अर्ज करू शकता, किंवा बायोमेट्रिक ई-केवायसी व मदतीसाठी जवळच्या ${centre.mr} येथे जाऊ शकता.`,
      },
    };
  }

  return {
    requirement: "online_only",
    centreName: {
      en: "Online via Saarthi / Official Portal",
      hi: "सारथी / आधिकारिक पोर्टल पर ऑनलाइन",
      mr: "सारथी / अधिकृत पोर्टलवर ऑनलाइन",
    },
    note: {
      en: "No offline centre visit is required. Complete your form and upload documents online.",
      hi: "किसी ऑफ़लाइन केंद्र जाने की आवश्यकता नहीं है। फ़ॉर्म भरकर दस्तावेज़ ऑनलाइन अपलोड करें।",
      mr: "कोणत्याही ऑफलाइन केंद्रावर जाण्याची गरज नाही. अर्ज भरून कागदपत्रे ऑनलाइन अपलोड करा.",
    },
  };
}
