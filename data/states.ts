import type { LocalText } from "@/lib/types";

/** Indian states and union territories. `value` is the English name (the eligibility engine compares it, e.g. "Maharashtra"). */
export interface StateDef { value: string; label: LocalText }

const s = (value: string, hi: string, mr: string = hi): StateDef => ({ value, label: { en: value, hi, mr } });

export const STATES: StateDef[] = [
  s("Andhra Pradesh", "आंध्र प्रदेश"),
  s("Arunachal Pradesh", "अरुणाचल प्रदेश"),
  s("Assam", "असम", "आसाम"),
  s("Bihar", "बिहार"),
  s("Chhattisgarh", "छत्तीसगढ़", "छत्तीसगड"),
  s("Goa", "गोवा"),
  s("Gujarat", "गुजरात", "गुजरात"),
  s("Haryana", "हरियाणा"),
  s("Himachal Pradesh", "हिमाचल प्रदेश"),
  s("Jharkhand", "झारखंड"),
  s("Karnataka", "कर्नाटक"),
  s("Kerala", "केरल", "केरळ"),
  s("Madhya Pradesh", "मध्य प्रदेश"),
  s("Maharashtra", "महाराष्ट्र"),
  s("Manipur", "मणिपुर"),
  s("Meghalaya", "मेघालय"),
  s("Mizoram", "मिज़ोरम", "मिझोरम"),
  s("Nagaland", "नागालैंड", "नागालँड"),
  s("Odisha", "ओडिशा"),
  s("Punjab", "पंजाब"),
  s("Rajasthan", "राजस्थान"),
  s("Sikkim", "सिक्किम"),
  s("Tamil Nadu", "तमिलनाडु", "तामिळनाडू"),
  s("Telangana", "तेलंगाना", "तेलंगणा"),
  s("Tripura", "त्रिपुरा"),
  s("Uttar Pradesh", "उत्तर प्रदेश"),
  s("Uttarakhand", "उत्तराखंड"),
  s("West Bengal", "पश्चिम बंगाल", "पश्चिम बंगाल"),
  s("Andaman and Nicobar Islands", "अंडमान और निकोबार द्वीपसमूह", "अंदमान आणि निकोबार बेटे"),
  s("Chandigarh", "चंडीगढ़", "चंदीगड"),
  s("Dadra and Nagar Haveli and Daman and Diu", "दादरा और नगर हवेली और दमन और दीव", "दादरा आणि नगर हवेली आणि दमण आणि दीव"),
  s("Delhi", "दिल्ली"),
  s("Jammu and Kashmir", "जम्मू और कश्मीर", "जम्मू आणि काश्मीर"),
  s("Ladakh", "लद्दाख", "लडाख"),
  s("Lakshadweep", "लक्षद्वीप"),
  s("Puducherry", "पुडुचेरी"),
];

/** Maharashtra districts, offered as suggestions (the field stays free text so any district can be typed or spoken). */
export const MAHARASHTRA_DISTRICTS = [
  "Ahilyanagar", "Akola", "Amravati", "Beed", "Bhandara", "Buldhana", "Chandrapur", "Chhatrapati Sambhajinagar", "Dharashiv",
  "Dhule", "Gadchiroli", "Gondia", "Hingoli", "Jalgaon", "Jalna", "Kolhapur", "Latur", "Mumbai City", "Mumbai Suburban",
  "Nagpur", "Nanded", "Nandurbar", "Nashik", "Palghar", "Parbhani", "Pune", "Raigad", "Ratnagiri", "Sangli", "Satara",
  "Sindhudurg", "Solapur", "Thane", "Wardha", "Washim", "Yavatmal",
];
