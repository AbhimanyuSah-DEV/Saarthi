import crypto from "node:crypto";
import { z } from "zod";
import { ok, fail, parseBody, checkRateLimit, clientIp } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { runAssistantOrchestration } from "@/server/ai/orchestrator";
import { rowToVaultDocument } from "@/server/documents/repo";
import { loadAppFromRow } from "@/server/applications/repo";
import { safeProfileSummary } from "@/services/dashboard";
import type { AiContext, ProfileAnswers } from "@/lib/types";

export const maxDuration = 60;

const ChatSchema = z.object({
  text: z.string().trim().min(1).max(1500),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
  ctx: z.object({
    route: z.string().default("/"),
    step: z.string().optional(),
    selectedSchemeId: z.string().optional(),
    applicationId: z.string().optional(),
    validationErrors: z.array(z.string()).max(5).default([]),
  }).default({ route: "/", validationErrors: [] }),
  subjectId: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  const rlKey = `ai-chat:${user?.id ?? clientIp(req)}`;
  const rl = checkRateLimit(rlKey, 30, 60_000);
  if (!rl.allowed) {
    return fail(429, "rate_limited", "AI rate limit reached. Please wait a moment.", { retryAfterSec: String(rl.retryAfterSec) });
  }

  const parsed = await parseBody(req, ChatSchema);
  if (!parsed.ok) return parsed.response;

  const { text, locale, ctx } = parsed.data;
  const db = getLocalDb();

  let subjectId = parsed.data.subjectId ?? user?.id ?? "";
  let answers: ProfileAnswers = {};
  let vault: ReturnType<typeof rowToVaultDocument>[] = [];
  let apps: ReturnType<typeof loadAppFromRow>[] = [];

  if (user) {
    const subRow = db
      .prepare("SELECT id, owner_id, answers_json FROM subject_profiles WHERE id = ? AND owner_id = ? AND deleted_at IS NULL")
      .get(subjectId, user.id);
    if (subRow) {
      answers = JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers;
      vault = db.prepare("SELECT * FROM documents WHERE owner_id = ? AND deleted_at IS NULL").all(subjectId).map((r) => rowToVaultDocument(r));
      apps = db.prepare("SELECT * FROM applications WHERE owner_id = ? AND subject_id = ? AND deleted_at IS NULL").all(user.id, subjectId).map(loadAppFromRow);
    } else {
      subjectId = user.id;
    }
  }

  const aiCtx: AiContext = {
    route: ctx.route,
    step: ctx.step,
    selectedSchemeId: ctx.selectedSchemeId,
    applicationId: ctx.applicationId,
    locale,
    profileSummary: user ? safeProfileSummary(answers) : {},
    validationErrors: ctx.validationErrors,
    documentMeta: vault.map((d) => ({ type: d.type, status: d.status })),
    applicationStatus: apps.find((a) => a.id === ctx.applicationId)?.status,
  };

  const result = await runAssistantOrchestration(text, {
    locale,
    ctx: aiCtx,
    signedIn: Boolean(user),
    subjectId,
    answers,
    vault,
    apps,
  });

  // Persist AI interaction metadata + tool execution log
  const now = new Date().toISOString();
  for (const tool of result.toolsUsed) {
    db.prepare(
      "INSERT INTO ai_tool_logs (id, actor_id, tool_name, args_json, succeeded, created_at) VALUES (?, ?, ?, ?, 1, ?)",
    ).run(`ait_${crypto.randomBytes(6).toString("hex")}`, user?.id ?? "anon", tool, JSON.stringify({ route: ctx.route }), now);
  }

  return ok({
    reply: result.reply,
    provider: result.provider,
    model: result.model ?? null,
    latencyMs: result.latencyMs ?? null,
    fallbackReason: result.fallbackReason ?? null,
    toolsUsed: result.toolsUsed,
  });
}
