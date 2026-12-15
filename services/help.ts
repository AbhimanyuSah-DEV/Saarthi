/**
 * Help tools service layer (async, simulated latency). Pure rule-based logic lives in lib/scam-heuristics.ts and
 * lib/notice-parser.ts so a real backend / Gemini can replace this file later. Nothing here opens a URL or
 * sends text anywhere: analysis is fully local ("Demo AI (offline)").
 */
import { z } from "zod";
import { SCHEMES } from "@/data/schemes.seed";
import { translate } from "@/lib/i18n";
import { analyseNotice, type NoticeAnalysis } from "@/lib/notice-parser";
import { analyseScamText, type ScamAnalysis } from "@/lib/scam-heuristics";
import type { Locale } from "@/lib/types";
import { hashString, lt, sleep } from "@/lib/utils";
import { apiJson, canCallApi } from "./api-client";

export type HelpResult<T> = { ok: true; data: T } | { ok: false; error: "empty" | "too_long" | "unsupported_type" | "too_large" | "invalid" };

export const MAX_TEXT = 6000;
export const MAX_FILE_BYTES = 8 * 1024 * 1024;

/* ------------------------------ scam detector ------------------------------ */
const scamInput = z.object({
  text: z.string().max(MAX_TEXT),
  channel: z.enum(["unknown", "sms_name", "sms_number", "whatsapp", "email", "call", "other"]).optional(),
});

export async function analyzeScam(input: { text: string; channel?: z.infer<typeof scamInput>["channel"] }): Promise<HelpResult<ScamAnalysis>> {
  const parsed = scamInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: input.text.length > MAX_TEXT ? "too_long" : "invalid" };
  if (!parsed.data.text.trim()) return { ok: false, error: "empty" };
  if (canCallApi()) {
    const res = await apiJson<{ analysis: ScamAnalysis }>("/api/help/scam", {
      method: "POST",
      body: JSON.stringify(parsed.data),
    });
    if (res.ok) return { ok: true, data: res.data.analysis };
  }
  await sleep(350);
  return { ok: true, data: analyseScamText(parsed.data) };
}

/* ------------------------------ mock image / PDF text extraction (Demo AI) ------------------------------ */
export interface MockExtraction {
  text: string;
  /** always true: this is a scripted fixture, not a real reading of the file */
  demo: true;
  /** 0..1, deliberately modest */
  confidence: number;
  /** fragments the "reader" was unsure about */
  uncertain: string[];
}

const SCAM_FIXTURES = [
  "PM KISAN: Your 16th instalment is pending. Last date today! Download PM-KISAN.apk from http://pmkisan-gov.in.xyz/app.apk and share OTP to receive Rs 2000.",
  "Congratulations! You are selected for a free laptop under a government scheme. Pay Rs. 499 registration fee to claim: bit.ly/3xYzLaptop. Do not tell anyone.",
  "Dear customer, your account will be blocked in 24 hours. Update KYC now: http://sbi-kyc-update.top/login and enter your account number and PIN.",
];
const NOTICE_FIXTURES = [
  "NOTICE\nDate: 01/06/2026\nSubject: Pending verification, PM Kisan Samman Nidhi instalment\nDear beneficiary, your instalment is on hold because the bank account details do not match the Aadhaar record (bank account mismatch). Please complete e-KYC and visit the nearest CSC to update bank details on or before 3O/06/2026. Submit a copy of your passbook. Failure to act may lead to rejection.",
  "सूचना\nदिनांक: ०१/०७/२०२६\nआपका आवेदन सत्यापन के दौरान अस्वीकृत किया गया क्योंकि आय प्रमाणपत्र अधूरा है। आप १५ दिनों के भीतर अपील कर सकते हैं या सही आय प्रमाणपत्र जमा करें।",
  "सूचना\nतुमच्या अर्जात त्रुटी आढळली आहे. बँक खाते जुळत नाही. कृपया ३० दिवसांत कागदपत्रे सादर करा आणि तहसील कार्यालयात संपर्क साधा. अंतिम तारीख १५/०८/२०२६.",
];
const NOTICE_UNCERTAIN: string[][] = [["3O/06/2026"], ["१५ दिनों"], ["३० दिवसांत"]];

function checkFile(file: Pick<File, "type" | "size" | "name">, allowPdf: boolean): "unsupported_type" | "too_large" | null {
  const okType = /^image\/(png|jpe?g|webp)$/i.test(file.type) || (allowPdf && file.type === "application/pdf");
  if (!okType) return "unsupported_type";
  if (file.size > MAX_FILE_BYTES) return "too_large";
  return null;
}
const pick = (file: Pick<File, "size" | "name">, n: number) => parseInt(hashString(`${file.name}:${file.size}`).slice(-4), 16) % n;

/** MOCK: returns scripted sample text. It does NOT read the real image: the UI says so plainly. */
export async function extractScamTextFromImage(file: File): Promise<HelpResult<MockExtraction>> {
  const bad = checkFile(file, false);
  if (bad) return { ok: false, error: bad };
  await sleep(900);
  return { ok: true, data: { text: SCAM_FIXTURES[pick(file, SCAM_FIXTURES.length)], demo: true, confidence: 0.55, uncertain: [] } };
}

/** MOCK: returns a scripted notice with a deliberate OCR-style slip so uncertainty handling is visible. */
export async function extractNoticeFromFile(file: File): Promise<HelpResult<MockExtraction>> {
  const bad = checkFile(file, true);
  if (bad) return { ok: false, error: bad };
  await sleep(1100);
  const i = pick(file, NOTICE_FIXTURES.length);
  return { ok: true, data: { text: NOTICE_FIXTURES[i], demo: true, confidence: 0.6, uncertain: NOTICE_UNCERTAIN[i] } };
}

/* ------------------------------ notice interpreter ------------------------------ */
export interface AppRefLite { id: string; schemeId: string; status: string }
export interface NoticeApplicationMatch { applicationId: string; via: "reference" | "scheme" }
export interface NoticeInterpretation {
  analysis: NoticeAnalysis;
  /** plain-language summary lines in the chosen language (rule-based, never copied from the notice) */
  summary: string[];
  matches: NoticeApplicationMatch[];
  /** extraction was a low-confidence file reading */
  lowConfidence: boolean;
}

const noticeInput = z.object({ text: z.string().max(12000), locale: z.enum(["en", "hi", "mr"]) });

export function matchApplications(a: NoticeAnalysis, apps: AppRefLite[]): NoticeApplicationMatch[] {
  const out: NoticeApplicationMatch[] = [];
  for (const app of apps) if (a.applicationRefs.includes(app.id)) out.push({ applicationId: app.id, via: "reference" });
  for (const app of apps) if (!out.some((m) => m.applicationId === app.id) && a.schemeIds.includes(app.schemeId)) out.push({ applicationId: app.id, via: "scheme" });
  return out;
}

export function buildSummary(a: NoticeAnalysis, locale: Locale): string[] {
  const t = (k: string, v?: Record<string, string | number>) => translate(locale, k, v);
  const lines = [t(`help.notice.sum.out.${a.outcome}`)];
  if (a.schemeIds.length) {
    const names = a.schemeIds.map((id) => lt(SCHEMES.find((s) => s.id === id)?.title, locale)).filter(Boolean).join(", ");
    lines.push(t("help.notice.sum.scheme", { names }));
  }
  const dl = a.deadlines.filter((d) => d.role === "deadline");
  lines.push(dl.length ? t("help.notice.sum.deadlines", { n: dl.length }) : t("help.notice.sum.noDeadline"));
  lines.push(a.actions.length ? t("help.notice.sum.actions", { n: a.actions.length }) : t("help.notice.sum.noActions"));
  if (a.flags.payment) lines.push(t("help.notice.sum.payment"));
  return lines;
}

export async function interpretNotice(input: { text: string; locale: Locale; apps?: AppRefLite[]; lowConfidence?: boolean }): Promise<HelpResult<NoticeInterpretation>> {
  const parsed = noticeInput.safeParse({ text: input.text, locale: input.locale });
  if (!parsed.success) return { ok: false, error: input.text.length > 12000 ? "too_long" : "invalid" };
  if (!parsed.data.text.trim()) return { ok: false, error: "empty" };
  if (canCallApi()) {
    const res = await apiJson<{ interpretation: NoticeInterpretation }>("/api/help/notice", {
      method: "POST",
      body: JSON.stringify({ text: parsed.data.text, locale: input.locale, lowConfidence: input.lowConfidence }),
    });
    if (res.ok) return { ok: true, data: res.data.interpretation };
  }
  await sleep(450);
  const analysis = analyseNotice(parsed.data.text);
  return {
    ok: true,
    data: { analysis, summary: buildSummary(analysis, input.locale), matches: matchApplications(analysis, input.apps ?? []), lowConfidence: !!input.lowConfidence },
  };
}
