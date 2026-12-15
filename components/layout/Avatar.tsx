import { cn, initials } from "@/lib/utils";

export function Avatar({ name, src, size = 36, className }: { name: string; src?: string; size?: number; className?: string }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className={cn("rounded-full object-cover", className)} style={{ width: size, height: size }} />
  ) : (
    <span aria-hidden className={cn("grid place-items-center rounded-full bg-peach-deep font-bold text-brand-strong", className)} style={{ width: size, height: size, fontSize: size * 0.38 }}>{initials(name)}</span>
  );
}
