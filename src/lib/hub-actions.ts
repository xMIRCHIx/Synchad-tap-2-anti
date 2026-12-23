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

  const cleanedLinks: HubLinkItem[] = (input.links || [])
    .map((l, idx) => ({
      id: String(l.id || `lnk-${idx}-${Date.now()}`),
      type: l.type,
      label: String(l.label || "").trim(),
      subtitle: String(l.subtitle || "").trim() || undefined,
      url: String(l.url || "").trim(),
      highlight: Boolean(l.highlight),
      qr_image_url:
        l.type === "upi" && l.qr_image_url?.trim()
          ? l.qr_image_url.trim()
          : undefined,
    }))
    .filter(
      (l) =>
        l.label.length > 0 &&
        (l.url.length > 0 || (l.type === "upi" && Boolean(l.qr_image_url)))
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
    revalidatePath("/hubs");
    revalidatePath(`/h/${slug}`);
    return { hub: data as SmartHub };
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
    revalidatePath("/hubs");
    revalidatePath(`/h/${slug}`);
    return { hub: data as SmartHub };
  }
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
 * while keeping full scan/tap analytics!
 */
export async function attachHubToProductAction(productId: string, slug: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const hubUrl = buildHubPublicUrl(slug, getPublicBaseUrl());

  const { data: prod, error: fetchErr } = await supabase
    .from("products")
    .select("id, product_code, destination_url, qr_short_code, nfc_short_code")
    .eq("id", productId)
    .maybeSingle();

  if (fetchErr || !prod) return { error: "Product not found." };

  const { error } = await supabase
    .from("products")
    .update({ destination_url: hubUrl, use_separate_urls: false })
    .eq("id", productId);

  if (error) return { error: error.message };

  invalidateRedirectCache(prod.qr_short_code);
  invalidateRedirectCache(prod.nfc_short_code);
  revalidatePath("/products");
  revalidatePath(`/products/${productId}`);
  revalidatePath("/");
  return { ok: true, productCode: prod.product_code, hubUrl };
}
