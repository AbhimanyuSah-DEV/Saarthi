"use client";
import { useRef, type ClipboardEvent, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/useT";
import { OTP_LENGTH } from "@/services/auth";

/** Centered white card used by language / verify / login / recover / start. */
export function AuthCard({ children, className, size = "sm" }: { children: ReactNode; className?: string; size?: "sm" | "md" | "lg" }) {
  return (
    <div className={cn("mx-auto w-full rounded-panel border border-line bg-white p-6 shadow-card md:p-8", size === "lg" ? "max-w-3xl" : size === "md" ? "max-w-2xl" : "max-w-md", className)}>
      {children}
    </div>
  );
}

export function AuthHeading({ title, sub, id }: { title: string; sub?: string; id?: string }) {
  return (
    <div className="mb-6 text-center">
      <h1 id={id} className="text-2xl font-bold md:text-3xl">{title}</h1>
      {sub && <p className="mt-2 text-muted">{sub}</p>}
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-5" aria-hidden>
      <path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h6.2a5.3 5.3 0 0 1-2.3 3.5v2.9h3.7c2.2-2 3.4-5 3.4-8.4z" />
      <path fill="#34A853" d="M12 23c3.1 0 5.7-1 7.6-2.8l-3.7-2.9c-1 .7-2.3 1.1-3.9 1.1-3 0-5.500-2-6.400-4.700H1.800v3A11.500 11.500 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.600 13.700a6.900 6.900 0 0 1 0-4.400v-3H1.800a11.500 11.500 0 0 0 0 10.400l3.800-3z" />
      <path fill="#EA4335" d="M12 5.400c1.700 0 3.200.6 4.400 1.700l3.300-3.300A11.500 11.500 0 0 0 1.800 6.300l3.800 3C6.500 7.400 9 5.400 12 5.400z" />
    </svg>
  );
}

/** Six single-digit boxes: auto-advance, backspace, arrow keys, paste, one-time-code autofill. */
export function OtpInput({ value, onChange, disabled, invalid, describedBy, onComplete }: {
  value: string; onChange: (v: string) => void; disabled?: boolean; invalid?: boolean; describedBy?: string; onComplete?: (v: string) => void;
}) {
  const { t } = useT();
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({ length: OTP_LENGTH }, (_, i) => value[i] ?? "");
  const focus = (i: number) => { const el = refs.current[Math.max(0, Math.min(OTP_LENGTH - 1, i))]; el?.focus(); el?.select(); };
  const commit = (next: string) => { onChange(next); if (next.length === OTP_LENGTH) onComplete?.(next); };

  const onInput = (i: number, raw: string) => {
    const d = raw.replace(/\D/g, "");
    if (!d) { commit(value.slice(0, i) + value.slice(i + 1)); return; }
    if (d.length > 1) { // browser autofill delivers all digits in one box
      commit((value.slice(0, i) + d).slice(0, OTP_LENGTH)); focus(Math.min(i + d.length, OTP_LENGTH - 1)); return;
    }
    const next = (value.slice(0, i) + d + value.slice(i + 1)).slice(0, OTP_LENGTH);
    commit(next); if (i < OTP_LENGTH - 1) focus(i + 1);
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !digits[i] && i > 0) { e.preventDefault(); commit(value.slice(0, i - 1) + value.slice(i)); focus(i - 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); focus(i - 1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); focus(i + 1); }
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const d = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!d) return;
    e.preventDefault(); commit(d); focus(Math.min(d.length, OTP_LENGTH - 1));
  };
  return (
    <div role="group" aria-label={t("auth.verify.code")} className="flex justify-center gap-2 sm:gap-3">
      {digits.map((d, i) => (
        <input key={i} ref={(el) => { refs.current[i] = el; }} value={d} disabled={disabled}
          type="text" inputMode="numeric" pattern="[0-9]*" maxLength={OTP_LENGTH} autoComplete={i === 0 ? "one-time-code" : "off"}
          aria-label={t("auth.verify.digit", { n: i + 1, total: OTP_LENGTH })} aria-invalid={invalid || undefined} aria-describedby={describedBy}
          onChange={(e) => onInput(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onPaste={onPaste} onFocus={(e) => e.target.select()}
          className="h-14 w-10 rounded-xl border-2 border-[#cfc9c0] bg-white text-center text-2xl font-bold tabular-nums text-ink focus:border-brand disabled:bg-[#f6f3ee] aria-[invalid=true]:border-danger xs:w-11 sm:h-16 sm:w-12" />
      ))}
    </div>
  );
}
