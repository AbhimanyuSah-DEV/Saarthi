import type { Messages } from "../types";
import { CORE, type Row } from "./admin-core";
import { SCHEMES_MSG } from "./admin-schemes";
import { PAGES } from "./admin-pages";

/**
 * Namespace `admin.*` messages. OWNED by the admin feature area. Authored as [en, hi, mr] rows in admin-core / admin-schemes / admin-pages.
 */
const ALL: Record<string, Row> = { ...CORE, ...SCHEMES_MSG, ...PAGES };
const pick = (i: 0 | 1 | 2) => Object.fromEntries(Object.entries(ALL).map(([k, v]) => [k, v[i]]));

export const admin: Messages = { en: pick(0), hi: pick(1), mr: pick(2) };
