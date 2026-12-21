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

export interface BuiltInQrDesign {
  id: string;
  name: string;
  tag: string;
  config: QrConfig;
}

export const BUILT_IN_QR_DESIGNS: BuiltInQrDesign[] = [
  {
    id: "classic-normal",
    name: "Classic Normal",
    tag: "Simple B&W",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#000000",
      dotsType: "square",
      backgroundColor: "#ffffff",
      cornersSquareColor: "#000000",
      cornersSquareType: "square",
      cornersDotColor: "#000000",
      cornersDotType: "square",
      margin: 12,
      useGradient: false,
    },
  },
  {
    id: "obsidian-clean",
    name: "Obsidian Clean",
    tag: "Modern",
    config: { ...DEFAULT_QR_CONFIG },
  },
  {
    id: "matte-graphite",
    name: "Matte Graphite",
    tag: "Minimal",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#18181b",
      dotsType: "classy-rounded",
      backgroundColor: "#f4f4f5",
      cornersSquareColor: "#09090b",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#27272a",
      cornersDotType: "dot",
      useGradient: false,
    },
  },
  {
    id: "teal-luxe",
    name: "Teal Luxe",
    tag: "Gradient",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#0d9488",
      dotsType: "classy-rounded",
      backgroundColor: "#ffffff",
      cornersSquareColor: "#0f766e",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#0f172a",
      cornersDotType: "dot",
      useGradient: true,
      gradientColor1: "#0f766e",
      gradientColor2: "#14b8a6",
      gradientType: "linear",
      gradientRotation: 135,
    },
  },
  {
    id: "midnight-gold",
    name: "Midnight Gold",
    tag: "Dark Stand",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#f8fafc",
      dotsType: "dots",
      backgroundColor: "#0b0d10",
      cornersSquareColor: "#f59e0b",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#fbbf24",
      cornersDotType: "dot",
      useGradient: false,
    },
  },
  {
    id: "invert-acrylic",
    name: "Dark Acrylic",
    tag: "Inverted",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#ffffff",
      dotsType: "rounded",
      backgroundColor: "#0f172a",
      cornersSquareColor: "#ffffff",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#38bdf8",
      cornersDotType: "dot",
      useGradient: false,
    },
  },
  {
    id: "google-review",
    name: "Google Review",
    tag: "Reviews",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#1f2937",
      dotsType: "rounded",
      backgroundColor: "#ffffff",
      cornersSquareColor: "#2563eb",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#f59e0b",
      cornersDotType: "dot",
      useGradient: false,
    },
  },
  {
    id: "instagram-pop",
    name: "Instagram Pop",
    tag: "Social",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#db2777",
      dotsType: "classy-rounded",
      backgroundColor: "#ffffff",
      cornersSquareColor: "#be185d",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#f97316",
      cornersDotType: "dot",
      useGradient: true,
      gradientColor1: "#9333ea",
      gradientColor2: "#f97316",
      gradientType: "linear",
      gradientRotation: 45,
    },
  },
  {
    id: "whatsapp-green",
    name: "WhatsApp Direct",
    tag: "Chat",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#059669",
      dotsType: "rounded",
      backgroundColor: "#ffffff",
      cornersSquareColor: "#047857",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#10b981",
      cornersDotType: "dot",
      useGradient: true,
      gradientColor1: "#047857",
      gradientColor2: "#22c55e",
      gradientType: "linear",
      gradientRotation: 135,
    },
  },
  {
    id: "royal-sapphire",
    name: "Royal Sapphire",
    tag: "Corporate",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#1e3a8a",
      dotsType: "dots",
      backgroundColor: "#f8fafc",
      cornersSquareColor: "#1d4ed8",
      cornersSquareType: "dot",
      cornersDotColor: "#0ea5e9",
      cornersDotType: "dot",
      useGradient: true,
      gradientColor1: "#1e3a8a",
      gradientColor2: "#2563eb",
      gradientType: "radial",
      gradientRotation: 0,
    },
  },
  {
    id: "cafe-espresso",
    name: "Cafe Espresso",
    tag: "Menu",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#3b2416",
      dotsType: "classy",
      backgroundColor: "#fffbeb",
      cornersSquareColor: "#78350f",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#d97706",
      cornersDotType: "dot",
      useGradient: false,
    },
  },
  {
    id: "rose-gold",
    name: "Rose Gold",
    tag: "Luxury",
    config: {
      ...DEFAULT_QR_CONFIG,
      dotsColor: "#9f1239",
      dotsType: "classy-rounded",
      backgroundColor: "#fff1f2",
      cornersSquareColor: "#be123c",
      cornersSquareType: "extra-rounded",
      cornersDotColor: "#d97706",
      cornersDotType: "dot",
      useGradient: true,
      gradientColor1: "#9f1239",
      gradientColor2: "#d97706",
      gradientType: "linear",
      gradientRotation: 135,
    },
  },
];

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
    value: "website",
    label: "Website / Direct Link",
    shortLabel: "Website",
    placeholderUrl: "https://yourbusiness.com",
    badgeClass: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-400 border-indigo-500/20",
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
    value: "youtube",
    label: "YouTube Channel",
    shortLabel: "YouTube",
    placeholderUrl: "https://youtube.com/@yourchannel",
    badgeClass: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20",
  },
  {
    value: "facebook",
    label: "Facebook Page",
    shortLabel: "Facebook",
    placeholderUrl: "https://facebook.com/yourpage",
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20",
  },
  {
    value: "linkedin",
    label: "LinkedIn Profile",
    shortLabel: "LinkedIn",
    placeholderUrl: "https://linkedin.com/in/yourprofile",
    badgeClass: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20",
  },
  {
    value: "maps",
    label: "Google Maps Location",
    shortLabel: "Maps",
    placeholderUrl: "https://maps.app.goo.gl/your-location",
    badgeClass: "bg-lime-500/10 text-lime-700 dark:text-lime-400 border-lime-500/20",
  },
  {
    value: "portfolio",
    label: "Portfolio / Bio Link",
    shortLabel: "Bio",
    placeholderUrl: "https://linktr.ee/yourname",
    badgeClass: "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20",
  },
  {
    value: "wifi",
    label: "WiFi Connect Card",
    shortLabel: "WiFi",
    placeholderUrl: "https://your-cafe.com/wifi",
    badgeClass: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-400 border-fuchsia-500/20",
  },
  {
    value: "custom",
    label: "Custom / Other",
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
