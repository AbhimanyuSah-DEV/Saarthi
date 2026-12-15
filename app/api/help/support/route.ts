import crypto from "node:crypto";
import { z } from "zod";
import { ok, parseBody } from "@/server/http";
import { getAuthenticatedUser, writeAuditEvent } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { ASSISTANCE_CATEGORIES, MAHARASHTRA_DISTRICTS } from "@/data/assistance-centres";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const category = url.searchParams.get("category")?.trim().toLowerCase() ?? "";

  let categories = ASSISTANCE_CATEGORIES;
  if (q) {
    categories = categories.filter((c) =>
      [c.name.en, c.name.hi, c.name.mr, c.helpsWith.en, c.bring.en].filter(Boolean).join(" ").toLowerCase().includes(q),
    );
  }
  if (category) {
    categories = categories.filter((c) => c.id.toLowerCase() === category);
  }

  const user = await getAuthenticatedUser(req);
  let myTickets: unknown[] = [];
  if (user) {
    const db = getLocalDb();
    myTickets = db.prepare("SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC LIMIT 20").all(user.id);
  }

  return ok({ categories, districts: MAHARASHTRA_DISTRICTS, myTickets, isSyntheticDirectory: true });
}

const SupportSubmitSchema = z.object({
  kind: z.enum(["support_request", "feedback", "assistance_request"]).default("support_request"),
  category: z.string().trim().min(2).max(60),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
  easeRating: z.number().int().min(1).max(5).optional(),
  message: z.string().trim().min(5).max(2000),
  pageRoute: z.string().max(120).optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  const parsed = await parseBody(req, SupportSubmitSchema);
  if (!parsed.ok) return parsed.response;

  const db = getLocalDb();
  const id = `tkt_${crypto.randomBytes(6).toString("hex")}`;
  const now = new Date().toISOString();
  const d = parsed.data;

  db.prepare(
    `INSERT INTO support_tickets (id, user_id, kind, category, locale, ease_rating, message, page_route, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?)`,
  ).run(id, user?.id ?? null, d.kind, d.category, d.locale, d.easeRating ?? null, d.message, d.pageRoute ?? null, now);

  if (user) writeAuditEvent(user.id, `support.${d.kind}`, id, { category: d.category });
  return ok({ id, status: "open", createdAt: now }, 201);
}
