import { z } from "zod";

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "tel:", "mailto:", "upi:"]);

export function isValidDestinationUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase());
  } catch {
    return false;
  }
}

export function sanitizeRedirectUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function normalizeUrlInput(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export const optionalUrlSchema = z
  .string()
  .trim()
  .transform((v) => (v ? normalizeUrlInput(v) : ""))
  .refine((v) => isValidDestinationUrl(v), {
    message: "Enter a valid URL (https://, http://, tel:, mailto:, or upi://)",
  });

export const productTypeSchema = z.enum([
  "google_review",
  "website",
  "visiting_card",
  "instagram",
  "menu",
  "whatsapp",
  "payment",
  "youtube",
  "facebook",
  "linkedin",
  "maps",
  "portfolio",
  "wifi",
  "custom",
]);

export const paymentStatusSchema = z.enum(["unpaid", "partial", "paid", "refunded"]);

export const createProductSchema = z.object({
  name: z.string().trim().min(1, "Product name is required").max(120),
  product_type: productTypeSchema,
  status: z.enum(["active", "inactive"]).default("active"),
  use_separate_urls: z.boolean().default(false),
  destination_url: optionalUrlSchema.optional().default(""),
  qr_url: optionalUrlSchema.optional().default(""),
  nfc_url: optionalUrlSchema.optional().default(""),
  customer_id: z.string().uuid().nullable().optional().or(z.literal("")),
  selling_price: z.coerce.number().min(0).max(10000000).default(0),
  cost_price: z.coerce.number().min(0).max(10000000).default(0),
  amount_paid: z.coerce.number().min(0).max(10000000).default(0),
  payment_status: paymentStatusSchema.default("unpaid"),
  notes: z.string().max(1000).optional().default(""),
});

export const createBatchSchema = z.object({
  batch_name: z.string().trim().min(2, "Batch name is required").max(120),
  product_type: productTypeSchema,
  quantity: z.coerce.number().int().min(1).max(500),
  name_prefix: z.string().trim().max(80).optional().default(""),
  unit_cost: z.coerce.number().min(0).max(10000000).default(0),
  selling_price: z.coerce.number().min(0).max(10000000).default(0),
  destination_url: optionalUrlSchema.optional().default(""),
  notes: z.string().max(1000).optional().default(""),
});

export const customerSchema = z.object({
  name: z.string().trim().min(1, "Customer name is required").max(120),
  business_name: z.string().trim().max(120).optional().default(""),
  phone: z.string().trim().max(40).optional().default(""),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  city: z.string().trim().max(80).optional().default(""),
  notes: z.string().max(1000).optional().default(""),
});
