import type { ApplicationStatus, DocType } from "@/lib/types";
import { seeded } from "./synthetic-analytics";

/**
 * SYNTHETIC officer-workspace queue (PRD 4.12 "Demo officer workflow"). Every record is fictional, flagged `origin: "demo"`
 * and carries a DEMO-prefixed id. Names are first name + surname initial only: nobody here exists.
 */
export type DocState = "ok" | "missing" | "mismatch" | "pending";
export interface QueueDoc { docType: DocType; state: DocState }
export interface QueueItem {
  id: string;
  /** "demo" = synthetic row; "sandbox" = a real sandbox application created in this browser */
  origin: "demo" | "sandbox";
  citizen: string;
  schemeId: string;
  submittedOn: string;
  status: ApplicationStatus;
  escalated: boolean;
  docs: QueueDoc[];
  /** owner user id (sandbox rows only) */
  ownerId?: string;
  language: "en" | "hi" | "mr";
}

const NAMES = ["Sunita J.", "Amit M.", "Lata S.", "Sanjay K.", "Meena P.", "Rahul D.", "Kavita N.", "Vijay T.", "Anita B.", "Prakash G.", "Rekha W.", "Suresh H.", "Nirmala C.", "Dinesh R.", "Pooja L.", "Ganesh F.", "Shobha A.", "Mahesh Y.", "Usha V.", "Ravi Z."];
const SCHEMES = ["ignoaps", "pm-kisan", "post-matric", "pmay-g", "pmjay", "shravan-bal", "pmuy", "ignwps", "mgnrega", "pmmvy"];
const STATUS_POOL: [ApplicationStatus, number][] = [
  ["submitted", 16], ["verification", 28], ["department_review", 14], ["correction_requested", 10], ["draft", 12], ["ready_for_review", 6], ["approved", 8], ["rejected", 6],
];
const DOC_TYPES: DocType[] = ["aadhaar", "income_certificate", "bank_passbook", "age_proof", "address_proof", "land_record"];
const STATES: [DocState, number][] = [["ok", 62], ["pending", 18], ["missing", 12], ["mismatch", 8]];

export const QUEUE_ANCHOR = "2026-12-15T00:00:00.000Z";

export function generateDemoQueue(count = 46): QueueItem[] {
  const rand = seeded(1512);
  const pick = <T,>(items: [T, number][]): T => {
    const total = items.reduce((s, [, w]) => s + w, 0);
    let r = rand() * total;
    for (const [v, w] of items) { r -= w; if (r <= 0) return v; }
    return items[items.length - 1][0];
  };
  const out: QueueItem[] = [];
  for (let i = 0; i < count; i++) {
    const status = pick(STATUS_POOL);
    const nDocs = 2 + Math.floor(rand() * 3);
    const docs: QueueDoc[] = Array.from({ length: nDocs }, (_, d) => ({ docType: DOC_TYPES[(i + d * 2) % DOC_TYPES.length], state: pick(STATES) }));
    const draftLike = status === "draft" || status === "ready_for_review";
    if (draftLike && !docs.some((d) => d.state === "missing")) docs[0] = { ...docs[0], state: "missing" };
    out.push({
      id: `DEMO-SAR-2026-${11842 - i}`, origin: "demo", citizen: NAMES[i % NAMES.length], schemeId: SCHEMES[Math.floor(rand() * SCHEMES.length)],
      submittedOn: new Date(new Date(QUEUE_ANCHOR).getTime() - Math.floor(rand() * 20) * 86_400_000 - i * 3_600_000).toISOString(),
      status, escalated: !draftLike && status !== "approved" && status !== "rejected" && rand() < 0.1, docs,
      language: pick([["en", 40], ["hi", 34], ["mr", 26]]),
    });
  }
  return out.sort((a, b) => b.submittedOn.localeCompare(a.submittedOn));
}
export const DEMO_QUEUE: QueueItem[] = generateDemoQueue();
