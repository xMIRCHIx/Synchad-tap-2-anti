import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/portal-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalDashboardClient } from "@/components/portal/portal-dashboard-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { ReviewLanguage } from "@/lib/review-generator";
import type { SmartHub } from "@/lib/smart-hubs";

export const dynamic = "force-dynamic";

export default async function PortalPage() {
  const session = await getPortalSession();
  if (!session) redirect("/portal/login");

  const supabase = createSupabaseAdminClient();

  // Verify account is still active in DB
  const { data: acc } = await supabase
    .from("portal_accounts")
    .select("id, is_active, display_name, account_type, product_id, customer_id")
    .eq("id", session.accountId)
    .maybeSingle();

  if (!acc || !acc.is_active) {
    redirect("/portal/login");
  }

  let prodQuery = supabase
    .from("products")
    .select("id, product_code, name, product_type, status, destination_url, qr_short_code, nfc_short_code, qr_scan_count, nfc_tap_count")
    .order("product_code", { ascending: true });

  if (acc.account_type === "card" && acc.product_id) {
    prodQuery = prodQuery.eq("id", acc.product_id);
  } else if (acc.account_type === "customer" && acc.customer_id) {
    prodQuery = prodQuery.eq("customer_id", acc.customer_id);
  } else {
    redirect("/portal/login");
  }

  const { data: products } = await prodQuery;
  const prodList = products ?? [];
  const prodIds = prodList.map((p) => p.id);

  const [profilesRes, reviewsRes, hubsRes] =
    prodIds.length > 0
      ? await Promise.all([
          supabase.from("review_profiles").select("*").in("product_id", prodIds),
          supabase
            .from("customer_reviews")
            .select("*")
            .in("product_id", prodIds)
            .order("created_at", { ascending: false })
            .limit(200),
          supabase.from("smart_hubs").select("*").order("created_at", { ascending: false }),
        ])
      : [{ data: [] }, { data: [] }, { data: [] }];

  // Filter hubs strictly to those belonging to this owner's cards (linked by destination_url or product_code slug prefix)
  const ownedHubs = ((hubsRes.data ?? []) as SmartHub[]).filter((h) =>
    prodList.some(
      (p) =>
        (p.destination_url || "").toLowerCase().includes(`/h/${h.slug.toLowerCase()}`) ||
        h.slug.toLowerCase().startsWith(p.product_code.toLowerCase())
    )
  );

  return (
    <PortalDashboardClient
      account={{
        loginId: session.loginId,
        displayName: acc.display_name || session.loginId.toUpperCase(),
        accountType: acc.account_type,
      }}
      products={prodList}
      initialHubs={ownedHubs}
      profiles={(profilesRes.data ?? []).map((pr) => {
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
    />
  );
}
