import type { ReactNode } from "react";

/** Compact peach page header for the public info pages. */
export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="bg-[radial-gradient(ellipse_at_top_right,#FDE2CC,#FFF0E4_55%,#FFFCF8)]">
      <div className="mx-auto max-w-[1280px] px-4 py-10 md:px-8 md:py-14">
        <h1 className="max-w-3xl text-3xl font-extrabold md:text-5xl">{title}</h1>
        {sub && <p className="mt-4 max-w-3xl text-lg text-muted md:text-xl">{sub}</p>}
        {children}
      </div>
    </header>
  );
}
