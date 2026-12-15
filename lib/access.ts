import type { GrantScope } from "./types";
import { hasScopeIn } from "./access-core";
import { useAccess } from "@/store/access";

export * from "./access-core";

/**
 * `hasScope(subjectId, granteeId, scope, now)`: the single predicate every operator / trusted-family read
 * or write must pass. Checks the persisted grants: exists, accepted, NOT revoked, NOT expired, scope listed.
 * (Pure variants for tests and explicit lists: `hasScopeIn`, `checkScope` in ./access-core.)
 */
export function hasScope(subjectId: string, granteeId: string, scope: GrantScope, now: Date = new Date()): boolean {
  return hasScopeIn(useAccess.getState().grants, subjectId, granteeId, scope, now);
}
