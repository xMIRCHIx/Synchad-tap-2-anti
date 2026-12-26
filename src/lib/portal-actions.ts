"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { invalidateRedirectCache } from "@/lib/redirect-handler";
import {
  clearPortalSessionCookie,
  generatePortalPassword,
  getPortalSession,
  hashPortalPassword,
  normalizeLoginId,
  setPortalSessionCookie,
  verifyPortalPassword,
} from "@/lib/portal-auth";
import { sanitizeRedirectUrl } from "@/lib/validators";
import type { ReviewLanguage } from "@/lib/review-generator";

/* ============================================================
 * PORTAL LOGIN / LOGOUT
 * ============================================================ */

export async function portalLoginAction(rawLoginId: string, password: string) {
  const loginId = normalizeLoginId(rawLoginId);
  if (!loginId || !password) {
    return { error: "Enter both Login ID and Password." };
  }

  const supabase = createSupabaseAdminClient();
  const { data: account, error } = await supabase
    .from("portal_accounts")
    .select("*")
    .eq("login_id", loginId)
    .maybeSingle();

  if (error) {
    if (error.code === "42P01" || error.message.includes("portal_accounts")) {
      return { error: "Portal setup pending: run migration 0006_portal_and_reviews.sql in Supabase." };
    }
    return { error: "Unable to sign in right now." };
  }

  if (!account || !verifyPortalPassword(password, account.password_hash)) {
    return { error: "Invalid Login ID or Password." };
  }

  if (!account.is_active) {
    return { error: "This portal account is currently paused. Contact admin." };
  }

  await supabase
    .from("portal_accounts")
    .update({ last_login_at: new Date().toISOString() })
    .eq("id", account.id);

  await setPortalSessionCookie({
    accountId: account.id,
    loginId: account.login_id,
    accountType: account.account_type,
    productId: account.product_id,
    customerId: account.customer_id,
    displayName: account.display_name || account.login_id.toUpperCase(),
  });

  return { ok: true };
}

export async function portalLogoutAction() {
  await clearPortalSessionCookie();
  return { ok: true };
}

/* ============================================================
 * PORTAL SELF-SERVICE ACTIONS (Strictly Scoped to Ownership!)
 * ============================================================ */

async function assertPortalOwnsProduct(productId: string) {
  const session = await getPortalSession();
  if (!session) return { error: "Session expired. Please sign in again." };

  const supabase = createSupabaseAdminClient();
  const { data: product } = await supabase
    .from("products")
    .select("id, product_code, customer_id, destination_url, qr_short_code, nfc_short_code")
    .eq("id", productId)
    .maybeSingle();

  if (!product) return { error: "Card not found." };

  if (session.accountType === "card" && session.productId !== product.id) {
    return { error: "Unauthorized for this card." };
  }
  if (session.accountType === "customer" && product.customer_id !== session.customerId) {
    return { error: "Unauthorized for this card." };
  }

  return { session, product, supabase };
}

export async function portalUpdateProductLinkAction(
  productId: string,
  rawUrl: string
) {
  const check = await assertPortalOwnsProduct(productId);
  if ("error" in check) return { error: check.error };
  const { product, supabase } = check;

  const trimmed = rawUrl.trim();
  let safeUrl: string | null = null;
  if (trimmed) {
    const normalized = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) ? trimmed : `https://${trimmed}`;
    safeUrl = sanitizeRedirectUrl(normalized);
    if (!safeUrl) {
      return { error: "Enter a valid link (https://, tel:, mailto:, or upi://)." };
    }
  }

  // Note: NEVER allows modifying qr_short_code or nfc_short_code
  const { error } = await supabase
    .from("products")
    .update({ destination_url: safeUrl, use_separate_urls: false })
    .eq("id", product.id);

  if (error) return { error: error.message };

  if (product.destination_url !== safeUrl) {
    await supabase.from("url_change_logs").insert({
      product_id: product.id,
      field: "destination_url",
      old_value: product.destination_url,
      new_value: safeUrl,
      changed_by: null,
    });
  }

  invalidateRedirectCache(product.qr_short_code);
  invalidateRedirectCache(product.nfc_short_code);
  revalidatePath("/portal");
  revalidatePath("/products");
  revalidatePath(`/products/${product.id}`);
  return { ok: true, destinationUrl: safeUrl };
}

export async function portalSaveReviewProfileAction(
  productId: string,
  input: {
    enabled: boolean;
    business_name: string;
    category: string;
    highlights: string[];
    language: ReviewLanguage;
    google_review_url?: string;
  }
) {
  const check = await assertPortalOwnsProduct(productId);
  if ("error" in check) return { error: check.error };
  const { product, supabase } = check;

  const businessName = input.business_name.trim();
  if (!businessName) return { error: "Business name is required." };

  const googleRaw = (input.google_review_url || "").trim();
  let safeGoogleUrl: string | null = null;
  if (googleRaw) {
    const normalized = /^https?:\/\//i.test(googleRaw) ? googleRaw : `https://${googleRaw}`;
    safeGoogleUrl = sanitizeRedirectUrl(normalized);
    if (!safeGoogleUrl) return { error: "Enter a valid Google Review URL." };
  }

  const cleanHighlights = (input.highlights || [])
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 8);

  const { error } = await supabase.from("review_profiles").upsert(
    {
      product_id: product.id,
      enabled: Boolean(input.enabled),
      business_name: businessName,
      category: input.category || "general",
      highlights: cleanHighlights,
      language: input.language,
      google_review_url: safeGoogleUrl,
    },
    { onConflict: "product_id" }
  );

  if (error) return { error: error.message };
  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  revalidatePath(`/r/${product.qr_short_code}`);
  return { ok: true };
}

export async function portalToggleReviewStatusAction(
  reviewId: string,
  status: "new" | "resolved"
) {
  const session = await getPortalSession();
  if (!session) return { error: "Session expired." };
  const supabase = createSupabaseAdminClient();

  const { data: rev } = await supabase
    .from("customer_reviews")
    .select("id, product_id, customer_id")
    .eq("id", reviewId)
    .maybeSingle();

  if (!rev) return { error: "Review not found." };
  if (session.accountType === "card" && rev.product_id !== session.productId) {
    return { error: "Unauthorized." };
  }
  if (session.accountType === "customer" && rev.customer_id !== session.customerId) {
    return { error: "Unauthorized." };
  }

  const { error } = await supabase
    .from("customer_reviews")
    .update({ status })
    .eq("id", reviewId);
  if (error) return { error: error.message };

  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  return { ok: true };
}

/* ============================================================
 * PUBLIC REVIEW & FEEDBACK SUBMISSION (/r/[code])
 * ============================================================ */

export async function submitCustomerReviewAction(input: {
  productId: string;
  rating: number;
  tags?: string[];
  reviewText?: string;
  reviewerName?: string;
  reviewerPhone?: string;
  routedTo: "internal" | "google";
}) {
  const rating = Math.round(Number(input.rating));
  if (!input.productId || rating < 1 || rating > 5) {
    return { error: "Please select a star rating." };
  }

  const supabase = createSupabaseAdminClient();
  const { data: prod } = await supabase
    .from("products")
    .select("id, customer_id")
    .eq("id", input.productId)
    .maybeSingle();
  if (!prod) return { error: "Card not found." };

  const { error } = await supabase.from("customer_reviews").insert({
    product_id: prod.id,
    customer_id: prod.customer_id,
    rating,
    tags: (input.tags || []).map((t) => String(t).trim()).filter(Boolean).slice(0, 6),
    review_text: input.reviewText?.trim().slice(0, 1500) || null,
    reviewer_name: input.reviewerName?.trim().slice(0, 80) || null,
    reviewer_phone: input.reviewerPhone?.trim().slice(0, 30) || null,
    routed_to: input.routedTo === "google" ? "google" : "internal",
    status: "new",
  });

  if (error) return { error: error.message };
  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  return { ok: true };
}

/* ============================================================
 * ADMIN MANAGEMENT ACTIONS (/portal-admin)
 * ============================================================ */

export async function adminCreatePortalAccountAction(input: {
  accountType: "card" | "customer";
  productId?: string | null;
  customerId?: string | null;
  loginId: string;
  password?: string;
  displayName?: string;
}) {
  await requireAdmin();
  const loginId = normalizeLoginId(input.loginId);
  if (!loginId || loginId.length < 3) {
    return { error: "Login ID must be at least 3 characters." };
  }

  const plainPassword = (input.password || "").trim() || generatePortalPassword(8);
  if (plainPassword.length < 4) {
    return { error: "Password must be at least 4 characters." };
  }

  if (input.accountType === "card" && !input.productId) {
    return { error: "Select a product card." };
  }
  if (input.accountType === "customer" && !input.customerId) {
    return { error: "Select a customer." };
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("portal_accounts")
    .insert({
      login_id: loginId,
      password_hash: hashPortalPassword(plainPassword),
      account_type: input.accountType,
      product_id: input.accountType === "card" ? input.productId : null,
      customer_id: input.accountType === "customer" ? input.customerId : null,
      display_name: input.displayName?.trim() || loginId.toUpperCase(),
      is_active: true,
    })
    .select("id, login_id, account_type, product_id, customer_id, display_name, is_active, last_login_at, created_at")
    .single();

  if (error) {
    if (error.code === "23505") return { error: `Login ID "${loginId}" already exists.` };
    return { error: error.message };
  }

  revalidatePath("/portal-admin");
  return { account: data, plainPassword };
}

export async function adminResetPortalPasswordAction(accountId: string, newPassword?: string) {
  await requireAdmin();
  const plainPassword = (newPassword || "").trim() || generatePortalPassword(8);
  if (plainPassword.length < 4) {
    return { error: "Password must be at least 4 characters." };
  }
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("portal_accounts")
    .update({ password_hash: hashPortalPassword(plainPassword) })
    .eq("id", accountId);
  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  return { ok: true, plainPassword };
}

export async function adminTogglePortalAccountAction(accountId: string, isActive: boolean) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("portal_accounts")
    .update({ is_active: isActive })
    .eq("id", accountId);
  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  return { ok: true };
}

export async function adminDeletePortalAccountAction(accountId: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("portal_accounts").delete().eq("id", accountId);
  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  return { ok: true };
}

export async function adminSaveReviewProfileAction(
  productId: string,
  input: {
    enabled: boolean;
    business_name: string;
    category: string;
    highlights: string[];
    language: ReviewLanguage;
    google_review_url?: string;
  }
) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();

  const businessName = input.business_name.trim();
  if (!businessName) return { error: "Business name is required." };

  const googleRaw = (input.google_review_url || "").trim();
  let safeGoogleUrl: string | null = null;
  if (googleRaw) {
    const normalized = /^https?:\/\//i.test(googleRaw) ? googleRaw : `https://${googleRaw}`;
    safeGoogleUrl = sanitizeRedirectUrl(normalized);
    if (!safeGoogleUrl) return { error: "Enter a valid Google Review URL." };
  }

  const { data, error } = await supabase
    .from("review_profiles")
    .upsert(
      {
        product_id: productId,
        enabled: Boolean(input.enabled),
        business_name: businessName,
        category: input.category || "general",
        highlights: (input.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 8),
        language: input.language,
        google_review_url: safeGoogleUrl,
      },
      { onConflict: "product_id" }
    )
    .select("*")
    .single();

  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  return { profile: data };
}

export async function adminToggleReviewStatusAction(reviewId: string, status: "new" | "resolved") {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("customer_reviews")
    .update({ status })
    .eq("id", reviewId);
  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  return { ok: true };
}

export async function adminDeleteReviewAction(reviewId: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("customer_reviews").delete().eq("id", reviewId);
  if (error) return { error: error.message };
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  return { ok: true };
}

export async function adminActivateReviewHelperOnCardAction(
  productId: string,
  helperUrl: string
) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { data: prod, error: fetchErr } = await supabase
    .from("products")
    .select("id, destination_url, qr_short_code, nfc_short_code")
    .eq("id", productId)
    .maybeSingle();

  if (fetchErr || !prod) return { error: "Product not found." };

  const safeUrl = sanitizeRedirectUrl(helperUrl);
  if (!safeUrl) return { error: "Invalid review helper URL." };

  const { error } = await supabase
    .from("products")
    .update({ destination_url: safeUrl, use_separate_urls: false })
    .eq("id", prod.id);
  if (error) return { error: error.message };

  if (prod.destination_url !== safeUrl) {
    await supabase.from("url_change_logs").insert({
      product_id: prod.id,
      field: "destination_url",
      old_value: prod.destination_url,
      new_value: safeUrl,
      changed_by: null,
    });
  }

  invalidateRedirectCache(prod.qr_short_code);
  invalidateRedirectCache(prod.nfc_short_code);
  revalidatePath("/products");
  revalidatePath(`/products/${prod.id}`);
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  return { ok: true };
}
