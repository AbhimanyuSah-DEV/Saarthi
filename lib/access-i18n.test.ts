import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { DICT } from "@/lib/i18n";
import { DURATION_OPTIONS, GRANT_SCOPES } from "@/lib/access-core";

const ROOTS = ["components/access", "components/operator", "app/operator", "app/(citizen)/access"];
function files(p: string): string[] {
  if (statSync(p).isFile()) return [p];
  return readdirSync(p).flatMap((n) => files(join(p, n)));
}
const src = ROOTS.flatMap(files).map((f) => readFileSync(f, "utf8")).join("\n");
const keys = new Set([...src.matchAll(/["'`]((?:access|operator)\.[A-Za-z0-9_.]*[A-Za-z0-9_])["'`]/g)].map((m) => m[1]));
const dynamic = [
  ...GRANT_SCOPES.flatMap((s) => [`access.scope.${s}`, `access.scope.${s}.help`]),
  ...DURATION_OPTIONS.map((h) => `access.dur.${h}`),
  ...["pending", "active", "revoked", "expired"].map((s) => `access.state.${s}`), ...["pending", "revoked", "expired"].map((s) => `access.with.${s}`),
  ...["no_grant", "not_accepted", "revoked", "expired", "no_scope"].map((r) => `access.deny.${r}`),
  ...["bad_format", "too_many", "not_found", "revoked", "expired", "already_used", "wrong_role", "wrong_recipient", "own_grant", "failed"].map((r) => `access.claim.err.${r}`),
  ...["scopes", "purpose", "contact", "label", "subject"].map((r) => `access.create.err.${r}`),
  ...["family", "operator"].map((k) => `access.kind.${k}`),
  ...["apply", "status", "docs"].map((k) => `access.purpose.${k}`),
  ...["present", "readback", "docs", "draft_only", "revoke_info", "next_steps"].map((k) => `operator.handoff.item.${k}`),
  ...["grant.created", "grant.accepted", "grant.revoked", "session.started", "session.ended", "read.profile", "read.documents", "read.status", "read.drafts", "document.upload", "draft.created", "draft.saved", "denied", "handoff.item", "handoff.completed", "invite.rejected"].map((a) => `access.act.${a}`),
  ...["locked", "not_found"].map((r) => `operator.draft.err.${r}`),
];
const COMMON_OWNED = new Set(["access.denied", "access.denied.title", "access.denied.body"]);

describe("access / operator messages", () => {
  const all = [...new Set([...keys, ...dynamic])].filter((k) => !COMMON_OWNED.has(k) && !k.endsWith("."));
  it("finds keys to check", () => expect(all.length).toBeGreaterThan(150));
  for (const loc of ["en", "hi", "mr"] as const) {
    it(`has every key in ${loc}`, () => {
      const missing = all.filter((k) => !DICT[loc][k]).filter((k) => !/\$\{/.test(k));
      expect(missing).toEqual([]);
    });
  }
  it("keeps placeholders identical across languages", () => {
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");
    const bad = all.filter((k) => DICT.en[k] && ph(DICT.en[k]) !== ph(DICT.hi[k] ?? "") || DICT.en[k] && ph(DICT.en[k]) !== ph(DICT.mr[k] ?? ""));
    expect(bad).toEqual([]);
  });
});
