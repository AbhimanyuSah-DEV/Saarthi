import type { Locale, LocalText } from "@/lib/types";

/**
 * Hindi / Marathi renderings of seed-catalogue strings that only carry English (document reasons, conditions, apply steps).
 * Keyed by the exact English text so data stays untouched; falls back to English when a string is not listed.
 */
type HM = readonly [hi: string, mr: string];
const T: Record<string, HM> = {
  // document reasons
  "Identity proof": ["पहचान प्रमाण", "ओळखीचा पुरावा"],
  "Account for benefit transfer": ["लाभ हस्तांतरण के लिए खाता", "लाभ हस्तांतरणासाठी खाते"],
  "Passport-size photograph for the form": ["फ़ॉर्म के लिए पासपोर्ट आकार का फ़ोटो", "अर्जासाठी पासपोर्ट आकाराचे छायाचित्र"],
  "Proof of landholding": ["भूमि स्वामित्व का प्रमाण", "जमीन धारणेचा पुरावा"],
  "Address verification": ["पते का सत्यापन", "पत्त्याची पडताळणी"],
  "Proof of age (60+)": ["आयु का प्रमाण (60+)", "वयाचा पुरावा (60+)"],
  "Proof of BPL status": ["बीपीएल स्थिति का प्रमाण", "बीपीएल स्थितीचा पुरावा"],
  "Proof of husband's death": ["पति की मृत्यु का प्रमाण", "पतीच्या मृत्यूचा पुरावा"],
  "Proof of age": ["आयु का प्रमाण", "वयाचा पुरावा"],
  "BPL status": ["बीपीएल स्थिति", "बीपीएल स्थिती"],
  "Proof of disability percentage": ["दिव्यांगता प्रतिशत का प्रमाण", "दिव्यांगत्वाच्या टक्केवारीचा पुरावा"],
  "Proof of age (65+)": ["आयु का प्रमाण (65+)", "वयाचा पुरावा (65+)"],
  "Income below the limit": ["आय सीमा से कम होने का प्रमाण", "उत्पन्न मर्यादेपेक्षा कमी असल्याचा पुरावा"],
  "Proof of Maharashtra residence": ["महाराष्ट्र निवास का प्रमाण", "महाराष्ट्रातील रहिवासाचा पुरावा"],
  "Proof of category": ["श्रेणी का प्रमाण", "प्रवर्गाचा पुरावा"],
  "Family income below the limit": ["परिवार की आय सीमा से कम", "कुटुंबाचे उत्पन्न मर्यादेपेक्षा कमी"],
  "Proof of current admission": ["वर्तमान प्रवेश का प्रमाण", "सध्याच्या प्रवेशाचा पुरावा"],
  "Previous qualification": ["पिछली योग्यता", "मागील पात्रता"],
  "Family income proof": ["परिवार की आय का प्रमाण", "कुटुंबाच्या उत्पन्नाचा पुरावा"],
  "Previous class marksheet": ["पिछली कक्षा की अंकतालिका", "मागील इयत्तेची गुणपत्रिका"],
  "School bonafide": ["स्कूल बोनाफ़ाइड प्रमाणपत्र", "शाळेचा बोनाफाईड दाखला"],
  "Priority household proof": ["प्राथमिकता परिवार का प्रमाण", "प्राधान्य कुटुंबाचा पुरावा"],
  "Rural address": ["ग्रामीण पता", "ग्रामीण पत्ता"],
  "Site ownership where applicable": ["जहाँ लागू हो, भूखंड का स्वामित्व", "लागू असल्यास जागेची मालकी"],
  "If you will build on your own land": ["यदि आप अपनी भूमि पर निर्माण करेंगे", "तुम्ही स्वतःच्या जमिनीवर बांधकाम करणार असाल तर"],
  "Family membership proof": ["परिवार की सदस्यता का प्रमाण", "कुटुंब सदस्यत्वाचा पुरावा"],
  "Address": ["पता", "पत्ता"],
  "Ration card (category)": ["राशन कार्ड (श्रेणी)", "रेशन कार्ड (प्रवर्ग)"],
  "Maharashtra residence": ["महाराष्ट्र निवास", "महाराष्ट्रातील रहिवास"],
  "BPL / priority household": ["बीपीएल / प्राथमिकता परिवार", "बीपीएल / प्राधान्य कुटुंब"],
  "Address proof": ["पते का प्रमाण", "पत्त्याचा पुरावा"],
  "Photograph for the job card": ["जॉब कार्ड के लिए फ़ोटो", "जॉब कार्डसाठी छायाचित्र"],
  "Residence in the gram panchayat": ["ग्राम पंचायत में निवास", "ग्रामपंचायतीतील रहिवास"],
  "Girl child's birth certificate": ["बालिका का जन्म प्रमाणपत्र", "मुलीचा जन्म दाखला"],
  "Guardian identity": ["अभिभावक की पहचान", "पालकाची ओळख"],
  "Guardian address": ["अभिभावक का पता", "पालकाचा पत्ता"],
  "Mother-child protection (MCP) card": ["मातृ-शिशु सुरक्षा (एमसीपी) कार्ड", "माता-बाल संरक्षण (एमसीपी) कार्ड"],
  // how to apply
  "Register on the PM-KISAN portal or at a Common Service Centre.": ["पीएम-किसान पोर्टल पर या कॉमन सर्विस सेंटर पर पंजीकरण करें।", "पीएम-किसान पोर्टलवर किंवा कॉमन सर्व्हिस सेंटरवर नोंदणी करा."],
  "Enter land details and bank account.": ["भूमि का विवरण और बैंक खाता दर्ज करें।", "जमिनीचा तपशील आणि बँक खाते भरा."],
  "Complete eKYC and submit for state verification.": ["ई-केवाईसी पूरा करें और राज्य सत्यापन के लिए जमा करें।", "ई-केवायसी पूर्ण करा आणि राज्य पडताळणीसाठी सादर करा."],
  "Apply at your gram panchayat / municipal office or state NSAP portal.": ["अपनी ग्राम पंचायत / नगर कार्यालय या राज्य एनएसएपी पोर्टल पर आवेदन करें।", "तुमच्या ग्रामपंचायत / नगरपालिका कार्यालयात किंवा राज्य एनएसएपी पोर्टलवर अर्ज करा."],
  "Submit age and BPL proof with bank details.": ["आयु और बीपीएल प्रमाण के साथ बैंक विवरण जमा करें।", "वय व बीपीएल पुराव्यासह बँक तपशील सादर करा."],
  "Await verification by the district authority.": ["ज़िला प्राधिकरण द्वारा सत्यापन की प्रतीक्षा करें।", "जिल्हा प्राधिकरणाच्या पडताळणीची प्रतीक्षा करा."],
  "Apply at your local body office or state NSAP portal.": ["अपने स्थानीय निकाय कार्यालय या राज्य एनएसएपी पोर्टल पर आवेदन करें।", "तुमच्या स्थानिक स्वराज्य संस्था कार्यालयात किंवा राज्य एनएसएपी पोर्टलवर अर्ज करा."],
  "Attach death certificate and BPL proof.": ["मृत्यु प्रमाणपत्र और बीपीएल प्रमाण संलग्न करें।", "मृत्यू दाखला आणि बीपीएल पुरावा जोडा."],
  "Await verification.": ["सत्यापन की प्रतीक्षा करें।", "पडताळणीची प्रतीक्षा करा."],
  "Apply through your local body or state NSAP portal.": ["अपने स्थानीय निकाय या राज्य एनएसएपी पोर्टल के माध्यम से आवेदन करें।", "तुमच्या स्थानिक स्वराज्य संस्थेमार्फत किंवा राज्य एनएसएपी पोर्टलवर अर्ज करा."],
  "Attach the disability certificate.": ["दिव्यांगता प्रमाणपत्र संलग्न करें।", "दिव्यांग प्रमाणपत्र जोडा."],
  "Await medical verification if requested.": ["माँगे जाने पर चिकित्सा सत्यापन की प्रतीक्षा करें।", "मागितल्यास वैद्यकीय पडताळणीची प्रतीक्षा करा."],
  "Apply at your tehsil office or via the Aaple Sarkar portal.": ["अपने तहसील कार्यालय में या आपले सरकार पोर्टल से आवेदन करें।", "तुमच्या तहसील कार्यालयात किंवा आपले सरकार पोर्टलवर अर्ज करा."],
  "Attach age, income and residence proof.": ["आयु, आय और निवास का प्रमाण संलग्न करें।", "वय, उत्पन्न आणि रहिवासाचा पुरावा जोडा."],
  "Await tehsildar verification.": ["तहसीलदार के सत्यापन की प्रतीक्षा करें।", "तहसीलदारांच्या पडताळणीची प्रतीक्षा करा."],
  "Register on the National Scholarship Portal / MahaDBT.": ["राष्ट्रीय छात्रवृत्ति पोर्टल / महाडीबीटी पर पंजीकरण करें।", "राष्ट्रीय शिष्यवृत्ती पोर्टल / महाडीबीटीवर नोंदणी करा."],
  "Fill the application and upload documents.": ["आवेदन भरें और दस्तावेज़ अपलोड करें।", "अर्ज भरा आणि कागदपत्रे अपलोड करा."],
  "Submit and track institute and department verification.": ["जमा करें और संस्था व विभाग के सत्यापन को ट्रैक करें।", "सादर करा आणि संस्था व विभागाची पडताळणी तपासत राहा."],
  "Apply via the National Scholarship Portal.": ["राष्ट्रीय छात्रवृत्ति पोर्टल के माध्यम से आवेदन करें।", "राष्ट्रीय शिष्यवृत्ती पोर्टलद्वारे अर्ज करा."],
  "Submit school and income details.": ["स्कूल और आय का विवरण जमा करें।", "शाळा आणि उत्पन्नाचा तपशील सादर करा."],
  "Selection is merit-based as per the scheme notice.": ["चयन योजना की सूचना के अनुसार मेधा पर आधारित है।", "निवड योजनेच्या सूचनेनुसार गुणवत्तेवर आधारित आहे."],
  "Selection is from the awaas+ / SECC beneficiary list via the gram panchayat.": ["चयन ग्राम पंचायत के माध्यम से आवास+ / एसईसीसी लाभार्थी सूची से होता है।", "निवड ग्रामपंचायतीमार्फत आवास+ / एसईसीसी लाभार्थी यादीतून होते."],
  "Confirm your name with the gram sevak.": ["ग्राम सेवक से अपना नाम सूची में पक्का करें।", "ग्रामसेवकाकडे तुमचे नाव यादीत आहे का ते तपासा."],
  "Submit bank and ID details for the instalments.": ["किस्तों के लिए बैंक और पहचान का विवरण जमा करें।", "हप्त्यांसाठी बँक व ओळखीचा तपशील सादर करा."],
  "Check your family on the PM-JAY beneficiary portal using mobile number.": ["मोबाइल नंबर से पीएम-जेएवाई लाभार्थी पोर्टल पर अपना परिवार जाँचें।", "मोबाइल क्रमांकाने पीएम-जेएवाय लाभार्थी पोर्टलवर तुमचे कुटुंब तपासा."],
  "Complete eKYC at a Common Service Centre or empanelled hospital.": ["कॉमन सर्विस सेंटर या सूचीबद्ध अस्पताल में ई-केवाईसी पूरा करें।", "कॉमन सर्व्हिस सेंटर किंवा सूचिबद्ध रुग्णालयात ई-केवायसी पूर्ण करा."],
  "Collect your Ayushman card.": ["अपना आयुष्मान कार्ड प्राप्त करें।", "तुमचे आयुष्मान कार्ड घ्या."],
  "Visit an empanelled hospital's Arogyamitra desk with your documents.": ["अपने दस्तावेज़ लेकर किसी सूचीबद्ध अस्पताल के आरोग्यमित्र डेस्क पर जाएँ।", "कागदपत्रे घेऊन सूचिबद्ध रुग्णालयाच्या आरोग्यमित्र कक्षात जा."],
  "Eligibility is checked on the spot.": ["पात्रता की जाँच वहीं की जाती है।", "पात्रतेची तपासणी जागेवरच केली जाते."],
  "Treatment is cashless where eligible.": ["पात्र होने पर इलाज नकदरहित होता है।", "पात्र असल्यास उपचार रोकडरहित मिळतात."],
  "Apply at a nearby LPG distributor or the PMUY portal.": ["नज़दीकी एलपीजी वितरक के पास या पीएमयूवाई पोर्टल पर आवेदन करें।", "जवळच्या एलपीजी वितरकाकडे किंवा पीएमयूवाय पोर्टलवर अर्ज करा."],
  "Submit KYC and BPL proof.": ["केवाईसी और बीपीएल प्रमाण जमा करें।", "केवायसी आणि बीपीएल पुरावा सादर करा."],
  "Connection is issued after verification.": ["सत्यापन के बाद कनेक्शन जारी किया जाता है।", "पडताळणीनंतर जोडणी दिली जाते."],
  "Apply for a job card at your gram panchayat.": ["अपनी ग्राम पंचायत में जॉब कार्ड के लिए आवेदन करें।", "तुमच्या ग्रामपंचायतीत जॉब कार्डसाठी अर्ज करा."],
  "Request work in writing when needed.": ["ज़रूरत पड़ने पर लिखित में काम माँगें।", "गरज असेल तेव्हा लेखी स्वरूपात काम मागा."],
  "Wages are paid to your bank account.": ["मज़दूरी आपके बैंक खाते में दी जाती है।", "मजुरी तुमच्या बँक खात्यात जमा केली जाते."],
  "Visit your bank branch or net-banking and choose the pension amount.": ["अपनी बैंक शाखा या नेट-बैंकिंग पर जाकर पेंशन राशि चुनें।", "तुमच्या बँक शाखेत किंवा नेट-बँकिंगवर जाऊन पेन्शनची रक्कम निवडा."],
  "Set auto-debit from your savings account.": ["अपने बचत खाते से ऑटो-डेबिट सेट करें।", "तुमच्या बचत खात्यातून ऑटो-डेबिट सुरू करा."],
  "Contributions continue until age 60.": ["अंशदान 60 वर्ष की आयु तक जारी रहता है।", "अंशदान वयाच्या 60 वर्षांपर्यंत सुरू राहते."],
  "Visit a post office or authorised bank with the guardian's ID.": ["अभिभावक की पहचान लेकर डाकघर या अधिकृत बैंक जाएँ।", "पालकाचे ओळखपत्र घेऊन टपाल कार्यालयात किंवा अधिकृत बँकेत जा."],
  "Open the account with the minimum deposit.": ["न्यूनतम जमा राशि के साथ खाता खोलें।", "किमान ठेवीसह खाते उघडा."],
  "Deposit regularly as per the scheme rules.": ["योजना के नियमों के अनुसार नियमित जमा करें।", "योजनेच्या नियमांनुसार नियमित ठेव ठेवा."],
  "Register at your Anganwadi or health centre.": ["अपने आँगनवाड़ी या स्वास्थ्य केंद्र में पंजीकरण करें।", "तुमच्या अंगणवाडी किंवा आरोग्य केंद्रात नोंदणी करा."],
  "Submit the MCP card and bank details.": ["एमसीपी कार्ड और बैंक विवरण जमा करें।", "एमसीपी कार्ड आणि बँक तपशील सादर करा."],
  "Instalments are paid after each health check-up.": ["हर स्वास्थ्य जाँच के बाद किस्त दी जाती है।", "प्रत्येक आरोग्य तपासणीनंतर हप्ता दिला जातो."],
};

/** Localised text for seed LocalText: uses its own hi/mr when present, else the table above, else English. */
export function seedText(text: LocalText | undefined, locale: Locale): string {
  if (!text) return "";
  if (locale === "en") return text.en;
  const own = text[locale];
  if (own) return own;
  const hit = T[text.en];
  return hit ? hit[locale === "hi" ? 0 : 1] : text.en;
}
