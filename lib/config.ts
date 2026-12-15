import type { Scheme, SubmissionMode } from "./types";

/**
 * Runtime feature flags (frontend phase). Public flags only; NEVER put credentials here.
 * NEXT_PUBLIC_GOV_ADAPTER_MODE = sandbox | handoff | live  (default: sandbox)
 */
export type AdapterMode = SubmissionMode;

function parseMode(v: string | undefined): AdapterMode {
  return v === "live" || v === "handoff" || v === "sandbox" ? v : "sandbox";
}

export const GOV_ADAPTER_MODE: AdapterMode = parseMode(process.env.NEXT_PUBLIC_GOV_ADAPTER_MODE);

/** No authorised government API adapter exists in the frontend phase: live submission is always unavailable. */
export const LIVE_CREDENTIALS_CONFIGURED = false;

export interface SubmissionOption {
  mode: SubmissionMode;
  enabled: boolean;
  /** i18n key explaining why a mode is disabled */
  reasonKey?: string;
}

/**
 * Which submission routes a scheme offers and which one is the default.
 * Live is shown but disabled until credentials are configured; handoff and sandbox are always available
 * (sandbox is the explicit demo route and is always labelled DEMO).
 */
export function submissionModes(scheme: Pick<Scheme, "capability">, adapter: AdapterMode = GOV_ADAPTER_MODE): { default: SubmissionMode; options: SubmissionOption[] } {
  const options: SubmissionOption[] = [
    { mode: "live", enabled: LIVE_CREDENTIALS_CONFIGURED, reasonKey: LIVE_CREDENTIALS_CONFIGURED ? undefined : "applications.mode.liveDisabled" },
    { mode: "handoff", enabled: true },
    { mode: "sandbox", enabled: true },
  ];
  // The scheme capability is the ceiling; the adapter flag can only make the default more conservative.
  const rank: Record<SubmissionMode, number> = { sandbox: 0, handoff: 1, live: 2 };
  let def: SubmissionMode = scheme.capability;
  if (rank[adapter] < rank[def]) def = adapter;
  if (def === "live" && !LIVE_CREDENTIALS_CONFIGURED) def = "handoff";
  return { default: def, options };
}
