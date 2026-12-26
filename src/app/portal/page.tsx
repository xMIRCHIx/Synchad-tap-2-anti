import { redirect } from "next/navigation";
import { getPortalSession } from "@/lib/portal-auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PortalDashboardClient } from "@/components/portal/portal-dashboard-client";
import { getPublicBaseUrl } from "@/lib/utils";
import type { ReviewLanguage } from "@/lib/review-generator";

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

  const [profilesRes, reviewsRes] =
    prodIds.length > 0
      ? await Promise.all([
          supabase.from("review_profiles").select("*").in("product_id", prodIds),
          supabase
            .from("customer_reviews")
            .select("*")
            .in("product_id", prodIds)
            .order("created_at", { ascending: false })
            .limit(200),
        ])
      : [{ data: [] }, { data: [] }];

  return (
    <PortalDashboardClient
      account={{
        loginId: session.loginId,
        displayName: acc.display_name || session.loginId.toUpperCase(),
        accountType: acc.account_type,
      }}
      products={prodList}
      profiles={(profilesRes.data ?? []) as {
        product_id: string;
        enabled: boolean;
        business_name: string;
        category: string;
        highlights: string[];
        language: ReviewLanguage;
        google_review_url: string | null;
      }[]}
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
