import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalAdminClient } from "@/components/portal/portal-admin-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { ReviewLanguage } from "@/lib/review-generator";

export const dynamic = "force-dynamic";

export default async function PortalAdminPage() {
  const supabase = createSupabaseAdminClient();

  const [accountsRes, productsRes, customersRes, profilesRes, reviewsRes] = await Promise.all([
    supabase
      .from("portal_accounts")
      .select("id, login_id, account_type, product_id, customer_id, display_name, is_active, last_login_at, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("products")
      .select("id, product_code, name, qr_short_code, nfc_short_code, destination_url, customer_id")
      .order("product_code", { ascending: true }),
    supabase
      .from("customers")
      .select("id, name, business_name, phone")
      .order("name", { ascending: true }),
    supabase.from("review_profiles").select("*"),
    supabase
      .from("customer_reviews")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(250),
  ]);

  const tableMissing = Boolean(
    accountsRes.error &&
      (accountsRes.error.code === "42P01" ||
        accountsRes.error.message.includes("portal_accounts") ||
        accountsRes.error.message.includes("schema cache"))
  );

  return (
    <PortalAdminClient
      initialAccounts={(accountsRes.data ?? []) as {
        id: string;
        login_id: string;
        account_type: "card" | "customer";
        product_id: string | null;
        customer_id: string | null;
        display_name: string | null;
        is_active: boolean;
        last_login_at: string | null;
        created_at: string;
      }[]}
      products={(productsRes.data ?? []) as {
        id: string;
        product_code: string;
        name: string;
        qr_short_code: string;
        nfc_short_code: string;
        destination_url: string | null;
        customer_id: string | null;
      }[]}
      customers={(customersRes.data ?? []) as {
        id: string;
        name: string;
        business_name: string | null;
        phone: string | null;
      }[]}
      initialProfiles={(profilesRes.data ?? []).map((pr) => {
        const rawKey = typeof pr.gemini_api_key === "string" ? pr.gemini_api_key.trim() : "";
        return {
          product_id: pr.product_id as string,
          enabled: Boolean(pr.enabled),
          business_name: pr.business_name as string,
          category: pr.category as string,
          highlights: (pr.highlights ?? []) as string[],
          language: pr.language as ReviewLanguage,
          google_review_url: (pr.google_review_url ?? null) as string | null,
          website_url: (pr.website_url ?? null) as string | null,
          about_business: (pr.about_business ?? null) as string | null,
          has_gemini_key: Boolean(rawKey),
          gemini_key_hint: rawKey ? `••••${rawKey.slice(-4)}` : null,
        };
      })}
      initialReviews={(reviewsRes.data ?? []) as {
        id: string;
        product_id: string;
        customer_id: string | null;
        rating: number;
        tags: string[];
        review_text: string | null;
        reviewer_name: string | null;
        reviewer_phone: string | null;
        routed_to: "internal" | "google";
        status: "new" | "resolved";
        created_at: string;
      }[]}
      baseUrl={getPublicBaseUrl()}
      tableMissing={tableMissing}
    />
  );
}
