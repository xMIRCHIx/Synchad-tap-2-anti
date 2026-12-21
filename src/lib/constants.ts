import type { PaymentStatus, ProductType, QrConfig } from "@/types/database";

export const DEFAULT_QR_CONFIG: QrConfig = {
  dotsColor: "#0f172a",
  dotsType: "rounded",
  backgroundColor: "#ffffff",
  cornersSquareColor: "#0f172a",
  cornersSquareType: "extra-rounded",
  cornersDotColor: "#0d9488",
  cornersDotType: "dot",
  margin: 12,
  errorCorrectionLevel: "H",
  logoSize: 0.28,
  logoMargin: 6,
  logoUrl: null,
  useGradient: false,
  gradientColor1: "#0f172a",
  gradientColor2: "#0d9488",
  gradientType: "linear",
  gradientRotation: 45,
};

export const PRODUCT_TYPES: {
  value: ProductType;
  label: string;
  shortLabel: string;
  placeholderUrl: string;
  badgeClass: string;
}[] = [
  {
    value: "google_review",
    label: "Google Review Stand",
    shortLabel: "Review",
    placeholderUrl: "https://g.page/r/your-business/review",
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  {
    value: "visiting_card",
    label: "Digital Visiting Card",
    shortLabel: "vCard",
    placeholderUrl: "https://your-portfolio-or-card-link.com",
    badgeClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  },
  {
    value: "instagram",
    label: "Instagram Card",
    shortLabel: "Instagram",
    placeholderUrl: "https://instagram.com/yourhandle",
    badgeClass: "bg-pink-500/10 text-pink-700 dark:text-pink-400 border-pink-500/20",
  },
  {
    value: "menu",
    label: "Restaurant Menu",
    shortLabel: "Menu",
    placeholderUrl: "https://your-cafe.com/menu",
    badgeClass: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20",
  },
  {
    value: "whatsapp",
    label: "WhatsApp Direct",
    shortLabel: "WhatsApp",
    placeholderUrl: "https://wa.me/919876543210",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  {
    value: "payment",
    label: "UPI / Payment Stand",
    shortLabel: "Payment",
    placeholderUrl: "upi://pay?pa=merchant@upi&pn=Business",
    badgeClass: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
  },
  {
    value: "custom",
    label: "Custom Smart Product",
    shortLabel: "Custom",
    placeholderUrl: "https://example.com",
    badgeClass: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20",
  },
];

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badgeClass: string }
> = {
  paid: {
    label: "Paid",
    badgeClass: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
  },
  partial: {
    label: "Partial",
    badgeClass: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
  },
  unpaid: {
    label: "Unpaid",
    badgeClass: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20",
  },
  refunded: {
    label: "Refunded",
    badgeClass: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-400 border-zinc-500/20",
  },
};

export function getProductTypeMeta(type: ProductType) {
  return PRODUCT_TYPES.find((t) => t.value === type) ?? PRODUCT_TYPES[PRODUCT_TYPES.length - 1];
}
