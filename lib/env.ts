import { z } from "zod";

/**
 * Safe configuration validation (never leaks secret values to the browser).
 */
function cleanVal(v: string | undefined): string {
  if (!v) return "";
  const stripped = v.replace(/\s+#.*$/, "").trim();
  if (!stripped || stripped.startsWith("#")) return "";
  if (stripped === "your_supabase_project_url" || stripped === "your_supabase_publishable_key") return "";
  return stripped;
}

const serverEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_URL: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().optional(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().optional(),
  GOV_ADAPTER_MODE: z.string().optional(),
  GOV_API_TOKEN: z.string().optional(),
  SAARTHI_SESSION_SECRET: z.string().optional(),
  LOCAL_DB_PATH: z.string().optional(),
  SMS_API_KEY: z.string().optional(),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  FCM_SERVER_CREDENTIALS: z.string().optional(),
});

export interface SystemReadiness {
  mode: "supabase" | "supabase-partial-local-db" | "local-sqlite";
  database: { configured: boolean; provider: "supabase-postgres" | "local-sqlite" };
  auth: { configured: boolean; provider: "supabase-auth" | "local-httponly-cookie"; supabaseAuthReady: boolean };
  storage: { configured: boolean; provider: "supabase-private-storage" | "local-private-fs" };
  gemini: { configured: boolean; model: string; mode: "live" | "demo-fallback" };
  government: { adapterMode: "sandbox" | "handoff" | "live"; liveCredentialsConfigured: boolean };
  notifications: {
    inApp: true;
    sms: boolean;
    whatsapp: boolean;
    email: boolean;
    push: boolean;
  };
  missingForProduction: string[];
}

export function getServerEnv() {
  const parsed = serverEnvSchema.safeParse(process.env);
  const d = parsed.success ? parsed.data : process.env;

  const url = cleanVal(d.NEXT_PUBLIC_SUPABASE_URL);
  const validUrl = /^https?:\/\/.+/.test(url) ? url : "";
  const anonKey = cleanVal(d.NEXT_PUBLIC_SUPABASE_ANON_KEY) || cleanVal(d.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const serviceKey = cleanVal(d.SUPABASE_SERVICE_ROLE_KEY);
  const rawMode = cleanVal(d.GOV_ADAPTER_MODE);
  const govMode = rawMode === "live" || rawMode === "handoff" || rawMode === "sandbox" ? rawMode : "sandbox";
  const vercelHost = cleanVal(process.env.VERCEL_PROJECT_PRODUCTION_URL) || cleanVal(process.env.VERCEL_URL);
  const defaultAppUrl = vercelHost ? `https://${vercelHost}` : "http://localhost:3000";

  return {
    NEXT_PUBLIC_APP_URL: cleanVal(d.NEXT_PUBLIC_APP_URL) || defaultAppUrl,
    NEXT_PUBLIC_SUPABASE_URL: validUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceKey,
    GEMINI_API_KEY: cleanVal(d.GEMINI_API_KEY),
    GEMINI_MODEL: cleanVal(d.GEMINI_MODEL) || "gemini-3.5-flash-lite",
    GOV_ADAPTER_MODE: govMode as "sandbox" | "handoff" | "live",
    GOV_API_TOKEN: cleanVal(d.GOV_API_TOKEN),
    SAARTHI_SESSION_SECRET: cleanVal(d.SAARTHI_SESSION_SECRET),
    LOCAL_DB_PATH: cleanVal(d.LOCAL_DB_PATH) || ".saarthi-local/saarthi.db",
    SMS_API_KEY: cleanVal(d.SMS_API_KEY),
    WHATSAPP_ACCESS_TOKEN: cleanVal(d.WHATSAPP_ACCESS_TOKEN),
    RESEND_API_KEY: cleanVal(d.RESEND_API_KEY),
    FCM_SERVER_CREDENTIALS: cleanVal(d.FCM_SERVER_CREDENTIALS),
  };
}

export function isSupabaseClientConfigured(): boolean {
  const e = getServerEnv();
  return Boolean(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function isSupabaseConfigured(): boolean {
  const e = getServerEnv();
  return Boolean(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY && e.SUPABASE_SERVICE_ROLE_KEY);
}

export function isGeminiConfigured(): boolean {
  const e = getServerEnv();
  return Boolean(e.GEMINI_API_KEY && e.GEMINI_API_KEY.length > 10);
}

export function getSystemReadiness(): SystemReadiness {
  const e = getServerEnv();
  const supaClient = isSupabaseClientConfigured();
  const supaAdmin = isSupabaseConfigured();
  const gemini = isGeminiConfigured();
  const missing: string[] = [];
  if (!e.NEXT_PUBLIC_SUPABASE_URL) missing.push("NEXT_PUBLIC_SUPABASE_URL");
  if (!e.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or NEXT_PUBLIC_SUPABASE_ANON_KEY)");
  if (!e.SUPABASE_SERVICE_ROLE_KEY) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (!gemini) missing.push("GEMINI_API_KEY");
  if (!e.SAARTHI_SESSION_SECRET) missing.push("SAARTHI_SESSION_SECRET");

  return {
    mode: supaAdmin ? "supabase" : supaClient ? "supabase-partial-local-db" : "local-sqlite",
    database: { configured: true, provider: supaAdmin ? "supabase-postgres" : "local-sqlite" },
    auth: {
      configured: true,
      provider: supaClient ? "supabase-auth" : "local-httponly-cookie",
      supabaseAuthReady: supaClient,
    },
    storage: { configured: true, provider: supaAdmin ? "supabase-private-storage" : "local-private-fs" },
    gemini: { configured: gemini, model: e.GEMINI_MODEL, mode: gemini ? "live" : "demo-fallback" },
    government: {
      adapterMode: e.GOV_ADAPTER_MODE,
      liveCredentialsConfigured: Boolean(e.GOV_API_TOKEN),
    },
    notifications: {
      inApp: true,
      sms: Boolean(e.SMS_API_KEY),
      whatsapp: Boolean(e.WHATSAPP_ACCESS_TOKEN),
      email: Boolean(e.RESEND_API_KEY),
      push: Boolean(e.FCM_SERVER_CREDENTIALS),
    },
    missingForProduction: missing,
  };
}
