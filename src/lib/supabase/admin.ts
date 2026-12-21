import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const g = globalThis as typeof globalThis & {
  __tapsyncSupabaseAdmin?: SupabaseClient;
};

/**
 * Reuses a singleton service_role client on warm server instances
 * so NFC/QR redirects keep HTTPS sockets warm instead of re-initializing per tap.
 */
export function createSupabaseAdminClient(): SupabaseClient {
  if (g.__tapsyncSupabaseAdmin) {
    return g.__tapsyncSupabaseAdmin;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Supabase server credentials are missing in environment variables.");
  }

  const client = createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  g.__tapsyncSupabaseAdmin = client;
  return client;
}
