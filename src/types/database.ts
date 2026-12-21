export type ProductType =
  | "google_review"
  | "website"
  | "visiting_card"
  | "instagram"
  | "menu"
  | "whatsapp"
  | "payment"
  | "youtube"
  | "facebook"
  | "linkedin"
  | "maps"
  | "portfolio"
  | "wifi"
  | "custom";

export type ProductStatus = "active" | "inactive";

export type PaymentStatus = "unpaid" | "partial" | "paid" | "refunded";

export type QrDotType =
  | "square"
  | "dots"
  | "rounded"
  | "extra-rounded"
  | "classy"
  | "classy-rounded";

export type QrCornerSquareType = "square" | "dot" | "extra-rounded";

export type QrCornerDotType = "square" | "dot";

export type QrErrorCorrection = "L" | "M" | "Q" | "H";

export interface QrConfig {
  dotsColor: string;
  dotsType: QrDotType;
  backgroundColor: string;
  cornersSquareColor: string;
  cornersSquareType: QrCornerSquareType;
  cornersDotColor: string;
  cornersDotType: QrCornerDotType;
  margin: number;
  errorCorrectionLevel: QrErrorCorrection;
  logoSize: number;
  logoMargin: number;
  logoUrl: string | null;
  useGradient: boolean;
  gradientColor1: string;
  gradientColor2: string;
  gradientType: "linear" | "radial";
  gradientRotation: number;
}

export interface PrintQrBox {
  /** Normalized 0..1 relative to template width */
  x: number;
  /** Normalized 0..1 relative to template height */
  y: number;
  /** Normalized 0..1 relative to template width (square QR) */
  size: number;
  /** Normalized padding relative to QR size */
  padding: number;
  /** Normalized corner radius relative to QR size */
  borderRadius: number;
  backgroundColor: string;
  showBackground: boolean;
}

export interface PrintLabelConfig {
  showProductCode: boolean;
  showCustomerName: boolean;
  /** Normalized 0..1 vertical center */
  y: number;
  /** Font size at 300 DPI reference width of 1500px */
  fontSize: number;
  color: string;
}

export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: "owner" | "admin";
  created_at: string;
}

export interface WorkspaceSettings {
  id: number;
  brand_name: string;
  product_prefix: string;
  currency_code: string;
  currency_symbol: string;
  default_qr_config: QrConfig;
  default_prices: Record<ProductType, { selling: number; cost: number }>;
  updated_at: string;
}

export interface Customer {
  id: string;
  name: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface CustomerWithStats extends Customer {
  product_count: number;
  total_selling: number;
  total_paid: number;
  total_scans: number;
  total_taps: number;
}

export interface Batch {
  id: string;
  name: string;
  product_type: ProductType;
  quantity: number;
  unit_cost: number;
  default_selling_price: number;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface BatchWithStats extends Batch {
  assigned_count: number;
  nfc_written_count: number;
  qr_printed_count: number;
  delivered_count: number;
  total_scans: number;
  total_taps: number;
  total_revenue: number;
  total_cost: number;
  total_paid: number;
}

export interface Product {
  id: string;
  product_code: string;
  qr_short_code: string;
  nfc_short_code: string;
  name: string;
  product_type: ProductType;
  status: ProductStatus;
  use_separate_urls: boolean;
  destination_url: string | null;
  qr_url: string | null;
  nfc_url: string | null;
  customer_id: string | null;
  batch_id: string | null;
  selling_price: number;
  cost_price: number;
  amount_paid: number;
  payment_status: PaymentStatus;
  nfc_written: boolean;
  qr_printed: boolean;
  delivered: boolean;
  qr_config: QrConfig | null;
  qr_scan_count: number;
  nfc_tap_count: number;
  last_scanned_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customers?: Pick<Customer, "id" | "name" | "business_name" | "phone" | "email"> | null;
  batches?: Pick<Batch, "id" | "name"> | null;
}

export interface ScanEvent {
  id: number;
  product_id: string;
  channel: "qr" | "nfc";
  scanned_at: string;
  device_type: string;
  os: string;
  browser: string;
  referrer: string | null;
  country: string | null;
  products?: Pick<Product, "id" | "product_code" | "name"> | null;
}

export interface UrlChangeLog {
  id: number;
  product_id: string;
  field: "destination_url" | "qr_url" | "nfc_url" | "use_separate_urls" | "status";
  old_value: string | null;
  new_value: string | null;
  changed_by: string | null;
  changed_at: string;
}

export interface QrPreset {
  id: string;
  name: string;
  config: QrConfig;
  is_default: boolean;
  created_at: string;
}

export interface PrintTemplate {
  id: string;
  name: string;
  image_path: string;
  width_value: number;
  height_value: number;
  unit: "in" | "mm" | "cm";
  dpi: number;
  qr_box: PrintQrBox;
  label_config: PrintLabelConfig;
  created_at: string;
  updated_at: string;
}

export interface AnalyticsSeriesPoint {
  day: string;
  qr_scans: number;
  nfc_taps: number;
  unique_visitors: number;
}
