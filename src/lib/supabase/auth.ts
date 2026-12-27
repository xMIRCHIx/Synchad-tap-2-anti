import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "./server";
import { createSupabaseAdminClient } from "./admin";
import { getCachedSupabaseJwks } from "./jwks-cache";
import type { AdminUser, WorkspaceSettings } from "@/types/database";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";

// In-memory caches on warm server instances (eliminates redundant DB hits across tab switches)
const CACHE_TTL_MS = 300_000;
const g = globalThis as typeof globalThis & {
  __tapsyncAdminCache?: Map<string, { data: AdminUser; exp: number }>;
  __tapsyncSettingsCache?: { data: WorkspaceSettings; exp: number };
};
if (!g.__tapsyncAdminCache) g.__tapsyncAdminCache = new Map();

export function invalidateWorkspaceSettingsCache() {
  g.__tapsyncSettingsCache = undefined;
}

export function invalidateAdminCache(userId?: string) {
  if (userId) g.__tapsyncAdminCache?.delete(userId);
  else g.__tapsyncAdminCache?.clear();
}

async function fetchAdminById(userId: string): Promise<AdminUser | null> {
  const cached = g.__tapsyncAdminCache?.get(userId);
  if (cached && cached.exp > Date.now()) {
    return cached.data;
  }

  const adminClient = createSupabaseAdminClient();
  const { data: admin } = await adminClient
    .from("admin_users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!admin) return null;
  const typed = admin as AdminUser;
  g.__tapsyncAdminCache?.set(userId, { data: typed, exp: Date.now() + CACHE_TTL_MS });
  return typed;
}

// Cached per server request AND reuses verified user ID set by proxy.ts (prevents double Auth round-trip)
export const getAuthenticatedAdmin = cache(async (): Promise<AdminUser | null> => {
  try {
    const hdrs = await headers();
    const verifiedUid = hdrs.get("x-tapsync-uid");
    if (verifiedUid) {
      return await fetchAdminById(verifiedUid);
    }
  } catch {
    // Fallback to cookie verification outside normal request header context
  }

  const [supabase, jwks] = await Promise.all([
    createSupabaseServerClient(),
    getCachedSupabaseJwks(),
  ]);
  const { data } = await supabase.auth.getClaims(undefined, jwks ? { jwks } : undefined);
  const userId = data?.claims?.sub;
  if (!userId) return null;
  return await fetchAdminById(userId);
});

// Strict fresh check for mutations / Server Actions (never trusts proxy header shortcut)
export async function requireAdmin(): Promise<AdminUser> {
  const [supabase, jwks] = await Promise.all([
    createSupabaseServerClient(),
    getCachedSupabaseJwks(),
  ]);
  const { data } = await supabase.auth.getClaims(undefined, jwks ? { jwks } : undefined);
  const userId = data?.claims?.sub;
  if (!userId) {
    throw new Error("Unauthorized: Admin access required.");
  }
  const admin = await fetchAdminById(userId);
  if (!admin) {
    throw new Error("Unauthorized: Admin access required.");
  }
  return admin;
}

// Cached per server request + 60s warm-instance TTL (invalidated immediately on Settings save)
export const getWorkspaceSettings = cache(async (): Promise<WorkspaceSettings> => {
  if (g.__tapsyncSettingsCache && g.__tapsyncSettingsCache.exp > Date.now()) {
    return g.__tapsyncSettingsCache.data;
  }

  try {
    const adminClient = createSupabaseAdminClient();
    const { data } = await adminClient
      .from("workspace_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (data) {
      const typed = data as WorkspaceSettings;
      g.__tapsyncSettingsCache = { data: typed, exp: Date.now() + CACHE_TTL_MS };
      return typed;
    }
  } catch {
    // Return fallback settings before initial SQL migration is run
  }
  return {
    id: 1,
    brand_name: "TapSync",
    product_prefix: "TS",
    currency_code: "INR",
    currency_symbol: "₹",
    default_qr_config: DEFAULT_QR_CONFIG,
    default_prices: {
      google_review: { selling: 499, cost: 120 },
      website: { selling: 499, cost: 120 },
      visiting_card: { selling: 399, cost: 90 },
      instagram: { selling: 449, cost: 110 },
      menu: { selling: 699, cost: 160 },
      whatsapp: { selling: 449, cost: 110 },
      payment: { selling: 499, cost: 120 },
      youtube: { selling: 449, cost: 110 },
      facebook: { selling: 449, cost: 110 },
      linkedin: { selling: 449, cost: 110 },
      maps: { selling: 499, cost: 120 },
      portfolio: { selling: 499, cost: 120 },
      wifi: { selling: 399, cost: 90 },
      custom: { selling: 499, cost: 120 },
    },
    updated_at: new Date().toISOString(),
  };
});
