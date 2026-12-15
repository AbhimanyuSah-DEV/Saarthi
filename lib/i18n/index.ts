import type { Locale } from "@/lib/types";
import type { Messages } from "./types";
import { common } from "./messages/common";
import { landing } from "./messages/landing";
import { auth } from "./messages/auth";
import { onboarding } from "./messages/onboarding";
import { schemes } from "./messages/schemes";
import { documents } from "./messages/documents";
import { applications } from "./messages/applications";
import { dashboard } from "./messages/dashboard";
import { assistant } from "./messages/assistant";
import { admin } from "./messages/admin";
import { help } from "./messages/help";
import { access } from "./messages/access";
import { appflow } from "./messages/appflow";
import { operator } from "./messages/operator";

const ALL: Messages[] = [common, landing, auth, onboarding, schemes, documents, applications, dashboard, assistant, admin, help, access, appflow, operator];

export const DICT: Messages = {
  en: Object.assign({}, ...ALL.map((m) => m.en)),
  hi: Object.assign({}, ...ALL.map((m) => m.hi)),
  mr: Object.assign({}, ...ALL.map((m) => m.mr)),
};

export function translate(locale: Locale, key: string, vars?: Record<string, string | number>): string {
  let s = DICT[locale][key] ?? DICT.en[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
export type { Messages };
