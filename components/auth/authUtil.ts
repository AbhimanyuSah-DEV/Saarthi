"use client";
import { useMemo, useSyncExternalStore } from "react";
import { safeNext } from "@/lib/routes";
import { getPendingSnapshot, subscribeAuthFlow, type AuthErrorCode, type AuthResult, type PendingOtp } from "@/services/auth";

const subscribeNoop = () => () => {};
const readSearch = () => (typeof window === "undefined" ? "" : window.location.search);

/** Raw `?next=` (already made safe, or "" when absent/unsafe). Read via useSyncExternalStore: no Suspense needed. */
export function useNextParam(): string {
  const search = useSyncExternalStore(subscribeNoop, readSearch, () => "");
  return safeNext(new URLSearchParams(search).get("next"), "");
}
/** Builds `path?next=...` only when there is a next target. */
export const withNext = (path: string, next: string) => (next ? `${path}?next=${encodeURIComponent(next)}` : path);

export function useQueryParam(name: string): string | null {
  const search = useSyncExternalStore(subscribeNoop, readSearch, () => "");
  return new URLSearchParams(search).get(name);
}

/** Pending OTP (persisted on this device so refresh does not lose it). `ready` is false during SSR/first paint. */
export function usePendingOtp(): { pending: PendingOtp | null; ready: boolean } {
  const snap = useSyncExternalStore(subscribeAuthFlow, getPendingSnapshot, () => "\u0000");
  return useMemo(() => {
    if (snap === "\u0000") return { pending: null, ready: false };
    return { pending: snap ? (JSON.parse(snap) as PendingOtp) : null, ready: true };
  }, [snap]);
}

type T = (key: string, vars?: Record<string, string | number>) => string;
const KEY: Record<AuthErrorCode, string> = {
  invalid_name: "auth.err.name", invalid_mobile: "auth.err.mobile", invalid_email: "auth.err.email", weak_password: "auth.err.weakPassword",
  password_mismatch: "auth.err.mismatch", invalid_code_format: "auth.err.codeFormat", account_exists: "auth.err.exists", no_account: "auth.err.noAccount",
  cooldown: "auth.err.cooldown", rate_limited: "auth.err.rateLimited", no_challenge: "auth.err.noChallenge", expired: "auth.err.expired",
  wrong_code: "auth.err.wrongCode", too_many_attempts: "auth.err.tooMany", bad_credentials: "auth.err.badCredentials", locked: "auth.err.locked",
  not_allowed: "auth.err.notAllowed", unknown_demo: "auth.err.generic",
};
/** Turns a failed AuthResult into a plain-language message that says how to fix it. */
export function authErrorText(t: T, res: Extract<AuthResult<unknown>, { ok: false }>): string {
  return t(KEY[res.code] ?? "auth.err.generic", {
    s: res.retryAfterSec ?? 0, m: Math.max(1, Math.ceil((res.retryAfterSec ?? 0) / 60)), n: res.attemptsLeft ?? 0,
  });
}
export const formatCountdown = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
