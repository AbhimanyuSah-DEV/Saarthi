import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv, isSupabaseClientConfigured, isSupabaseConfigured } from "@/lib/env";

let adminClient: SupabaseClient | null = null;
let anonClient: SupabaseClient | null = null;

/**
 * Server-only Supabase client using the service role key for privileged operations
 * (migrations/sync/admin aggregations/signed storage URLs). Never imported in client code.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (adminClient) return adminClient;
  const env = getServerEnv();
  adminClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return adminClient;
}

/**
 * Anon / Publishable Supabase client for standard Auth signUp / signInWithPassword / public catalogue reads.
 */
export function getSupabaseAnon(): SupabaseClient | null {
  if (!isSupabaseClientConfigured()) return null;
  if (anonClient) return anonClient;
  const env = getServerEnv();
  anonClient = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return anonClient;
}

/**
 * Per-request Supabase client scoped to a user JWT so PostgreSQL RLS policies apply.
 */
export function getSupabaseForToken(accessToken?: string): SupabaseClient | null {
  if (!isSupabaseClientConfigured()) return null;
  const env = getServerEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
    ...(accessToken
      ? { global: { headers: { Authorization: `Bearer ${accessToken}` } } }
      : {}),
  });
}
