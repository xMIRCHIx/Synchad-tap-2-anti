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
import { generateSmartReview, getCategoryMeta, type ReviewLanguage } from "@/lib/review-generator";
import { analyzeBusinessWebsite } from "@/lib/website-autofill";
import {
  buildHubPublicUrl,
  sanitizeHubSlug,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubThemeId,
  type SmartHub,
} from "@/lib/smart-hubs";
import { getPublicBaseUrl } from "@/lib/utils";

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
    website_url?: string;
    about_business?: string;
    gemini_api_key?: string;
    clear_gemini_key?: boolean;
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

  const websiteRaw = (input.website_url || "").trim();
  let safeWebsiteUrl: string | null = null;
  if (websiteRaw) {
    const normalized = /^https?:\/\//i.test(websiteRaw) ? websiteRaw : `https://${websiteRaw}`;
    safeWebsiteUrl = sanitizeRedirectUrl(normalized);
    if (!safeWebsiteUrl) return { error: "Enter a valid Website URL." };
  }

  const cleanHighlights = (input.highlights || [])
    .map((h) => h.trim())
    .filter(Boolean)
    .slice(0, 8);

  const upsertPayload: Record<string, unknown> = {
    product_id: product.id,
    enabled: Boolean(input.enabled),
    business_name: businessName,
    category: input.category || "general",
    highlights: cleanHighlights,
    language: input.language,
    google_review_url: safeGoogleUrl,
    website_url: safeWebsiteUrl,
    about_business: (input.about_business || "").trim().slice(0, 500) || null,
  };
  if (input.clear_gemini_key) {
    upsertPayload.gemini_api_key = null;
  } else if (input.gemini_api_key?.trim()) {
    upsertPayload.gemini_api_key = input.gemini_api_key.trim();
  }

  const { data: saved, error } = await supabase
    .from("review_profiles")
    .upsert(upsertPayload, { onConflict: "product_id" })
    .select(
      "product_id, enabled, business_name, category, highlights, language, google_review_url, website_url, about_business, gemini_api_key"
    )
    .single();

  if (error) {
    if (error.message.includes("website_url") || error.message.includes("about_business")) {
      return { error: "Database update needed: run supabase/migrations/0008_review_website_about.sql in Supabase SQL Editor." };
    }
    return { error: error.message };
  }
  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  revalidatePath(`/r/${product.qr_short_code}`);
  const rawKey = typeof saved?.gemini_api_key === "string" ? saved.gemini_api_key : "";
  return {
    ok: true,
    has_gemini_key: Boolean(rawKey),
    gemini_key_hint: rawKey ? `••••${rawKey.slice(-4)}` : null,
  };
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

/**
 * Allows the business owner to pause or resume their own card temporarily
 * without ever touching the permanent qr_short_code or nfc_short_code.
 */
export async function portalToggleCardStatusAction(
  productId: string,
  nextStatus: "active" | "paused"
) {
  if (nextStatus !== "active" && nextStatus !== "paused") {
    return { error: "Invalid card status." };
  }
  const check = await assertPortalOwnsProduct(productId);
  if ("error" in check) return { error: check.error };
  const { product, supabase } = check;

  const { error } = await supabase
    .from("products")
    .update({ status: nextStatus })
    .eq("id", product.id);
  if (error) return { error: error.message };

  invalidateRedirectCache(product.qr_short_code);
  invalidateRedirectCache(product.nfc_short_code);
  revalidatePath("/portal");
  revalidatePath("/products");
  revalidatePath(`/products/${product.id}`);
  return { ok: true, status: nextStatus };
}

/**
 * Allows the business owner to rename their card label (e.g. "Billing Counter Stand")
 * without touching product_code, qr_short_code, or nfc_short_code.
 */
export async function portalUpdateCardLabelAction(
  productId: string,
  rawName: string
) {
  const cleanName = rawName.trim().slice(0, 80);
  if (cleanName.length < 2) return { error: "Enter a card label (at least 2 characters)." };

  const check = await assertPortalOwnsProduct(productId);
  if ("error" in check) return { error: check.error };
  const { product, supabase } = check;

  const { error } = await supabase
    .from("products")
    .update({ name: cleanName })
    .eq("id", product.id);
  if (error) return { error: error.message };

  revalidatePath("/portal");
  revalidatePath("/products");
  return { ok: true, name: cleanName };
}

/**
 * Allows the business owner to delete a review item from their own inbox.
 */
export async function portalDeleteReviewAction(reviewId: string) {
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

  const { error } = await supabase.from("customer_reviews").delete().eq("id", reviewId);
  if (error) return { error: error.message };

  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  return { ok: true };
}

/**
 * Allows the logged-in business owner to change their own portal password & display name.
 */
export async function portalChangeOwnAccountAction(input: {
  displayName?: string;
  currentPassword?: string;
  newPassword?: string;
}) {
  const session = await getPortalSession();
  if (!session) return { error: "Session expired. Please sign in again." };
  const supabase = createSupabaseAdminClient();

  const { data: acc, error: fetchErr } = await supabase
    .from("portal_accounts")
    .select("*")
    .eq("id", session.accountId)
    .maybeSingle();
  if (fetchErr || !acc) return { error: "Account not found." };

  const updates: Record<string, unknown> = {};
  if (typeof input.displayName === "string" && input.displayName.trim().length >= 2) {
    updates.display_name = input.displayName.trim().slice(0, 80);
  }

  if (input.newPassword && input.newPassword.trim().length > 0) {
    if (!input.currentPassword || !verifyPortalPassword(input.currentPassword, acc.password_hash)) {
      return { error: "Current password is incorrect." };
    }
    if (input.newPassword.trim().length < 4) {
      return { error: "New password must be at least 4 characters." };
    }
    updates.password_hash = hashPortalPassword(input.newPassword.trim());
  }

  if (Object.keys(updates).length === 0) {
    return { error: "Nothing to update." };
  }

  const { error } = await supabase
    .from("portal_accounts")
    .update(updates)
    .eq("id", acc.id);
  if (error) return { error: error.message };

  const nextDisplay =
    (typeof updates.display_name === "string" ? updates.display_name : acc.display_name) ||
    acc.login_id.toUpperCase();

  await setPortalSessionCookie({
    accountId: acc.id,
    loginId: acc.login_id,
    accountType: acc.account_type,
    productId: acc.product_id,
    customerId: acc.customer_id,
    displayName: nextDisplay,
  });

  revalidatePath("/portal");
  revalidatePath("/portal-admin");
  return { ok: true, displayName: nextDisplay };
}

/**
 * Allows the logged-in business owner to create/edit a Smart Link Hub for their own card,
 * automatically wiring any Google Review button inside the hub to `/r/[qr_short_code]`
 * so 1-3★ stays private in their inbox and 4-5★ generates AI reviews + opens Google!
 */
export async function portalSaveCardSmartHubAction(input: {
  productId: string;
  hubId?: string;
  title: string;
  subtitle?: string;
  badge_text?: string;
  theme: HubThemeId;
  layout_style: HubLayoutStyle;
  links: HubLinkItem[];
  activateOnCard: boolean;
}): Promise<{ hub?: SmartHub; destinationUrl?: string; error?: string }> {
  const check = await assertPortalOwnsProduct(input.productId);
  if ("error" in check) return { error: check.error };
  const { product, supabase } = check;

  const title = input.title.trim();
  if (!title) return { error: "Enter your shop / brand name." };

  const baseUrl = getPublicBaseUrl().replace(/\/+$/, "");
  const helperUrl = `${baseUrl}/r/${product.qr_short_code}`;

  // Capture any raw Google Review URL the client typed into the Google Review button,
  // save it to review_profiles, and route the hub button through /r/[qr_short_code]
  let capturedGoogleUrl: string | null = null;
  const cleanedLinks: HubLinkItem[] = (input.links || [])
    .map((l, idx) => {
      const rawUrl = String(l.url || "").trim();
      const explicitDest = String(l.google_review_url || "").trim();
      if (l.type === "google_review") {
        if (explicitDest) {
          capturedGoogleUrl = explicitDest;
        } else if (rawUrl && !rawUrl.includes("/r/")) {
          capturedGoogleUrl = rawUrl;
        }
        return {
          id: String(l.id || `lnk-${idx}-${Date.now()}`),
          type: l.type,
          label: String(l.label || "Rate us on Google").trim(),
          subtitle: String(l.subtitle || "").trim() || undefined,
          url: helperUrl,
          highlight: Boolean(l.highlight),
          google_review_url: capturedGoogleUrl || undefined,
        };
      }
      return {
        id: String(l.id || `lnk-${idx}-${Date.now()}`),
        type: l.type,
        label: String(l.label || "").trim(),
        subtitle: String(l.subtitle || "").trim() || undefined,
        url: rawUrl,
        highlight: Boolean(l.highlight),
        qr_image_url:
          l.type === "upi" && l.qr_image_url?.trim() ? l.qr_image_url.trim() : undefined,
      };
    })
    .filter(
      (l) =>
        l.label.length > 0 &&
        (l.url.length > 0 ||
          l.type === "google_review" ||
          (l.type === "upi" && Boolean(l.qr_image_url)))
    );

  // Sync review_profiles if a raw Google URL was pasted
  if (capturedGoogleUrl) {
    const normalized = /^https?:\/\//i.test(capturedGoogleUrl)
      ? capturedGoogleUrl
      : `https://${capturedGoogleUrl}`;
    const safeG = sanitizeRedirectUrl(normalized);
    if (safeG) {
      const { data: existingProf } = await supabase
        .from("review_profiles")
        .select("product_id, google_review_url")
        .eq("product_id", product.id)
        .maybeSingle();
      if (!existingProf) {
        await supabase.from("review_profiles").insert({
          product_id: product.id,
          enabled: true,
          business_name: title,
          category: "general",
          google_review_url: safeG,
        });
      } else {
        await supabase
          .from("review_profiles")
          .update({ google_review_url: safeG })
          .eq("product_id", product.id);
      }
    }
  }

  // Verify ownership if editing an existing hub
  let targetHubId: string | null = null;
  let targetSlug = sanitizeHubSlug(`${product.product_code}-${title}`);
  if (!targetSlug || targetSlug.length < 3) {
    targetSlug = sanitizeHubSlug(`hub-${product.product_code}`);
  }

  if (input.hubId) {
    const { data: existingHub } = await supabase
      .from("smart_hubs")
      .select("id, slug")
      .eq("id", input.hubId)
      .maybeSingle();
    if (
      existingHub &&
      ((product.destination_url || "").toLowerCase().includes(`/h/${existingHub.slug.toLowerCase()}`) ||
        existingHub.slug.toLowerCase().startsWith(product.product_code.toLowerCase()))
    ) {
      targetHubId = existingHub.id;
      targetSlug = existingHub.slug;
    }
  }

  // Also check if a hub with the card's deterministic slug prefix already exists
  if (!targetHubId) {
    const { data: byPrefix } = await supabase
      .from("smart_hubs")
      .select("id, slug")
      .ilike("slug", `${product.product_code.toLowerCase()}%`)
      .limit(1)
      .maybeSingle();
    if (byPrefix) {
      targetHubId = byPrefix.id;
      targetSlug = byPrefix.slug;
    }
  }

  const payload = {
    slug: targetSlug,
    title,
    subtitle: input.subtitle?.trim() || null,
    badge_text: input.badge_text?.trim() || "Verified Business",
    theme: input.theme,
    layout_style: input.layout_style,
    links: cleanedLinks,
    footer_text: "Powered by TapSync",
    is_active: true,
  };

  let savedHub: SmartHub | null = null;
  if (targetHubId) {
    const { data, error } = await supabase
      .from("smart_hubs")
      .update(payload)
      .eq("id", targetHubId)
      .select("*")
      .single();
    if (error) return { error: error.message };
    savedHub = data as SmartHub;
  } else {
    const { data, error } = await supabase
      .from("smart_hubs")
      .insert(payload)
      .select("*")
      .single();
    if (error) return { error: error.message };
    savedHub = data as SmartHub;
  }

  let destinationUrl = product.destination_url ?? undefined;
  if (input.activateOnCard && savedHub) {
    const hubPublicUrl = buildHubPublicUrl(savedHub.slug, baseUrl);
    await supabase
      .from("products")
      .update({ destination_url: hubPublicUrl, use_separate_urls: false })
      .eq("id", product.id);
    invalidateRedirectCache(product.qr_short_code);
    invalidateRedirectCache(product.nfc_short_code);
    destinationUrl = hubPublicUrl;
  }

  revalidatePath("/portal");
  revalidatePath("/hubs");
  revalidatePath(`/h/${savedHub.slug}`);
  revalidatePath("/products");
  return { hub: savedHub, destinationUrl };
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
    website_url?: string;
    about_business?: string;
    gemini_api_key?: string;
    clear_gemini_key?: boolean;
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

  const websiteRaw = (input.website_url || "").trim();
  let safeWebsiteUrl: string | null = null;
  if (websiteRaw) {
    const normalized = /^https?:\/\//i.test(websiteRaw) ? websiteRaw : `https://${websiteRaw}`;
    safeWebsiteUrl = sanitizeRedirectUrl(normalized);
    if (!safeWebsiteUrl) return { error: "Enter a valid Website URL." };
  }

  const upsertPayload: Record<string, unknown> = {
    product_id: productId,
    enabled: Boolean(input.enabled),
    business_name: businessName,
    category: input.category || "general",
    highlights: (input.highlights || []).map((h) => h.trim()).filter(Boolean).slice(0, 8),
    language: input.language,
    google_review_url: safeGoogleUrl,
    website_url: safeWebsiteUrl,
    about_business: (input.about_business || "").trim().slice(0, 500) || null,
  };
  if (input.clear_gemini_key) {
    upsertPayload.gemini_api_key = null;
  } else if (input.gemini_api_key?.trim()) {
    upsertPayload.gemini_api_key = input.gemini_api_key.trim();
  }

  const { data, error } = await supabase
    .from("review_profiles")
    .upsert(upsertPayload, { onConflict: "product_id" })
    .select(
      "product_id, enabled, business_name, category, highlights, language, google_review_url, website_url, about_business, gemini_api_key"
    )
    .single();

  if (error) {
    if (error.message.includes("website_url") || error.message.includes("about_business")) {
      return { error: "Database update needed: run supabase/migrations/0008_review_website_about.sql in Supabase SQL Editor." };
    }
    return { error: error.message };
  }
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  const rawKey = typeof data?.gemini_api_key === "string" ? data.gemini_api_key : "";
  return {
    profile: {
      product_id: data.product_id as string,
      enabled: Boolean(data.enabled),
      business_name: data.business_name as string,
      category: data.category as string,
      highlights: (data.highlights ?? []) as string[],
      language: data.language as ReviewLanguage,
      google_review_url: (data.google_review_url ?? null) as string | null,
      website_url: (data.website_url ?? null) as string | null,
      about_business: (data.about_business ?? null) as string | null,
      has_gemini_key: Boolean(rawKey),
      gemini_key_hint: rawKey ? `••••${rawKey.slice(-4)}` : null,
    },
  };
}

/**
 * Auth-gated server action to inspect a client's normal website URL (SSRF-safe)
 * and auto-fill business name, category, highlights & short description.
 */
export async function analyzeWebsiteForReviewAction(input: {
  url: string;
  productId: string;
  draftGeminiKey?: string;
  asAdmin?: boolean;
}) {
  const supabase = createSupabaseAdminClient();
  if (input.asAdmin) {
    await requireAdmin();
  } else {
    const check = await assertPortalOwnsProduct(input.productId);
    if ("error" in check) return { error: check.error };
  }

  let apiKey = (input.draftGeminiKey || "").trim();
  if (!apiKey) {
    const { data: existing } = await supabase
      .from("review_profiles")
      .select("gemini_api_key")
      .eq("product_id", input.productId)
      .maybeSingle();
    if (typeof existing?.gemini_api_key === "string" && existing.gemini_api_key.trim()) {
      apiKey = existing.gemini_api_key.trim();
    } else if (process.env.GEMINI_API_KEY?.trim()) {
      apiKey = process.env.GEMINI_API_KEY.trim();
    }
  }

  return analyzeBusinessWebsite(input.url, apiKey || undefined);
}

/**
 * Generates a truly unique, natural Google review server-side using the business's own
 * Gemini API key (BYOK), with zero key leakage to browsers and instant fallback to
 * the built-in smart generator if no key is set or quota/network fails.
 */
export async function generateBusinessAiReviewAction(input: {
  productId: string;
  rating: number;
  selectedTags: string[];
  language: ReviewLanguage;
  nonce?: number;
}): Promise<{ review: string; source: "gemini" | "smart" }> {
  const supabase = createSupabaseAdminClient();
  const { data: profile } = await supabase
    .from("review_profiles")
    .select("business_name, category, highlights, about_business, gemini_api_key")
    .eq("product_id", input.productId)
    .maybeSingle();

  const businessName = profile?.business_name || "this business";
  const category = profile?.category || "general";
  const aboutBusiness =
    typeof profile?.about_business === "string" ? profile.about_business.trim() : "";
  // Only include specific tags if the customer explicitly selected them (otherwise keep review universal)
  const chosenTags = input.selectedTags.filter(Boolean).slice(0, 4);

  const apiKey = (
    (typeof profile?.gemini_api_key === "string" && profile.gemini_api_key.trim()) ||
    process.env.GEMINI_API_KEY?.trim() ||
    ""
  );

  if (!apiKey) {
    return {
      review: generateSmartReview({
        businessName,
        category,
        highlights: chosenTags,
        language: input.language,
        rating: input.rating,
        nonce: input.nonce,
      }),
      source: "smart",
    };
  }

  const langRule =
    input.language === "hindi"
      ? "Write strictly in natural everyday Hindi (Devanagari script)."
      : input.language === "hinglish"
        ? "Write in natural Indian Hinglish (Hindi words in English letters, casual real-customer tone)."
        : "Write in natural everyday English (casual real-customer tone, not robotic or overly formal).";

  const categoryLabel = getCategoryMeta(category).label;

  const prompt = [
    `Write ONE short, simple, realistic Google Review (1 to 2 sentences, max 30 words) for "${businessName}" (business type: ${categoryLabel}).`,
    aboutBusiness ? `Context (do NOT assume the customer used every service listed): ${aboutBusiness}` : "",
    `Rating: ${input.rating} out of 5 stars.`,
    chosenTags.length > 0
      ? `Mention naturally and simply: ${chosenTags.join(", ")}.`
      : `Keep it general and universally applicable to ANY visitor (good experience, polite/helpful staff, smooth service). Do NOT mention specific products, repairs, items, or services the customer might not have used.`,
    `Tone rule: Sound calm, genuine, and understated like a real everyday customer. STRICTLY avoid exaggeration, hype, or fake-sounding phrases like "best in town", "top-notch", "exceeded expectations", "amazing", "wonderful", "100% recommend", "easily 5 stars", "kamaal", "lajawab", or "shandar". No exclamation spam.`,
    langRule,
    `Variation seed: ${input.nonce ?? Date.now()}. Do not use quotation marks, hashtags, emojis, or markdown. Return ONLY the review text.`,
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 120,
          },
        }),
        signal: AbortSignal.timeout(6500),
      }
    );

    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    const cleaned = rawText.replace(/^["']|["']$/g, "").trim();
    if (cleaned.length >= 18) {
      return { review: cleaned, source: "gemini" };
    }
    throw new Error("Empty AI output");
  } catch {
    return {
      review: generateSmartReview({
        businessName,
        category,
        highlights: chosenTags,
        language: input.language,
        rating: input.rating,
        nonce: input.nonce,
      }),
      source: "smart",
    };
  }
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

export async function adminSaveProductGoogleReviewUrlAction(
  productId: string,
  rawGoogleUrl: string,
  fallbackBusinessName?: string
) {
  await requireAdmin();
  const trimmed = (rawGoogleUrl || "").trim();
  let safeGoogleUrl: string | null = null;
  if (trimmed) {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    safeGoogleUrl = sanitizeRedirectUrl(normalized);
    if (!safeGoogleUrl) {
      return { error: "Enter a valid Google Review URL (https://g.page/r/... or writereview?placeid=...)." };
    }
  }

  const supabase = createSupabaseAdminClient();
  const [{ data: existing }, { data: prod }] = await Promise.all([
    supabase
      .from("review_profiles")
      .select("product_id")
      .eq("product_id", productId)
      .maybeSingle(),
    supabase
      .from("products")
      .select("qr_short_code, name")
      .eq("id", productId)
      .maybeSingle(),
  ]);

  if (existing) {
    const { error } = await supabase
      .from("review_profiles")
      .update({ google_review_url: safeGoogleUrl, enabled: true })
      .eq("product_id", productId);
    if (error) return { error: error.message };
  } else {
    const { error } = await supabase.from("review_profiles").insert({
      product_id: productId,
      enabled: true,
      business_name: (fallbackBusinessName || prod?.name || "Business").trim(),
      category: "general",
      highlights: [],
      language: "english",
      google_review_url: safeGoogleUrl,
    });
    if (error) return { error: error.message };
  }

  revalidatePath(`/products/${productId}`);
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  revalidatePath("/hubs");
  if (prod?.qr_short_code) {
    revalidatePath(`/r/${prod.qr_short_code}`);
  }
  return { ok: true, google_review_url: safeGoogleUrl };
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
