import { ok } from "@/server/http";
import { clearSessionCookie, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { resetDemoWorkspace } from "@/server/db/seed-runtime";

/**
 * Repeatable demo workspace reset.
 * Affects ONLY synthetic demo personas & demo records (`is_demo = 1`), preserving real accounts.
 */
export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  resetDemoWorkspace();
  if (user?.isDemo) {
    await clearSessionCookie();
  }
  writeAuditEvent(user?.id ?? "demo-reset", "demo.workspace_reset", "demo-root-probe");
  return ok({
    reset: true,
    scope: "demo_workspace_only",
    timestamp: new Date().toISOString(),
  });
}
