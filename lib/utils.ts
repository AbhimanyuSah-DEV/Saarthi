import clsx, { type ClassValue } from "clsx";
import type { Locale, LocalText } from "./types";

export const cn = (...v: ClassValue[]) => clsx(v);

/** Secure-ish unique ids (uses crypto.randomUUID / getRandomValues, never Math.random). */
export function uid(prefix = ""): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  const raw = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return prefix ? `${prefix}_${raw}` : raw;
}

/** DEMO-prefixed ids for sandbox records (PDF §16 / §10). */
export function demoRef(kind = "SAR"): string {
  const n = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => (b % 10).toString()).join("");
  const y = new Date().getFullYear();
  return `DEMO-${kind}-${y}-${n}${Date.now().toString().slice(-3)}`;
}

export const nowIso = () => new Date().toISOString();

/** Deterministic JSON for hashing snapshots (sorted keys). */
export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(",")}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(",")}}`;
}

/** cyrb53 string hash -> hex. Used for snapshot/consent integrity in the mock layer. */
export function hashString(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, "0");
}
export const hashObject = (o: unknown) => hashString(stableStringify(o));

/** Pick localised text with English fallback. */
export function lt(text: LocalText | undefined, locale: Locale): string {
  if (!text) return "";
  return text[locale] || text.en;
}

export const INTL_LOCALE: Record<Locale, string> = { en: "en-IN", hi: "hi-IN", mr: "mr-IN" };

export function formatDate(iso: string | Date | null | undefined, locale: Locale, opts?: Intl.DateTimeFormatOptions): string {
  if (!iso) return "-";
  const d = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], opts ?? { day: "2-digit", month: "short", year: "numeric" }).format(d);
}
export function formatDateTime(iso: string | null | undefined, locale: Locale): string {
  return formatDate(iso, locale, { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}
export function formatINR(n: number | null | undefined, locale: Locale): string {
  if (n == null) return "-";
  return new Intl.NumberFormat(INTL_LOCALE[locale], { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);
}
export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale]).format(n);
}
export function relativeDays(iso: string, now = new Date()): number {
  return Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000);
}

/** Mask identity / bank numbers: keep only last 4 chars (PDF §08). */
export function maskId(value: string): string {
  const digits = value.replace(/\s+/g, "");
  if (digits.length <= 4) return "X".repeat(digits.length);
  const masked = "X".repeat(digits.length - 4) + digits.slice(-4);
  return masked.replace(/(.{4})/g, "$1 ").trim();
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export function initials(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}
