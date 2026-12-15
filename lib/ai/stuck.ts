/**
 * Session-local "stuck" signals (PDF §12): repeated validation failures / failed uploads / long inactivity.
 * Nothing is recorded server-side and no hidden monitoring happens: this is an in-memory counter per step.
 * The assistant host subscribes and offers non-blocking help ONCE per step (dismissible, can be disabled).
 */
export type StuckKind = "validation" | "upload" | "idle";
export interface StuckSignal { stepKey: string; kind: StuckKind; count: number }

type Listener = (s: StuckSignal) => void;
const listeners = new Set<Listener>();
const counts = new Map<string, number>();
export const STUCK_FAILURE_THRESHOLD = 2;
export const STUCK_IDLE_MS = 90_000;

export function onStuck(fn: Listener): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** Call when a validation error / failed upload happens on a step. Fires at the threshold. */
export function reportStuck(stepKey: string, kind: StuckKind = "validation"): void {
  const k = `${stepKey}:${kind}`;
  const n = (counts.get(k) ?? 0) + 1;
  counts.set(k, n);
  if (n >= STUCK_FAILURE_THRESHOLD) listeners.forEach((l) => l({ stepKey, kind, count: n }));
}
/** Call when the step succeeds / the user moves on. */
export function clearStuck(stepKey: string): void {
  for (const k of [...counts.keys()]) if (k.startsWith(`${stepKey}:`)) counts.delete(k);
}
export function emitIdle(stepKey: string): void { listeners.forEach((l) => l({ stepKey, kind: "idle", count: 1 })); }
