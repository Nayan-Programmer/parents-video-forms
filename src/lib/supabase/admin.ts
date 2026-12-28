import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "../env";

/**
 * Bypasses Row Level Security. Only for the parent-facing server routes, which
 * do their own checks. Admin pages use `supabase/server.ts` instead, so the
 * database's access rules apply to them.
 */
export function createServiceClient() {
  return createClient(env.supabaseUrl, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
