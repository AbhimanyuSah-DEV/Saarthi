import type { Messages } from "../types";
import { FORM_KEYS, type Tri } from "./applications-form";
import { AUDIT_KEYS } from "./applications-audit";
import { FLOW_KEYS } from "./applications-flow";
import { TRACK_KEYS } from "./applications-track";

/**
 * Namespace `applications.*` messages. Source files hold [en, hi, mr] tuples so the three languages cannot drift.
 */
function build(...parts: Record<string, Tri>[]): Messages {
  const out: Messages = { en: {}, hi: {}, mr: {} };
  for (const part of parts) {
    for (const [key, [en, hi, mr]] of Object.entries(part)) {
      out.en[key] = en; out.hi[key] = hi; out.mr[key] = mr;
    }
  }
  return out;
}

export const applications: Messages = build(FORM_KEYS, AUDIT_KEYS, FLOW_KEYS, TRACK_KEYS);
