"use client";

export interface ApiOk<T> {
  ok: true;
  requestId: string;
  data: T;
}
export interface ApiFail {
  ok: false;
  requestId?: string;
  error: { code: string; message: string; details?: Record<string, string> };
}
export type ApiResponse<T> = ApiOk<T> | ApiFail;

export function canCallApi(): boolean {
  return typeof window !== "undefined" && typeof fetch === "function" && window.location?.origin?.startsWith("http");
}

export async function apiJson<T>(url: string, init?: RequestInit): Promise<ApiResponse<T>> {
  if (!canCallApi()) {
    return { ok: false, error: { code: "no_browser_api", message: "API client requires browser runtime." } };
  }
  try {
    const res = await fetch(url, {
      ...init,
      credentials: "same-origin",
      headers: {
        ...(init?.body && !(init.body instanceof FormData) ? { "Content-Type": "application/json" } : {}),
        ...(init?.headers ?? {}),
      },
    });
    const json = (await res.json()) as ApiResponse<T>;
    return json;
  } catch {
    return { ok: false, error: { code: "network_error", message: "Network request failed." } };
  }
}
