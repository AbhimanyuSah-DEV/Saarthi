import { ok } from "@/server/http";
import { clearSessionCookie, getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (user) writeAuditEvent(user.id, "auth.logout", user.id);
  await clearSessionCookie();
  return ok({ loggedOut: true });
}
