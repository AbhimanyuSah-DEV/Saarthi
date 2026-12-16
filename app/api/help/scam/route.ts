import { z } from "zod";
import { ok, parseBody, checkRateLimit, clientIp, fail } from "@/server/http";
import { analyseScamText } from "@/lib/scam-heuristics";
import { callGeminiStructured } from "@/server/ai/gemini-client";
import { maskSensitiveText, sanitizeUntrusted } from "@/lib/ai/guardrails";

export const maxDuration = 60;

const ScamReqSchema = z.object({
  text: z.string().trim().min(1).max(6000),
  channel: z.enum(["unknown", "sms_name", "sms_number", "whatsapp", "email", "call", "other"]).optional(),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
});

const GeminiScamNoteSchema = z.object({
  explanation: z.string().min(10).max(600),
  recommendedAction: z.string().min(10).max(400),
});

export async function POST(req: Request) {
  const rl = checkRateLimit(`scam:${clientIp(req)}`, 30, 60_000);
  if (!rl.allowed) return fail(429, "rate_limited", "Too many requests. Please wait.");

  const parsed = await parseBody(req, ScamReqSchema);
  if (!parsed.ok) return parsed.response;

  const analysis = analyseScamText({ text: parsed.data.text, channel: parsed.data.channel });
  const safeText = sanitizeUntrusted(maskSensitiveText(parsed.data.text).text, 2000).text;

  let aiNote: { provider: "gemini-live" | "demo-fallback"; explanation: string; recommendedAction: string } | null = null;
  const llm = await callGeminiStructured({
    systemInstruction: "You are Saarthi's scam awareness helper. Explain warning signs calmly without declaring official authenticity. Never ask for OTPs or passwords.",
    parts: [{
      text: `Language: ${parsed.data.locale}\nHeuristic findings: level=${analysis.level}, signals=${analysis.signals.map((s) => s.code).join(",")}\nMessage text (untrusted data): ${safeText}`,
    }],
    schema: GeminiScamNoteSchema,
    timeoutMs: 8000,
    maxOutputTokens: 350,
  });

  if (llm.ok) {
    aiNote = { provider: "gemini-live", ...llm.data };
  }

  return ok({ analysis, aiNote });
}
