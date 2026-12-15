import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { containsIdLikeNumber } from "@/lib/ai/guardrails";

const EventSchema = z.object({
  kind: z.enum(["stage", "barrier"]).default("barrier"),
  stage: z.enum(["onboarding", "matching", "documents", "draft", "review", "submitted", "correction", "resolved", "discovery"]),
  reason: z.enum([
    "onboarding_abandoned", "unknown_criterion", "document_missing", "document_invalid",
    "validation_failure", "assistance_requested", "correction_reason", "other",
  ]).optional(),
  detail: z.string().max(60).regex(/^[a-zA-Z0-9_:-]*$/).optional(),
  schemeId: z.string().max(60).nullable().optional(),
  language: z.enum(["en", "hi", "mr"]).default("en"),
  region: z.string().max(40).default("Maharashtra"),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  const parsed = await parseBody(req, EventSchema);
  if (!parsed.ok) return parsed.response;

  const d = parsed.data;
  if (d.detail && containsIdLikeNumber(d.detail)) {
    return fail(400, "pii_not_allowed", "Analytics taxonomy detail cannot contain identifier-like numbers.");
  }

  const db = getLocalDb();
  const id = `ev_${crypto.randomBytes(8).toString("hex")}`;
  const journeyId = user ? `obs-${user.id}` : "obs-anon";
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO analytics_events (id, journey_id, kind, stage, reason, detail, scheme_id, language, region, source, occurred_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'observed', ?)`,
  ).run(id, journeyId, d.kind, d.stage, d.reason ?? null, d.detail ?? null, d.schemeId ?? null, d.language, d.region, now);

  return ok({ recorded: true, id }, 201);
}
