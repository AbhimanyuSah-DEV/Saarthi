import { z } from "zod";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";

export interface GeminiPart {
  text?: string;
  inlineData?: {
    mimeType: string;
    data: string; // base64
  };
}

export interface GeminiCallOptions<S extends z.ZodType> {
  systemInstruction: string;
  parts: GeminiPart[];
  schema: S;
  timeoutMs?: number;
  maxOutputTokens?: number;
  temperature?: number;
}

export type GeminiCallResult<T> =
  | {
      ok: true;
      data: T;
      provider: "gemini-live";
      model: string;
      latencyMs: number;
      usage?: { promptTokens?: number; completionTokens?: number };
    }
  | {
      ok: false;
      provider: "demo-fallback";
      reason: "not_configured" | "timeout" | "quota_or_rate_limit" | "http_error" | "malformed_json" | "schema_validation_failed";
      detail?: string;
    };

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

export async function callGeminiStructured<S extends z.ZodType>(
  opts: GeminiCallOptions<S>,
): Promise<GeminiCallResult<z.infer<S>>> {
  if (!isGeminiConfigured()) {
    return { ok: false, provider: "demo-fallback", reason: "not_configured" };
  }

  const env = getServerEnv();
  const model = env.GEMINI_MODEL;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const start = Date.now();

  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: opts.systemInstruction }] },
    contents: [{ role: "user", parts: opts.parts }],
    generationConfig: {
      temperature: opts.temperature ?? 0.2,
      maxOutputTokens: opts.maxOutputTokens ?? 1024,
      responseMimeType: "application/json",
    },
  });

  let lastReason: Exclude<GeminiCallResult<never>, { ok: true }>["reason"] = "http_error";
  let lastDetail = "";

  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 350 * Math.pow(2, attempt - 1)));
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
        signal: ctrl.signal,
      });
      clearTimeout(timer);

      if (!res.ok) {
        lastReason = res.status === 429 ? "quota_or_rate_limit" : "http_error";
        lastDetail = `HTTP ${res.status}`;
        if (RETRYABLE_STATUS.has(res.status) && attempt < 2) continue;
        return { ok: false, provider: "demo-fallback", reason: lastReason, detail: lastDetail };
      }

      const rawBody = await res.text();
      let payload: {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
        usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
      };
      try {
        payload = JSON.parse(rawBody) as typeof payload;
      } catch {
        lastReason = "malformed_json";
        lastDetail = "Response was not valid JSON";
        continue;
      }
      const rawText = payload.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (!rawText) {
        lastReason = "malformed_json";
        lastDetail = "Empty candidate text";
        continue;
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(extractJsonText(rawText));
      } catch {
        lastReason = "malformed_json";
        lastDetail = "Response was not valid JSON";
        continue;
      }

      const validated = opts.schema.safeParse(parsedJson);
      if (!validated.success) {
        lastReason = "schema_validation_failed";
        lastDetail = validated.error.issues[0]?.message ?? "Schema mismatch";
        continue;
      }

      return {
        ok: true,
        data: validated.data,
        provider: "gemini-live",
        model,
        latencyMs: Date.now() - start,
        usage: {
          promptTokens: payload.usageMetadata?.promptTokenCount,
          completionTokens: payload.usageMetadata?.candidatesTokenCount,
        },
      };
    } catch (err) {
      clearTimeout(timer);
      const isAbort = err instanceof Error && err.name === "AbortError";
      lastReason = isAbort ? "timeout" : "http_error";
      lastDetail = isAbort ? "Request timed out" : "Network failure";
      if (attempt < 2) continue;
      return { ok: false, provider: "demo-fallback", reason: lastReason, detail: lastDetail };
    }
  }

  return { ok: false, provider: "demo-fallback", reason: lastReason, detail: lastDetail };
}
