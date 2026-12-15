"use client";
import { useCallback } from "react";
import { useSession } from "@/store/session";
import { translate } from "./index";
import { lt } from "@/lib/utils";
import type { LocalText } from "@/lib/types";

/** `const { t, tx, locale } = useT()`  t('common.next')  |  tx(scheme.title) for LocalText from data. */
export function useT() {
  const locale = useSession((s) => s.locale);
  const t = useCallback((key: string, vars?: Record<string, string | number>) => translate(locale, key, vars), [locale]);
  const tx = useCallback((text: LocalText | undefined) => lt(text, locale), [locale]);
  return { t, tx, locale };
}
