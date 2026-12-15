import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Consistent public-page section: eyebrow + title + intro, max-width 1280, generous spacing. */
export function Section({ id, eyebrow, title, intro, children, tone = "plain", className, headingId }: {
  id?: string; eyebrow?: string; title?: string; intro?: ReactNode; children: ReactNode; tone?: "plain" | "peach" | "pale" | "white"; className?: string; headingId?: string;
}) {
  const hid = headingId ?? (id ? `${id}-title` : undefined);
  return (
    <section id={id} aria-labelledby={title ? hid : undefined} className={cn("scroll-mt-20", tone === "peach" && "bg-peach/60", tone === "pale" && "bg-pale/70", tone === "white" && "bg-white", className)}>
      <div className="mx-auto max-w-[1280px] px-4 py-12 md:px-8 md:py-16">
        {(eyebrow || title || intro) && (
          <div className="mb-8 max-w-3xl md:mb-10">
            {eyebrow && <p className="mb-2 text-sm font-bold uppercase tracking-wider text-brand-strong">{eyebrow}</p>}
            {title && <h2 id={hid} className="text-2xl font-bold md:text-4xl">{title}</h2>}
            {intro && <div className="mt-3 text-lg text-muted">{intro}</div>}
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
