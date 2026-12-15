import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { admin } from "./admin";

const ROOT = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : /\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []));

const files = [...walk("components/admin"), ...walk("app/admin"), "services/officer.ts", "services/admin-stats.ts"];
const used = new Set<string>();
for (const f of files) for (const m of readFileSync(join(ROOT, f), "utf8").matchAll(/"(admin\.[A-Za-z0-9_.]+)"/g)) used.add(m[1]);

describe("admin messages", () => {
  it("every static admin.* key has en, hi and mr text", () => {
    const missing = [...used].filter((k) => !admin.en[k] || !admin.hi[k] || !admin.mr[k]);
    expect(missing).toEqual([]);
  });
  it("dynamic key families are complete", () => {
    const families: Record<string, string[]> = {
      "admin.role.": ["citizen", "family", "operator", "officer", "admin"],
      "admin.pub.": ["unverified", "published", "expired", "retired"],
      "admin.tab.": ["all", "verification", "incomplete", "escalated"],
      "admin.stage.": ["discovery", "matching", "draft", "review", "submitted", "resolved"],
      "admin.corr.": ["name_mismatch", "missing_document", "unclear_photo", "income_mismatch", "other"],
      "admin.docstate.": ["ok", "missing", "mismatch", "pending"],
      "admin.err.": ["not_allowed", "reason_required", "reasons_required"],
      "admin.event.": ["verify", "approve", "reject", "correction", "escalate"],
      "admin.hist.": ["draft_saved", "draft_discarded", "published", "expired", "retired"],
      "admin.schemes.err.": ["reviewer", "date", "date_future", "source", "transition"],
      "admin.insight.": ["dropoff", "topBarrier", "topDocument", "languageGap", "insufficient"],
      "admin.barrier.": ["document_missing", "document_invalid", "validation_failure", "unknown_criterion", "onboarding_abandoned", "assistance_requested", "correction_reason", "other"],
      "admin.donut.": ["approved", "verification", "correction", "incomplete", "rejected"],
    };
    const missing = Object.entries(families).flatMap(([p, ks]) => ks.map((k) => p + k)).filter((k) => !admin.en[k] || !admin.hi[k] || !admin.mr[k]);
    expect(missing).toEqual([]);
  });
});
