"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/supabase/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { invalidateRedirectCache } from "@/lib/redirect-handler";
import {
  buildHubPublicUrl,
  sanitizeHubSlug,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubThemeId,
  type SmartHub,
} from "@/lib/smart-hubs";
import { getPublicBaseUrl } from "@/lib/utils";
import { sanitizeRedirectUrl } from "@/lib/validators";

export interface SaveSmartHubInput {
  id?: string;
  slug: string;
  title: string;
  subtitle?: string;
  badge_text?: string;
  logo_url?: string | null;
  theme: HubThemeId;
  layout_style: HubLayoutStyle;
  links: HubLinkItem[];
  footer_text?: string;
  is_active: boolean;
}

export async function saveSmartHubAction(input: SaveSmartHubInput): Promise<{
  hub?: SmartHub;
  error?: string;
}> {
  await requireAdmin();
  const title = input.title.trim();
  if (!title) return { error: "Business / Hub title is required." };

  const slug = sanitizeHubSlug(input.slug || title);
  if (!slug || slug.length < 2) {
    return { error: "Please enter a valid short slug (letters, numbers, dashes)." };
  }

  let inlineGoogleReviewUrl: string | null = null;
  let helperShortCodeInLinks: string | null = null;

  const cleanedLinks: HubLinkItem[] = (input.links || [])
    .map((l, idx) => {
      const cleanUrl = String(l.url || "").trim();
      const rawGoogleDest =
        l.type === "google_review" && l.google_review_url?.trim()
          ? l.google_review_url.trim()
          : undefined;
      if (l.type === "google_review") {
        if (rawGoogleDest) inlineGoogleReviewUrl = rawGoogleDest;
        const m = cleanUrl.match(/\/r\/([a-z0-9_-]+)/i);
        if (m?.[1]) helperShortCodeInLinks = m[1].toLowerCase();
      }
      return {
        id: String(l.id || `lnk-${idx}-${Date.now()}`),
        type: l.type,
        label: String(l.label || "").trim(),
        subtitle: String(l.subtitle || "").trim() || undefined,
        url: cleanUrl,
        highlight: Boolean(l.highlight),
        qr_image_url:
          l.type === "upi" && l.qr_image_url?.trim()
            ? l.qr_image_url.trim()
            : undefined,
        google_review_url: rawGoogleDest,
      };
    })
    .filter(
      (l) =>
        l.label.length > 0 &&
        (l.url.length > 0 ||
          l.type === "google_review" ||
          (l.type === "upi" && Boolean(l.qr_image_url)))
    );

  const payload = {
    slug,
    title,
    subtitle: input.subtitle?.trim() || null,
    badge_text: input.badge_text?.trim() || null,
    logo_url: input.logo_url?.trim() || null,
    theme: input.theme,
    layout_style: input.layout_style,
    links: cleanedLinks,
    footer_text: input.footer_text?.trim() ?? null,
    is_active: input.is_active,
  };

  const supabase = createSupabaseAdminClient();

  let savedHub: SmartHub;
  if (input.id) {
    const { data, error } = await supabase
      .from("smart_hubs")
      .update(payload)
      .eq("id", input.id)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") return { error: `Slug "${slug}" is already used by another hub.` };
      return { error: error.message };
    }
    savedHub = data as SmartHub;
  } else {
    const { data, error } = await supabase
      .from("smart_hubs")
      .insert(payload)
      .select("*")
      .single();
    if (error) {
      if (error.code === "23505") return { error: `Slug "${slug}" is already used. Pick a different slug.` };
      return { error: error.message };
    }
    savedHub = data as SmartHub;
  }

  // Auto-sync inline Google Review Destination URL directly to the linked card's review_profiles!
  if (inlineGoogleReviewUrl) {
    const normalized = /^https?:\/\//i.test(inlineGoogleReviewUrl)
      ? inlineGoogleReviewUrl
      : `https://${inlineGoogleReviewUrl}`;
    const safeG = sanitizeRedirectUrl(normalized);
    if (safeG) {
      let targetProdId: string | null = null;
      if (helperShortCodeInLinks) {
        const { data: byCode } = await supabase
          .from("products")
          .select("id")
          .or(`qr_short_code.eq.${helperShortCodeInLinks},nfc_short_code.eq.${helperShortCodeInLinks}`)
          .limit(1)
          .maybeSingle();
        targetProdId = byCode?.id ?? null;
      }
      if (!targetProdId) {
        const { data: byDest } = await supabase
          .from("products")
          .select("id")
          .ilike("destination_url", `%/h/${slug}%`)
          .limit(1)
          .maybeSingle();
        targetProdId = byDest?.id ?? null;
      }
      if (targetProdId) {
        const { data: prof } = await supabase
          .from("review_profiles")
          .select("product_id")
          .eq("product_id", targetProdId)
          .maybeSingle();
        if (prof) {
          await supabase
            .from("review_profiles")
            .update({ google_review_url: safeG })
            .eq("product_id", targetProdId);
        } else {
          await supabase.from("review_profiles").insert({
            product_id: targetProdId,
            enabled: true,
            business_name: title,
            category: "general",
            google_review_url: safeG,
          });
        }
      }
    }
  }

  revalidatePath("/hubs");
  revalidatePath(`/h/${slug}`);
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  return { hub: savedHub };
}

export async function toggleSmartHubActiveAction(id: string, slug: string, isActive: boolean) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("smart_hubs")
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/hubs");
  revalidatePath(`/h/${slug}`);
  return { ok: true };
}

export async function deleteSmartHubAction(id: string, slug: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("smart_hubs").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/hubs");
  revalidatePath(`/h/${slug}`);
  return { ok: true };
}

/**
 * Points an existing TapSync product's destination URL directly at a Smart Hub
 * so BOTH its printed QR (/q/[code]) and NFC chip (/n/[code]) open the hub
 * while keeping full scan/tap analytics — AND automatically links any Google Review
 * button inside the hub to that card's Smart Review Helper (/r/[code]), migrating
 * any raw Google Review URL into review_profiles.google_review_url so 1-3★ stays
 * private and 4-5★ opens Google!
 */
export async function attachHubToProductAction(productId: string, slug: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const baseUrl = getPublicBaseUrl().replace(/\/+$/, "");
  const hubUrl = buildHubPublicUrl(slug, baseUrl);

  const [{ data: prod, error: fetchErr }, { data: hubRow }] = await Promise.all([
    supabase
      .from("products")
      .select("id, product_code, name, destination_url, qr_short_code, nfc_short_code")
      .eq("id", productId)
      .maybeSingle(),
    supabase
      .from("smart_hubs")
      .select("id, slug, title, links")
      .eq("slug", slug)
      .maybeSingle(),
  ]);

  if (fetchErr || !prod) return { error: "Product not found." };

  const helperUrl = `${baseUrl}/r/${prod.qr_short_code}`;

  // Auto-wire Google Review link inside the hub -> /r/[qr_short_code]
  if (hubRow && Array.isArray(hubRow.links)) {
    const rawLinks = hubRow.links as HubLinkItem[];
    let rawGoogleUrlToSave: string | null = null;
    let hubLinksChanged = false;

    const updatedLinks = rawLinks.map((lnk) => {
      if (lnk.type !== "google_review") return lnk;
      const current = (lnk.url || "").trim();
      const explicitDest = (lnk.google_review_url || "").trim();
      if (explicitDest) {
        rawGoogleUrlToSave = explicitDest;
      } else if (current && !current.includes("/r/")) {
        rawGoogleUrlToSave = current;
      }
      if (current !== helperUrl || (rawGoogleUrlToSave && lnk.google_review_url !== rawGoogleUrlToSave)) {
        hubLinksChanged = true;
        return {
          ...lnk,
          url: helperUrl,
          google_review_url: rawGoogleUrlToSave || lnk.google_review_url,
        };
      }
      return lnk;
    });

    if (hubLinksChanged) {
      await supabase
        .from("smart_hubs")
        .update({ links: updatedLinks })
        .eq("id", hubRow.id);
    }

    // Ensure review_profiles exists for this product and store raw Google Review link if captured
    const { data: existingProf } = await supabase
      .from("review_profiles")
      .select("product_id, google_review_url")
      .eq("product_id", prod.id)
      .maybeSingle();

    if (!existingProf) {
      await supabase.from("review_profiles").insert({
        product_id: prod.id,
        enabled: true,
        business_name: hubRow.title || prod.name,
        category: "general",
        google_review_url: rawGoogleUrlToSave,
      });
    } else if (rawGoogleUrlToSave) {
      await supabase
        .from("review_profiles")
        .update({ google_review_url: rawGoogleUrlToSave })
        .eq("product_id", prod.id);
    }
  }

  const { error } = await supabase
    .from("products")
    .update({ destination_url: hubUrl, use_separate_urls: false })
    .eq("id", productId);

  if (error) return { error: error.message };

  invalidateRedirectCache(prod.qr_short_code);
  invalidateRedirectCache(prod.nfc_short_code);
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/hubs");
  revalidatePath(`/h/${slug}`);
  revalidatePath("/portal-admin");
  revalidatePath("/portal");
  revalidatePath("/");
  return { ok: true, productCode: prod.product_code, hubUrl, helperUrl };
}
