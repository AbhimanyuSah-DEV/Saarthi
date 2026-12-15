import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "node:crypto";

export interface ApiErrorBody {
  ok: false;
  requestId: string;
  error: {
    code: string;
    message: string;
    details?: Record<string, string>;
  };
}

export interface ApiOkBody<T> {
  ok: true;
  requestId: string;
  data: T;
}

export function makeRequestId(): string {
  return `req_${randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function ok<T>(data: T, status = 200, requestId = makeRequestId()): NextResponse<ApiOkBody<T>> {
  return NextResponse.json({ ok: true, requestId, data }, { status, headers: { "X-Request-Id": requestId } });
}

export function fail(
  status: number,
  code: string,
  message: string,
  details?: Record<string, string>,
  requestId = makeRequestId(),
): NextResponse<ApiErrorBody> {
  return NextResponse.json(
    { ok: false, requestId, error: { code, message, ...(details ? { details } : {}) } },
    { status, headers: { "X-Request-Id": requestId } },
  );
}

export async function parseBody<S extends z.ZodType>(
  req: Request,
  schema: S,
  requestId = makeRequestId(),
): Promise<{ ok: true; data: z.infer<S> } | { ok: false; response: NextResponse<ApiErrorBody> }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return { ok: false, response: fail(400, "invalid_json", "Request body must be valid JSON.", undefined, requestId) };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const details: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const k = issue.path.join(".") || "_";
      if (!details[k]) details[k] = issue.message;
    }
    return {
      ok: false,
      response: fail(400, "validation_error", "Invalid request payload.", details, requestId),
    };
  }
  return { ok: true, data: parsed.data };
}

/* ------------------------------ Sliding-window rate limiter ------------------------------ */
const buckets = new Map<string, number[]>();

export function checkRateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const prev = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (prev.length >= limit) {
    const oldest = prev[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    buckets.set(key, prev);
    return { allowed: false, retryAfterSec };
  }
  prev.push(now);
  buckets.set(key, prev);
  return { allowed: true, retryAfterSec: 0 };
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "127.0.0.1";
}
