import Link from "next/link";
import { cn } from "@/lib/utils";

/** Original Saarthi mark (orange + green swoosh). Not a government emblem. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 40" className={cn("h-9 w-auto", className)} aria-hidden fill="none" strokeLinecap="round">
      <path d="M4 24C9 8 25 2 40 9" stroke="#E8700A" strokeWidth="5" />
      <path d="M8 33C15 17 29 13 41 17" stroke="#165B38" strokeWidth="5" />
      <path d="M6 28.5C12 13 27 8 40.5 12.8" stroke="#fff" strokeWidth="1.6" opacity=".9" />
    </svg>
  );
}
export function Logo({ href = "/", className, showTagline = true, size = "md" }: { href?: string | null; className?: string; showTagline?: boolean; size?: "sm" | "md" | "lg" }) {
  const body = (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className={size === "lg" ? "h-12" : size === "sm" ? "h-7" : "h-9"} />
      <span className="flex flex-col leading-none">
        <span className={cn("font-extrabold tracking-tight text-forest", size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-2xl")}>Saarthi</span>
        {showTagline && <span lang="hi" className="mt-0.5 text-[0.7rem] font-medium text-muted">हर कदम आपके साथ</span>}
      </span>
    </span>
  );
  return href ? <Link href={href} aria-label="Saarthi home" className="inline-block rounded-lg">{body}</Link> : body;
}
