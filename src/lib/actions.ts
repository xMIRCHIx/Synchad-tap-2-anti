"use server";

import { revalidatePath } from "next/cache";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { invalidateWorkspaceSettingsCache, requireAdmin } from "@/lib/supabase/auth";
import { invalidateRedirectCache } from "@/lib/redirect-handler";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  createBatchSchema,
  createProductSchema,
  customerSchema,
  optionalUrlSchema,
} from "@/lib/validators";
import type {
  PaymentStatus,
  PrintLabelConfig,
  PrintQrBox,
  ProductStatus,
  ProductType,
  QrConfig,
} from "@/types/database";

const SHORT_CODE_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";

function generateShortCode(length = 7) {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += SHORT_CODE_ALPHABET[bytes[i] % SHORT_CODE_ALPHABET.length];
  }
  return out;
}

async function generateUniqueShortCode(adminClient: ReturnType<typeof createSupabaseAdminClient>) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateShortCode(7);
    const { data } = await adminClient
      .from("products")
      .select("id")
      .or(`qr_short_code.eq.${candidate},nfc_short_code.eq.${candidate}`)
      .limit(1);
    if (!data || data.length === 0) return candidate;
  }
  return generateShortCode(9);
}

async function getNextProductCode(adminClient: ReturnType<typeof createSupabaseAdminClient>) {
  const { data: rpcCode } = await adminClient.rpc("next_product_code");
  if (typeof rpcCode === "string" && rpcCode.length > 0) return rpcCode;
  const fallback = `TS-${String(Date.now()).slice(-6)}`;
  return fallback;
}

function revalidateProductViews(productId?: string) {
  invalidateRedirectCache();
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/batches");
  revalidatePath("/customers");
  if (productId) revalidatePath(`/products/${productId}`);
}

function revalidateAll() {
  invalidateRedirectCache();
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/batches");
  revalidatePath("/designs");
  revalidatePath("/sheet-print");
  revalidatePath("/hubs");
  revalidatePath("/portal-admin");
  revalidatePath("/customers");
  revalidatePath("/analytics");
  revalidatePath("/print-studio");
}

export async function createProductAction(input: unknown) {
  const admin = await requireAdmin();
  const parsed = createProductSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid product details." };
  }

  const supabase = createSupabaseAdminClient();
  const { data: settings } = await supabase
    .from("workspace_settings")
    .select("default_qr_config")
    .eq("id", 1)
    .maybeSingle();

  const product_code = await getNextProductCode(supabase);
  const qr_short_code = await generateUniqueShortCode(supabase);
  const nfc_short_code = await generateUniqueShortCode(supabase);

  const payload = parsed.data;
  const customerId = payload.customer_id ? payload.customer_id : null;

  const insertRow = {
    product_code,
    qr_short_code,
    nfc_short_code,
    name: payload.name,
    product_type: payload.product_type,
    status: payload.status,
    use_separate_urls: payload.use_separate_urls,
    destination_url: payload.destination_url || null,
    qr_url: payload.qr_url || null,
    nfc_url: payload.nfc_url || null,
    customer_id: customerId,
    selling_price: payload.selling_price,
    cost_price: payload.cost_price,
    amount_paid:
      payload.payment_status === "paid"
        ? payload.selling_price
        : payload.payment_status === "unpaid"
          ? 0
          : payload.amount_paid,
    payment_status: payload.payment_status,
    qr_config: settings?.default_qr_config ?? null,
    notes: payload.notes || null,
  };

  let { data, error } = await supabase
    .from("products")
    .insert(insertRow)
    .select()
    .single();

  // Graceful fallback if DB still has legacy product_type CHECK constraint (before running 0002_product_types.sql)
  if (error && error.message.includes("product_type_check")) {
    const tag = `[${payload.product_type.replace(/_/g, " ")}]`;
    const mergedNotes = insertRow.notes ? `${tag} ${insertRow.notes}` : tag;
    const retry = await supabase
      .from("products")
      .insert({ ...insertRow, product_type: "custom", notes: mergedNotes })
      .select()
      .single();
    data = retry.data;
    error = retry.error;
  }

  if (error || !data) return { error: error?.message || "Failed to create product" };

  if (payload.destination_url || payload.qr_url || payload.nfc_url) {
    await supabase.from("url_change_logs").insert({
      product_id: data.id,
      field: payload.use_separate_urls ? "qr_url" : "destination_url",
      old_value: null,
      new_value: payload.use_separate_urls
        ? payload.qr_url || payload.destination_url || null
        : payload.destination_url || null,
      changed_by: admin.id,
    });
  }

  revalidateAll();
  return { data };
}

export async function updateProductDestinationAction(
  productId: string,
  values: {
    use_separate_urls: boolean;
    destination_url: string;
    qr_url: string;
    nfc_url: string;
    status?: ProductStatus;
  }
) {
  const admin = await requireAdmin();
  const destCheck = optionalUrlSchema.safeParse(values.destination_url || "");
  const qrCheck = optionalUrlSchema.safeParse(values.qr_url || "");
  const nfcCheck = optionalUrlSchema.safeParse(values.nfc_url || "");

  if (!destCheck.success) return { error: destCheck.error.issues[0]?.message || "Invalid URL" };
  if (!qrCheck.success) return { error: qrCheck.error.issues[0]?.message || "Invalid QR URL" };
  if (!nfcCheck.success) return { error: nfcCheck.error.issues[0]?.message || "Invalid NFC URL" };

  const supabase = createSupabaseAdminClient();
  const { data: existing, error: fetchError } = await supabase
    .from("products")
    .select("destination_url, qr_url, nfc_url, use_separate_urls, status")
    .eq("id", productId)
    .single();

  if (fetchError || !existing) return { error: "Product not found." };

  const nextDest = destCheck.data || null;
  const nextQr = qrCheck.data || null;
  const nextNfc = nfcCheck.data || null;
  const nextStatus = values.status ?? existing.status;

  const { error } = await supabase
    .from("products")
    .update({
      use_separate_urls: values.use_separate_urls,
      destination_url: nextDest,
      qr_url: nextQr,
      nfc_url: nextNfc,
      status: nextStatus,
    })
    .eq("id", productId);

  if (error) return { error: error.message };

  const logs: {
    product_id: string;
    field: "destination_url" | "qr_url" | "nfc_url" | "use_separate_urls" | "status";
    old_value: string | null;
    new_value: string | null;
    changed_by: string;
  }[] = [];

  if (existing.destination_url !== nextDest) {
    logs.push({
      product_id: productId,
      field: "destination_url",
      old_value: existing.destination_url,
      new_value: nextDest,
      changed_by: admin.id,
    });
  }
  if (existing.qr_url !== nextQr) {
    logs.push({
      product_id: productId,
      field: "qr_url",
      old_value: existing.qr_url,
      new_value: nextQr,
      changed_by: admin.id,
    });
  }
  if (existing.nfc_url !== nextNfc) {
    logs.push({
      product_id: productId,
      field: "nfc_url",
      old_value: existing.nfc_url,
      new_value: nextNfc,
      changed_by: admin.id,
    });
  }
  if (existing.use_separate_urls !== values.use_separate_urls) {
    logs.push({
      product_id: productId,
      field: "use_separate_urls",
      old_value: String(existing.use_separate_urls),
      new_value: String(values.use_separate_urls),
      changed_by: admin.id,
    });
  }
  if (existing.status !== nextStatus) {
    logs.push({
      product_id: productId,
      field: "status",
      old_value: existing.status,
      new_value: nextStatus,
      changed_by: admin.id,
    });
  }

  if (logs.length > 0) {
    await supabase.from("url_change_logs").insert(logs);
  }

  revalidateProductViews(productId);
  revalidatePath("/hubs");
  revalidatePath("/portal-admin");
  return { ok: true };
}

export async function toggleProductStatusAction(productId: string, status: ProductStatus) {
  const admin = await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { data: existing } = await supabase
    .from("products")
    .select("status")
    .eq("id", productId)
    .single();

  const { error } = await supabase.from("products").update({ status }).eq("id", productId);
  if (error) return { error: error.message };

  if (existing && existing.status !== status) {
    await supabase.from("url_change_logs").insert({
      product_id: productId,
      field: "status",
      old_value: existing.status,
      new_value: status,
      changed_by: admin.id,
    });
  }

  revalidateProductViews(productId);
  return { ok: true };
}

export async function updateProductDetailsAction(
  productId: string,
  values: {
    name?: string;
    product_type?: ProductType;
    customer_id?: string | null;
    selling_price?: number;
    cost_price?: number;
    amount_paid?: number;
    payment_status?: PaymentStatus;
    nfc_written?: boolean;
    qr_printed?: boolean;
    delivered?: boolean;
    notes?: string | null;
  }
) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const patch: Record<string, unknown> = { ...values };
  if (patch.customer_id === "") patch.customer_id = null;

  let { error } = await supabase.from("products").update(patch).eq("id", productId);
  if (error && error.message.includes("product_type_check") && typeof patch.product_type === "string") {
    const retry = await supabase
      .from("products")
      .update({ ...patch, product_type: "custom" })
      .eq("id", productId);
    error = retry.error;
  }
  if (error) return { error: error.message };

  revalidateProductViews(productId);
  return { ok: true };
}

export async function updateProductQrConfigAction(productId: string, config: QrConfig) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("products")
    .update({ qr_config: config })
    .eq("id", productId);
  if (error) return { error: error.message };
  revalidatePath(`/products/${productId}`);
  return { ok: true };
}

export async function deleteProductsAction(ids: string[]) {
  await requireAdmin();
  if (!ids.length) return { error: "No products selected." };
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("products").delete().in("id", ids);
  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

export async function bulkUpdateProductsAction(
  ids: string[],
  patch: {
    status?: ProductStatus;
    nfc_written?: boolean;
    qr_printed?: boolean;
    delivered?: boolean;
    payment_status?: PaymentStatus;
    customer_id?: string | null;
    selling_price?: number;
    cost_price?: number;
    amount_paid?: number;
    destination_url?: string | null;
  }
) {
  await requireAdmin();
  if (!ids.length) return { error: "No products selected." };
  const cleanPatch: Record<string, unknown> = { ...patch };
  if (typeof patch.destination_url === "string") {
    const check = optionalUrlSchema.safeParse(patch.destination_url);
    if (!check.success) return { error: check.error.issues[0]?.message || "Invalid URL" };
    cleanPatch.destination_url = check.data || null;
  }
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("products").update(cleanPatch).in("id", ids);
  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

export async function updateBatchAction(
  batchId: string,
  values: {
    name: string;
    product_type?: ProductType;
    unit_cost?: number;
    default_selling_price?: number;
    notes?: string | null;
    apply_prices_to_units?: boolean;
    apply_destination_url?: string;
    apply_customer_id?: string | null;
  }
) {
  await requireAdmin();
  const cleanName = values.name.trim();
  if (!cleanName) return { error: "Batch name is required." };

  const supabase = createSupabaseAdminClient();
  const batchPatch: Record<string, unknown> = {
    name: cleanName,
    notes: values.notes ? values.notes.trim() : null,
  };
  if (values.product_type) batchPatch.product_type = values.product_type;
  if (typeof values.unit_cost === "number") batchPatch.unit_cost = Math.max(0, values.unit_cost);
  if (typeof values.default_selling_price === "number") {
    batchPatch.default_selling_price = Math.max(0, values.default_selling_price);
  }

  const { error } = await supabase.from("batches").update(batchPatch).eq("id", batchId);
  if (error) return { error: error.message };

  const unitPatch: Record<string, unknown> = {};
  if (values.apply_prices_to_units) {
    if (typeof values.unit_cost === "number") unitPatch.cost_price = Math.max(0, values.unit_cost);
    if (typeof values.default_selling_price === "number") {
      unitPatch.selling_price = Math.max(0, values.default_selling_price);
    }
  }
  if (values.apply_destination_url !== undefined && values.apply_destination_url.trim() !== "") {
    const check = optionalUrlSchema.safeParse(values.apply_destination_url);
    if (!check.success) return { error: check.error.issues[0]?.message || "Invalid URL" };
    unitPatch.destination_url = check.data || null;
  }
  if (values.apply_customer_id !== undefined && values.apply_customer_id !== "__skip__") {
    unitPatch.customer_id = values.apply_customer_id || null;
  }

  if (Object.keys(unitPatch).length > 0) {
    const { error: uErr } = await supabase
      .from("products")
      .update(unitPatch)
      .eq("batch_id", batchId);
    if (uErr) return { error: uErr.message };
  }

  revalidateAll();
  return { ok: true };
}

export async function applyQrConfigToBatchAction(batchId: string, config: QrConfig) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error, count } = await supabase
    .from("products")
    .update({ qr_config: config }, { count: "exact" })
    .eq("batch_id", batchId);
  if (error) return { error: error.message };
  revalidateAll();
  return { ok: true, count: count ?? 0 };
}

async function createBatchFallbackInNode(
  supabase: ReturnType<typeof createSupabaseAdminClient>,
  adminId: string,
  payload: {
    batch_name: string;
    product_type: ProductType;
    quantity: number;
    name_prefix: string;
    unit_cost: number;
    selling_price: number;
    destination_url: string;
    notes: string;
  }
) {
  const [settingsRes, existingRes] = await Promise.all([
    supabase
      .from("workspace_settings")
      .select("product_prefix, default_qr_config")
      .eq("id", 1)
      .maybeSingle(),
    supabase.from("products").select("product_code, qr_short_code, nfc_short_code"),
  ]);

  const prefix = (settingsRes.data?.product_prefix?.trim() || "TS").toUpperCase();
  const defaultQrConfig = settingsRes.data?.default_qr_config ?? null;
  const usedShortCodes = new Set<string>();
  const usedProductCodes = new Set<string>();
  let maxSeq = 0;
  const prefixRe = new RegExp(`^${prefix}-(\\d+)$`, "i");

  for (const row of existingRes.data ?? []) {
    if (row.qr_short_code) usedShortCodes.add(row.qr_short_code);
    if (row.nfc_short_code) usedShortCodes.add(row.nfc_short_code);
    if (row.product_code) {
      usedProductCodes.add(row.product_code);
      const m = prefixRe.exec(row.product_code);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
      }
    }
  }

  const pickShortCode = () => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = generateShortCode(7);
      if (!usedShortCodes.has(candidate)) {
        usedShortCodes.add(candidate);
        return candidate;
      }
    }
    const longer = generateShortCode(9);
    usedShortCodes.add(longer);
    return longer;
  };

  const pickProductCode = () => {
    let candidate = "";
    do {
      maxSeq += 1;
      candidate = `${prefix}-${String(maxSeq).padStart(4, "0")}`;
    } while (usedProductCodes.has(candidate));
    usedProductCodes.add(candidate);
    return candidate;
  };

  const batchInsert = {
    name: payload.batch_name.trim(),
    product_type: payload.product_type,
    quantity: payload.quantity,
    unit_cost: Math.max(0, payload.unit_cost || 0),
    default_selling_price: Math.max(0, payload.selling_price || 0),
    notes: payload.notes.trim() || null,
    created_by: adminId,
  };

  let { data: batchRow, error: batchErr } = await supabase
    .from("batches")
    .insert(batchInsert)
    .select("id")
    .single();

  let effectiveType: ProductType = payload.product_type;
  let effectiveNotes = payload.notes.trim() || null;

  if (batchErr && batchErr.message.includes("product_type_check")) {
    const tag = `[${payload.product_type.replace(/_/g, " ")}]`;
    effectiveType = "custom";
    effectiveNotes = effectiveNotes ? `${tag} ${effectiveNotes}` : tag;
    const retry = await supabase
      .from("batches")
      .insert({ ...batchInsert, product_type: "custom", notes: effectiveNotes })
      .select("id")
      .single();
    batchRow = retry.data;
    batchErr = retry.error;
  }

  if (batchErr || !batchRow) {
    return { error: batchErr?.message || "Failed to create batch." };
  }

  const label =
    payload.name_prefix.trim() ||
    payload.product_type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  const destUrl = payload.destination_url.trim() || null;
  const rows = Array.from({ length: payload.quantity }, (_, i) => ({
    product_code: pickProductCode(),
    qr_short_code: pickShortCode(),
    nfc_short_code: pickShortCode(),
    name: `${label} #${i + 1}`,
    product_type: effectiveType,
    status: "active" as const,
    use_separate_urls: false,
    destination_url: destUrl,
    batch_id: batchRow.id,
    cost_price: Math.max(0, payload.unit_cost || 0),
    selling_price: Math.max(0, payload.selling_price || 0),
    amount_paid: 0,
    payment_status: "unpaid" as const,
    qr_config: defaultQrConfig,
    notes: effectiveNotes,
  }));

  // Bulk insert in chunks of 100 for reliability up to 500 units
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const { error: insertErr } = await supabase.from("products").insert(chunk);
    if (insertErr) {
      // Roll back partial rows + batch row cleanly
      await supabase.from("products").delete().eq("batch_id", batchRow.id);
      await supabase.from("batches").delete().eq("id", batchRow.id);
      return { error: insertErr.message };
    }
  }

  return { data: { batch_id: batchRow.id as string, created_count: payload.quantity } };
}

export async function createBatchAction(input: unknown) {
  const admin = await requireAdmin();
  const parsed = createBatchSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid batch details." };
  }

  const supabase = createSupabaseAdminClient();
  const payload = parsed.data;

  let { data, error } = await supabase.rpc("generate_product_batch", {
    p_batch_name: payload.batch_name,
    p_product_type: payload.product_type,
    p_quantity: payload.quantity,
    p_name_prefix: payload.name_prefix || null,
    p_unit_cost: payload.unit_cost,
    p_selling_price: payload.selling_price,
    p_notes: payload.notes || null,
    p_destination_url: payload.destination_url || null,
  });

  if (error && error.message.includes("product_type_check")) {
    const tag = `[${payload.product_type.replace(/_/g, " ")}]`;
    const mergedNotes = payload.notes ? `${tag} ${payload.notes}` : tag;
    const retry = await supabase.rpc("generate_product_batch", {
      p_batch_name: payload.batch_name,
      p_product_type: "custom",
      p_quantity: payload.quantity,
      p_name_prefix: payload.name_prefix || null,
      p_unit_cost: payload.unit_cost,
      p_selling_price: payload.selling_price,
      p_notes: mergedNotes,
      p_destination_url: payload.destination_url || null,
    });
    data = retry.data;
    error = retry.error;
  }

  // Automatic fallback when Supabase pgcrypto lives in `extensions` schema and RPC lacks it in search_path
  if (error && error.message.includes("gen_random_bytes")) {
    const fallback = await createBatchFallbackInNode(supabase, admin.id, {
      batch_name: payload.batch_name,
      product_type: payload.product_type,
      quantity: payload.quantity,
      name_prefix: payload.name_prefix || "",
      unit_cost: payload.unit_cost,
      selling_price: payload.selling_price,
      destination_url: payload.destination_url || "",
      notes: payload.notes || "",
    });
    if (fallback.error || !fallback.data) return { error: fallback.error || "Batch generation failed." };
    revalidateAll();
    return { data: fallback.data };
  }

  if (error) return { error: error.message };

  const result = Array.isArray(data) ? data[0] : data;
  revalidateAll();
  return { data: result as { batch_id: string; created_count: number } };
}

export async function deleteBatchAction(batchId: string, deleteProducts = false) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  if (deleteProducts) {
    await supabase.from("products").delete().eq("batch_id", batchId);
  }
  const { error } = await supabase.from("batches").delete().eq("id", batchId);
  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

export async function upsertCustomerAction(input: unknown, customerId?: string) {
  await requireAdmin();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid customer details." };
  }
  const supabase = createSupabaseAdminClient();
  const payload = {
    name: parsed.data.name,
    business_name: parsed.data.business_name || null,
    phone: parsed.data.phone || null,
    email: parsed.data.email || null,
    city: parsed.data.city || null,
    notes: parsed.data.notes || null,
  };

  if (customerId) {
    const { data, error } = await supabase
      .from("customers")
      .update(payload)
      .eq("id", customerId)
      .select()
      .single();
    if (error) return { error: error.message };
    revalidateAll();
    return { data };
  } else {
    const { data, error } = await supabase
      .from("customers")
      .insert(payload)
      .select()
      .single();
    if (error) return { error: error.message };
    revalidateAll();
    return { data };
  }
}

export async function deleteCustomerAction(customerId: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("customers").delete().eq("id", customerId);
  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

export async function saveQrPresetAction(name: string, config: QrConfig) {
  await requireAdmin();
  const cleanName = name.trim();
  if (!cleanName) return { error: "Preset name is required." };
  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("qr_presets")
    .insert({ name: cleanName, config })
    .select()
    .single();
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { data };
}

export async function deleteQrPresetAction(presetId: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("qr_presets").delete().eq("id", presetId);
  if (error) return { error: error.message };
  revalidatePath("/settings");
  return { ok: true };
}

export async function savePrintTemplateAction(values: {
  id?: string;
  name: string;
  image_path: string;
  width_value: number;
  height_value: number;
  unit: "in" | "mm" | "cm";
  dpi: number;
  qr_box: PrintQrBox;
  label_config: PrintLabelConfig;
}) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const payload = {
    name: values.name.trim(),
    image_path: values.image_path,
    width_value: values.width_value,
    height_value: values.height_value,
    unit: values.unit,
    dpi: values.dpi,
    qr_box: values.qr_box,
    label_config: values.label_config,
  };

  if (values.id) {
    const { data, error } = await supabase
      .from("print_templates")
      .update(payload)
      .eq("id", values.id)
      .select()
      .single();
    if (error) return { error: error.message };
    revalidatePath("/print-studio");
    return { data };
  }

  const { data, error } = await supabase
    .from("print_templates")
    .insert(payload)
    .select()
    .single();
  if (error) return { error: error.message };
  revalidatePath("/print-studio");
  return { data };
}

export async function deletePrintTemplateAction(id: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase.from("print_templates").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/print-studio");
  return { ok: true };
}

export async function updateWorkspaceSettingsAction(values: {
  brand_name: string;
  product_prefix: string;
  currency_code: string;
  currency_symbol: string;
  default_qr_config?: QrConfig;
  default_prices?: Record<ProductType, { selling: number; cost: number }>;
}) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const { error } = await supabase
    .from("workspace_settings")
    .upsert({
      id: 1,
      brand_name: values.brand_name.trim() || "TapSync",
      product_prefix: (values.product_prefix.trim() || "TS").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6),
      currency_code: values.currency_code.trim().toUpperCase() || "INR",
      currency_symbol: values.currency_symbol.trim() || "₹",
      ...(values.default_qr_config ? { default_qr_config: values.default_qr_config } : {}),
      ...(values.default_prices ? { default_prices: values.default_prices } : {}),
    });

  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

function maskSecret(value: string | undefined): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}

export async function getEnvConfigStatusAction() {
  await requireAdmin();
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  const envPath = path.resolve(process.cwd(), ".env.local");
  const canEditLocalFile = !isServerless;

  return {
    canEditLocalFile,
    isVercel: Boolean(process.env.VERCEL),
    hasLocalEnvFile: canEditLocalFile && fs.existsSync(envPath),
    values: {
      NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL || "",
      REDIRECT_BASE_URL: process.env.REDIRECT_BASE_URL || "",
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL || "",
      NEXT_PUBLIC_SUPABASE_ANON_KEY_MASKED: maskSecret(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      SUPABASE_SERVICE_ROLE_KEY_MASKED: maskSecret(process.env.SUPABASE_SERVICE_ROLE_KEY),
      ANALYTICS_HASH_SALT_MASKED: maskSecret(process.env.ANALYTICS_HASH_SALT),
      hasAnonKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
      hasServiceKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      hasAnalyticsSalt: Boolean(process.env.ANALYTICS_HASH_SALT),
    },
  };
}

export async function updateLocalEnvConfigAction(patch: {
  NEXT_PUBLIC_APP_URL?: string;
  REDIRECT_BASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_URL?: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY?: string;
  SUPABASE_SERVICE_ROLE_KEY?: string;
  ANALYTICS_HASH_SALT?: string;
}) {
  await requireAdmin();
  const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
  if (isServerless) {
    return {
      error:
        "Vercel uses read-only encrypted environment variables. Copy the updated .env block and paste it into Vercel → Project → Settings → Environment Variables, then redeploy.",
    };
  }

  const ALLOWED_KEYS = new Set([
    "NEXT_PUBLIC_APP_URL",
    "REDIRECT_BASE_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_SERVICE_ROLE_KEY",
    "ANALYTICS_HASH_SALT",
  ]);

  const urlKeys = new Set([
    "NEXT_PUBLIC_APP_URL",
    "REDIRECT_BASE_URL",
    "NEXT_PUBLIC_SUPABASE_URL",
  ]);

  const sanitized: Record<string, string> = {};
  for (const [k, raw] of Object.entries(patch)) {
    if (!ALLOWED_KEYS.has(k) || typeof raw !== "string") continue;
    const val = raw.trim().replace(/[\r\n]/g, "");
    if (!val) continue;
    if (urlKeys.has(k)) {
      try {
        const parsed = new URL(val);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return { error: `${k} must start with http:// or https://` };
        }
        sanitized[k] = val.replace(/\/+$/, "");
      } catch {
        return { error: `${k} is not a valid URL.` };
      }
    } else {
      sanitized[k] = val;
    }
  }

  if (Object.keys(sanitized).length === 0) {
    return { error: "Enter at least one value to update." };
  }

  const envPath = path.resolve(process.cwd(), ".env.local");
  const existingLines = fs.existsSync(envPath)
    ? fs.readFileSync(envPath, "utf8").split(/\r?\n/)
    : [];

  const updatedKeys = new Set<string>();
  const nextLines = existingLines.map((line) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return line;
    const eq = trimmed.indexOf("=");
    if (eq === -1) return line;
    const key = trimmed.slice(0, eq).trim();
    if (key in sanitized) {
      updatedKeys.add(key);
      return `${key}=${sanitized[key]}`;
    }
    return line;
  });

  for (const [key, val] of Object.entries(sanitized)) {
    if (!updatedKeys.has(key)) {
      nextLines.push(`${key}=${val}`);
    }
  }

  fs.writeFileSync(envPath, `${nextLines.join("\n").replace(/\n+$/, "")}\n`, "utf8");
  return {
    ok: true,
    updatedKeys: Object.keys(sanitized),
  };
}

export async function runHealthDiagnosticsAction() {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  const start = Date.now();

  const [
    productsRes,
    customersRes,
    batchesRes,
    scansRes,
    templatesRes,
    presetsRes,
    bucketsRes,
    rpcRes,
  ] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("customers").select("id", { count: "exact", head: true }),
    supabase.from("batches").select("id", { count: "exact", head: true }),
    supabase.from("scan_events").select("id", { count: "exact", head: true }),
    supabase.from("print_templates").select("id", { count: "exact", head: true }),
    supabase.from("qr_presets").select("id", { count: "exact", head: true }),
    supabase.storage.listBuckets(),
    supabase.rpc("resolve_and_log_scan", {
      p_code: "__health_probe__",
      p_channel: "qr",
    }),
  ]);

  const latencyMs = Date.now() - start;
  const buckets = (bucketsRes.data ?? []).map((b) => b.id);

  return {
    ok: !productsRes.error && !rpcRes.error && !bucketsRes.error,
    latencyMs,
    checks: {
      database: !productsRes.error,
      redirectRpc: !rpcRes.error,
      qrLogosBucket: buckets.includes("qr-logos"),
      printTemplatesBucket: buckets.includes("print-templates"),
    },
    counts: {
      products: productsRes.count ?? 0,
      customers: customersRes.count ?? 0,
      batches: batchesRes.count ?? 0,
      scanEvents: scansRes.count ?? 0,
      printTemplates: templatesRes.count ?? 0,
      qrPresets: presetsRes.count ?? 0,
    },
    error: productsRes.error?.message || rpcRes.error?.message || bucketsRes.error?.message || null,
  };
}

export async function exportWorkspaceBackupAction() {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();

  const [settingsRes, customersRes, batchesRes, productsRes, presetsRes, templatesRes] =
    await Promise.all([
      supabase.from("workspace_settings").select("*").eq("id", 1).maybeSingle(),
      supabase.from("customers").select("*").order("created_at", { ascending: false }),
      supabase.from("batches").select("*").order("created_at", { ascending: false }),
      supabase.from("products").select("*").order("created_at", { ascending: false }),
      supabase.from("qr_presets").select("*").order("created_at", { ascending: true }),
      supabase.from("print_templates").select("*").order("created_at", { ascending: false }),
    ]);

  return {
    exported_at: new Date().toISOString(),
    version: "1.0.0",
    workspace_settings: settingsRes.data ?? null,
    customers: customersRes.data ?? [],
    batches: batchesRes.data ?? [],
    products: productsRes.data ?? [],
    qr_presets: presetsRes.data ?? [],
    print_templates: templatesRes.data ?? [],
  };
}

export async function searchCommandPaletteAction(query: string) {
  await requireAdmin();
  const q = query.trim().replace(/[%,()]/g, "");
  if (!q) return { products: [], customers: [] };

  const supabase = createSupabaseAdminClient();
  const [prodRes, custRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, product_code, name, product_type")
      .or(`product_code.ilike.%${q}%,name.ilike.%${q}%,qr_short_code.ilike.%${q}%`)
      .limit(5),
    supabase
      .from("customers")
      .select("id, name, business_name, city")
      .or(`name.ilike.%${q}%,business_name.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(4),
  ]);

  return {
    products: prodRes.data ?? [],
    customers: custRes.data ?? [],
  };
}

/**
 * Reset QR scan count, NFC tap count, last_scanned_at, and scan_events for a single product.
 * Ideal for clearing test taps/scans before handing the product to a real customer.
 */
export async function resetProductStatsAction(productId: string) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();
  await supabase.from("scan_events").delete().eq("product_id", productId);
  const { error } = await supabase
    .from("products")
    .update({ qr_scan_count: 0, nfc_tap_count: 0, last_scanned_at: null })
    .eq("id", productId);
  if (error) return { error: error.message };
  revalidateProductViews(productId);
  revalidatePath("/hubs");
  revalidatePath("/portal-admin");
  return { ok: true };
}

export async function bulkResetProductStatsAction(ids: string[]) {
  await requireAdmin();
  if (!ids.length) return { error: "No products selected." };
  const supabase = createSupabaseAdminClient();
  await supabase.from("scan_events").delete().in("product_id", ids);
  const { error } = await supabase
    .from("products")
    .update({ qr_scan_count: 0, nfc_tap_count: 0, last_scanned_at: null })
    .in("id", ids);
  if (error) return { error: error.message };
  invalidateWorkspaceSettingsCache();
  revalidateAll();
  return { ok: true };
}

/**
 * Safe, scoped database clear tool (never deletes admin_users, workspace_settings, or qr_presets).
 */
export async function clearWorkspaceDataAction(
  scope: "scans_only" | "products_and_batches" | "full_business"
) {
  await requireAdmin();
  const supabase = createSupabaseAdminClient();

  if (scope === "scans_only") {
    const { error: evErr } = await supabase.from("scan_events").delete().gte("id", 0);
    if (evErr) return { error: evErr.message };
    const { error: pErr } = await supabase
      .from("products")
      .update({ qr_scan_count: 0, nfc_tap_count: 0, last_scanned_at: null })
      .not("id", "is", null);
    if (pErr) return { error: pErr.message };
    revalidateAll();
    return { ok: true, message: "All QR scan & NFC tap counters reset to 0." };
  }

  // Delete dependent rows first
  await supabase.from("scan_events").delete().gte("id", 0);
  await supabase.from("url_change_logs").delete().gte("id", 0);

  const { error: prodErr } = await supabase.from("products").delete().not("id", "is", null);
  if (prodErr) return { error: prodErr.message };

  const { error: batchErr } = await supabase.from("batches").delete().not("id", "is", null);
  if (batchErr) return { error: batchErr.message };

  if (scope === "full_business") {
    const { error: custErr } = await supabase.from("customers").delete().not("id", "is", null);
    if (custErr) return { error: custErr.message };
    const { error: tplErr } = await supabase.from("print_templates").delete().not("id", "is", null);
    if (tplErr) return { error: tplErr.message };
  }

  // Restart product_code_seq at 1 so next created product starts cleanly at TS-0001
  const { error: seqErr } = await supabase.rpc("reset_product_code_seq");
  if (seqErr) {
    // Non-fatal if migration 0004 has not been applied yet
    console.warn("reset_product_code_seq RPC skipped:", seqErr.message);
  }

  revalidateAll();
  return {
    ok: true,
    message:
      scope === "full_business"
        ? "All business data cleared & ID counter reset to 0001."
        : "All products, batches & scan logs cleared; ID counter reset to 0001.",
  };
}
