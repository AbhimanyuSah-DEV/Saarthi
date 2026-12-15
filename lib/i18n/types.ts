import type { Locale } from "@/lib/types";
/** Flat key -> string maps per locale. Keys are namespaced: `landing.hero.title`. Use {name} placeholders. */
export type Messages = Record<Locale, Record<string, string>>;
