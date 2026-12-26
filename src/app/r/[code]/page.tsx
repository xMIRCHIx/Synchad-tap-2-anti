import type { Metadata } from "next";
import { Star } from "lucide-react";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ReviewHelperClient } from "@/components/reviews/review-helper-client";
import { BUSINESS_CATEGORIES, type ReviewLanguage } from "@/lib/review-generator";

export const dynamic = "force-dynamic";

async function loadReviewTarget(code: string) {
  const clean = code.trim().toLowerCase();
  if (!clean) return null;
  const supabase = createSupabaseAdminClient();

  const { data: product } = await supabase
    .from("products")
    .select("id, product_code, name, destination_url, qr_short_code, nfc_short_code, customers(business_name, name)")
    .or(`qr_short_code.eq.${clean},nfc_short_code.eq.${clean}`)
    .limit(1)
    .maybeSingle();

  if (!product) return null;

  const { data: profile } = await supabase
    .from("review_profiles")
    .select("*")
    .eq("product_id", product.id)
    .maybeSingle();

  return { product, profile };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ code: string }>;
}): Promise<Metadata> {
  const { code } = await params;
  const res = await loadReviewTarget(code);
  const cust = res?.product?.customers as { business_name?: string | null; name?: string | null } | null;
  const title = res?.profile?.business_name || cust?.business_name || res?.product?.name || "Leave a Review";
  return {
    title: `Rate ${title}`,
    description: `Share your experience with ${title}`,
  };
}

export default async function PublicReviewHelperPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const res = await loadReviewTarget(code);

  if (!res) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#0a0e14] px-6 text-white">
        <div className="w-full max-w-sm rounded-3xl border border-white/10 bg-white/[0.04] p-8 text-center">
          <Star className="mx-auto h-10 w-10 text-amber-300/60" />
          <h1 className="mt-4 text-lg font-semibold">Review card not found</h1>
          <p className="mt-1.5 text-xs text-slate-400">
            Please double-check the QR code or NFC card link.
          </p>
        </div>
      </div>
    );
  }

  const cust = res.product.customers as { business_name?: string | null; name?: string | null } | null;
  const businessName =
    res.profile?.business_name || cust?.business_name || cust?.name || res.product.name;
  const category = res.profile?.category || "general";
  const catMeta = BUSINESS_CATEGORIES.find((c) => c.id === category) ?? BUSINESS_CATEGORIES[BUSINESS_CATEGORIES.length - 1];
  const highlights =
    Array.isArray(res.profile?.highlights) && res.profile.highlights.length > 0
      ? res.profile.highlights
      : catMeta.defaultHighlights;
  const language = (res.profile?.language as ReviewLanguage) || "english";
  const googleReviewUrl =
    res.profile?.google_review_url ||
    (res.product.destination_url &&
    !res.product.destination_url.includes("/r/")
      ? res.product.destination_url
      : null);

  const hasGeminiKey = Boolean(
    (typeof res.profile?.gemini_api_key === "string" && res.profile.gemini_api_key.trim()) ||
      process.env.GEMINI_API_KEY?.trim()
  );

  return (
    <ReviewHelperClient
      productId={res.product.id}
      businessName={businessName}
      category={category}
      highlights={highlights}
      defaultLanguage={language}
      googleReviewUrl={googleReviewUrl}
      hasGeminiKey={hasGeminiKey}
    />
  );
}
