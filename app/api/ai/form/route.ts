import { z } from "zod";
import { ok, fail, parseBody, checkRateLimit, clientIp } from "@/server/http";
import { getAuthenticatedUser } from "@/server/auth/session";
import { getLocalDb } from "@/server/db/local-sqlite";
import { getFormSchema } from "@/data/form-schemas";
import { getScheme } from "@/data/schemes.seed";
import { eligibilityFieldIds } from "@/services/form-core";
import { assistFormFieldWithGemini } from "@/server/ai/orchestrator";
import type { ProfileAnswers } from "@/lib/types";

export const maxDuration = 60;

const FormAssistSchema = z.object({
  userText: z.string().trim().min(1).max(600),
  schemeId: z.string().min(1),
  templateId: z.string().optional(),
  form: z.record(z.string(), z.unknown()).default({}),
  locale: z.enum(["en", "hi", "mr"]).default("en"),
  askedFieldId: z.string().nullable().optional(),
  subjectId: z.string().optional(),
});

export async function POST(req: Request) {
  const user = await getAuthenticatedUser(req);
  if (!user) return fail(401, "unauthorized", "Authentication required.");

  const rl = checkRateLimit(`ai-form:${user.id}:${clientIp(req)}`, 40, 60_000);
  if (!rl.allowed) return fail(429, "rate_limited", "Please wait a moment before sending more messages.");

  const parsed = await parseBody(req, FormAssistSchema);
  if (!parsed.ok) return parsed.response;

  const { userText, schemeId, templateId, form, locale, askedFieldId } = parsed.data;
  const scheme = getScheme(schemeId);
  const schema = getFormSchema(templateId ?? scheme?.templateId ?? "generic");
  const eligibilityIds = scheme ? eligibilityFieldIds(schema, scheme) : new Set<string>();

  const subjectId = parsed.data.subjectId ?? user.id;
  const db = getLocalDb();
  const subRow = db.prepare("SELECT answers_json FROM subject_profiles WHERE id = ? AND deleted_at IS NULL").get(subjectId);
  const answers = subRow ? (JSON.parse(String(subRow.answers_json || "{}")) as ProfileAnswers) : {};

  const res = await assistFormFieldWithGemini({
    userText,
    schema,
    form,
    locale,
    eligibilityIds,
    answers,
    askedFieldId,
  });

  return ok(res);
}
