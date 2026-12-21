import "server-only";
import { cache } from "react";
import { createSupabaseServerClient } from "./server";
import { createSupabaseAdminClient } from "./admin";
import type { AdminUser, WorkspaceSettings } from "@/types/database";
import { DEFAULT_QR_CONFIG } from "@/lib/constants";

// Cached per server request so layout + page share a single auth check
export const getAuthenticatedAdmin = cache(async (): Promise<AdminUser | null> => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;

  if (!userId) return null;

  const { data: admin } = await supabase
    .from("admin_users")
    .select("*")
    .eq("id", userId)
    .maybeSingle();

  if (!admin) return null;
  return admin as AdminUser;
});

export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    throw new Error("Unauthorized: Admin access required.");
  }
  return admin;
}

// Cached per server request so layout + page share workspace settings
export const getWorkspaceSettings = cache(async (): Promise<WorkspaceSettings> => {
  try {
    const adminClient = createSupabaseAdminClient();
    const { data } = await adminClient
      .from("workspace_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (data) return data as WorkspaceSettings;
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
