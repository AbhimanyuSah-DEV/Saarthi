import type { Metadata } from "next";
import { translate } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

export const metadata: Metadata = { title: "Offline" };

const LOCALES: { code: Locale; label: string }[] = [{ code: "en", label: "English" }, { code: "hi", label: "हिन्दी" }, { code: "mr", label: "मराठी" }];

/**
 * Generic offline fallback served by the service worker. Server-rendered in all three languages so it works
 * even when no JavaScript bundle is cached. Contains no user data.
 */
export default function OfflinePage() {
  return (
    <main id="main" className="mx-auto flex min-h-[70vh] max-w-xl flex-col justify-center gap-6 px-5 py-12">
      <div className="space-y-2">
        <p className="inline-flex items-center gap-2 rounded-full bg-warn-soft px-3 py-1.5 text-sm font-semibold text-warn">
          <span aria-hidden>!</span> Offline
        </p>
        <h1 className="text-3xl font-bold">Saarthi</h1>
      </div>
      {LOCALES.map((l) => (
        <section key={l.code} lang={l.code} className="rounded-panel border border-line bg-white p-5 shadow-card">
          <h2 className="text-xl font-bold">{translate(l.code, "help.offlinePage.title")}</h2>
          <p className="mt-2">{translate(l.code, "help.offlinePage.body")}</p>
          <p className="mt-2 text-sm text-muted">{translate(l.code, "help.offlinePage.privacy")}</p>
        </section>
      ))}
      {/* full reload on purpose: retries the network instead of a client-side transition */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="inline-flex min-h-12 items-center justify-center rounded-xl bg-brand px-6 text-lg font-semibold text-white hover:bg-brand-strong">
        {LOCALES.map((l) => translate(l.code, "help.offlinePage.retry")).join(" / ")}
      </a>
    </main>
  );
}
