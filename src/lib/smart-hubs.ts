export type HubThemeId = "midnight" | "ivory" | "emerald" | "royal" | "sunset" | "rose";
export type HubLayoutStyle = "list" | "bento";

export type HubLinkType =
  | "google_review"
  | "instagram"
  | "whatsapp"
  | "upi"
  | "menu"
  | "maps"
  | "phone"
  | "email"
  | "youtube"
  | "facebook"
  | "linkedin"
  | "website"
  | "custom";

export interface HubLinkItem {
  id: string;
  type: HubLinkType;
  label: string;
  subtitle?: string;
  url: string;
  highlight?: boolean;
  /** Optional uploaded GPay/PhonePe/Paytm QR PNG/JPG URL (used only when type === "upi") */
  qr_image_url?: string;
  /** Final Google Review page URL opened on 4-5★ (used when type === "google_review" routes through /r/[code]) */
  google_review_url?: string;
}

export interface SmartHub {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  badge_text: string | null;
  logo_url: string | null;
  theme: HubThemeId;
  layout_style: HubLayoutStyle;
  links: HubLinkItem[];
  footer_text: string | null;
  is_active: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
}

export interface HubThemeMeta {
  id: HubThemeId;
  label: string;
  previewBg: string;
  previewAccent: string;
  isDark: boolean;
  pageBg: string;
  ambientGlow: string;
  cardBg: string;
  cardBorder: string;
  cardHover: string;
  textPrimary: string;
  textMuted: string;
  badgeBg: string;
  badgeText: string;
  highlightBg: string;
  highlightText: string;
  highlightBorder: string;
  ringColor: string;
  footerText: string;
}

export const HUB_THEMES: Record<HubThemeId, HubThemeMeta> = {
  ivory: {
    id: "ivory",
    label: "Ivory Gold",
    previewBg: "#fcf9f2",
    previewAccent: "#b48a3e",
    isDark: false,
    pageBg: "#fcf9f2",
    ambientGlow:
      "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(212, 175, 55, 0.22), transparent 65%), radial-gradient(ellipse 60% 45% at 85% 95%, rgba(15, 39, 68, 0.08), transparent 65%)",
    cardBg: "rgba(255, 255, 255, 0.92)",
    cardBorder: "rgba(180, 138, 62, 0.26)",
    cardHover: "#ffffff",
    textPrimary: "#0f203c",
    textMuted: "#5c6473",
    badgeBg: "rgba(180, 138, 62, 0.14)",
    badgeText: "#8a6420",
    highlightBg: "linear-gradient(135deg, #0f203c 0%, #1c355d 100%)",
    highlightText: "#fdfaf2",
    highlightBorder: "rgba(212, 175, 55, 0.55)",
    ringColor: "#c8a252",
    footerText: "#7c7566",
  },
  midnight: {
    id: "midnight",
    label: "Midnight Glass",
    previewBg: "#090c10",
    previewAccent: "#14b8a6",
    isDark: true,
    pageBg: "#080b10",
    ambientGlow:
      "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(20, 184, 166, 0.28), transparent 62%), radial-gradient(ellipse 60% 40% at 15% 90%, rgba(59, 130, 246, 0.16), transparent 60%)",
    cardBg: "rgba(255, 255, 255, 0.055)",
    cardBorder: "rgba(255, 255, 255, 0.11)",
    cardHover: "rgba(255, 255, 255, 0.095)",
    textPrimary: "#f8fafc",
    textMuted: "#94a3b8",
    badgeBg: "rgba(20, 184, 166, 0.15)",
    badgeText: "#5eead4",
    highlightBg: "linear-gradient(135deg, #0f766e 0%, #0d9488 100%)",
    highlightText: "#ffffff",
    highlightBorder: "rgba(94, 234, 212, 0.45)",
    ringColor: "rgba(20, 184, 166, 0.55)",
    footerText: "#64748b",
  },
  emerald: {
    id: "emerald",
    label: "Emerald Luxe",
    previewBg: "#052119",
    previewAccent: "#d4af37",
    isDark: true,
    pageBg: "#041a13",
    ambientGlow:
      "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(16, 185, 129, 0.26), transparent 62%), radial-gradient(ellipse 55% 40% at 85% 95%, rgba(212, 175, 55, 0.16), transparent 65%)",
    cardBg: "rgba(255, 255, 255, 0.06)",
    cardBorder: "rgba(212, 175, 55, 0.28)",
    cardHover: "rgba(255, 255, 255, 0.10)",
    textPrimary: "#f4fbf7",
    textMuted: "#95b5a8",
    badgeBg: "rgba(212, 175, 55, 0.16)",
    badgeText: "#f0cf72",
    highlightBg: "linear-gradient(135deg, #c9a23f 0%, #e4c368 100%)",
    highlightText: "#0a1f16",
    highlightBorder: "rgba(240, 207, 114, 0.65)",
    ringColor: "#d4af37",
    footerText: "#6d8d80",
  },
  royal: {
    id: "royal",
    label: "Royal Navy",
    previewBg: "#07132f",
    previewAccent: "#60a5fa",
    isDark: true,
    pageBg: "#061029",
    ambientGlow:
      "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(59, 130, 246, 0.30), transparent 62%), radial-gradient(ellipse 55% 40% at 85% 95%, rgba(245, 198, 92, 0.14), transparent 65%)",
    cardBg: "rgba(255, 255, 255, 0.065)",
    cardBorder: "rgba(147, 197, 253, 0.20)",
    cardHover: "rgba(255, 255, 255, 0.11)",
    textPrimary: "#f8fafc",
    textMuted: "#9db2d4",
    badgeBg: "rgba(96, 165, 250, 0.18)",
    badgeText: "#93c5fd",
    highlightBg: "linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)",
    highlightText: "#ffffff",
    highlightBorder: "rgba(147, 197, 253, 0.50)",
    ringColor: "#60a5fa",
    footerText: "#697fa3",
  },
  sunset: {
    id: "sunset",
    label: "Warm Sunset",
    previewBg: "#fff5ee",
    previewAccent: "#c2410c",
    isDark: false,
    pageBg: "#fff6f0",
    ambientGlow:
      "radial-gradient(ellipse 85% 55% at 50% -10%, rgba(251, 146, 60, 0.28), transparent 65%), radial-gradient(ellipse 60% 45% at 10% 95%, rgba(239, 68, 68, 0.10), transparent 65%)",
    cardBg: "rgba(255, 255, 255, 0.90)",
    cardBorder: "rgba(194, 65, 12, 0.18)",
    cardHover: "#ffffff",
    textPrimary: "#33170d",
    textMuted: "#7d5445",
    badgeBg: "rgba(234, 88, 12, 0.12)",
    badgeText: "#c2410c",
    highlightBg: "linear-gradient(135deg, #c2410c 0%, #ea580c 100%)",
    highlightText: "#ffffff",
    highlightBorder: "rgba(251, 146, 60, 0.55)",
    ringColor: "#ea580c",
    footerText: "#9a7162",
  },
  rose: {
    id: "rose",
    label: "Obsidian Rose",
    previewBg: "#170b12",
    previewAccent: "#f472b6",
    isDark: true,
    pageBg: "#140910",
    ambientGlow:
      "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(236, 72, 153, 0.26), transparent 62%), radial-gradient(ellipse 55% 40% at 85% 95%, rgba(168, 85, 247, 0.16), transparent 65%)",
    cardBg: "rgba(255, 255, 255, 0.06)",
    cardBorder: "rgba(244, 114, 182, 0.22)",
    cardHover: "rgba(255, 255, 255, 0.10)",
    textPrimary: "#fdf2f8",
    textMuted: "#cba6ba",
    badgeBg: "rgba(244, 114, 182, 0.16)",
    badgeText: "#f9a8d4",
    highlightBg: "linear-gradient(135deg, #be185d 0%, #db2777 100%)",
    highlightText: "#ffffff",
    highlightBorder: "rgba(249, 168, 212, 0.48)",
    ringColor: "#f472b6",
    footerText: "#8b6478",
  },
};

export interface HubLinkTypeMeta {
  type: HubLinkType;
  label: string;
  defaultLabel: string;
  defaultSubtitle: string;
  placeholder: string;
  iconBg: string;
  iconColor: string;
}

export const HUB_LINK_TYPES: HubLinkTypeMeta[] = [
  {
    type: "google_review",
    label: "Google Review",
    defaultLabel: "Rate us on Google",
    defaultSubtitle: "Takes 10 seconds · AI Review Helper!",
    placeholder: "Smart Review Page (/r/...) auto-linked when attached to a card — or paste https://g.page/r/.../review",
    iconBg: "#fef3c7",
    iconColor: "#d97706",
  },
  {
    type: "instagram",
    label: "Instagram",
    defaultLabel: "Follow on Instagram",
    defaultSubtitle: "Reels, offers & updates",
    placeholder: "https://instagram.com/yourshop",
    iconBg: "linear-gradient(135deg, #f58529, #dd2a7b, #8134af)",
    iconColor: "#ffffff",
  },
  {
    type: "whatsapp",
    label: "WhatsApp",
    defaultLabel: "Chat on WhatsApp",
    defaultSubtitle: "Quick replies & orders",
    placeholder: "919876543210 or https://wa.me/91...",
    iconBg: "#dcfce7",
    iconColor: "#15803d",
  },
  {
    type: "upi",
    label: "UPI Pay",
    defaultLabel: "Pay with UPI",
    defaultSubtitle: "GPay · PhonePe · Paytm",
    placeholder: "yourshop@upi or upi://pay?pa=...",
    iconBg: "#e0e7ff",
    iconColor: "#3730a3",
  },
  {
    type: "menu",
    label: "Digital Menu",
    defaultLabel: "View Our Menu",
    defaultSubtitle: "Fresh picks & pricing",
    placeholder: "https://example.com/menu",
    iconBg: "#ffedd5",
    iconColor: "#c2410c",
  },
  {
    type: "maps",
    label: "Google Maps",
    defaultLabel: "Get Directions",
    defaultSubtitle: "Find us on Google Maps",
    placeholder: "https://maps.app.goo.gl/...",
    iconBg: "#dbeafe",
    iconColor: "#1d4ed8",
  },
  {
    type: "phone",
    label: "Call Us",
    defaultLabel: "Call Now",
    defaultSubtitle: "Tap to dial directly",
    placeholder: "+91 98765 43210",
    iconBg: "#e0f2fe",
    iconColor: "#0369a1",
  },
  {
    type: "email",
    label: "Email",
    defaultLabel: "Send an Email",
    defaultSubtitle: "Business & inquiries",
    placeholder: "hello@yourshop.com",
    iconBg: "#f1f5f9",
    iconColor: "#334155",
  },
  {
    type: "youtube",
    label: "YouTube",
    defaultLabel: "Watch on YouTube",
    defaultSubtitle: "Subscribe for latest videos",
    placeholder: "https://youtube.com/@yourchannel",
    iconBg: "#fee2e2",
    iconColor: "#dc2626",
  },
  {
    type: "facebook",
    label: "Facebook",
    defaultLabel: "Facebook Page",
    defaultSubtitle: "Connect with us",
    placeholder: "https://facebook.com/yourpage",
    iconBg: "#dbeafe",
    iconColor: "#1e40af",
  },
  {
    type: "linkedin",
    label: "LinkedIn",
    defaultLabel: "Connect on LinkedIn",
    defaultSubtitle: "Company profile",
    placeholder: "https://linkedin.com/company/...",
    iconBg: "#e0f2fe",
    iconColor: "#0a66c2",
  },
  {
    type: "website",
    label: "Website",
    defaultLabel: "Visit Website",
    defaultSubtitle: "Explore online",
    placeholder: "https://yourwebsite.com",
    iconBg: "#ccfbf1",
    iconColor: "#0f766e",
  },
  {
    type: "custom",
    label: "Custom Link",
    defaultLabel: "Open Link",
    defaultSubtitle: "",
    placeholder: "https://...",
    iconBg: "#f3e8ff",
    iconColor: "#7e22ce",
  },
];

export function getHubLinkMeta(type: HubLinkType): HubLinkTypeMeta {
  return HUB_LINK_TYPES.find((m) => m.type === type) ?? HUB_LINK_TYPES[HUB_LINK_TYPES.length - 1];
}

export function sanitizeHubSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
}

/**
 * Safely normalizes user-entered URLs, phone numbers, emails, WhatsApp numbers,
 * and UPI IDs into clickable safe hrefs (blocks javascript: / data: XSS!).
 */
export function normalizeHubLinkUrl(
  rawUrl: string,
  type: HubLinkType,
  businessName?: string
): string | null {
  const val = (rawUrl || "").trim();
  if (!val) return null;

  // Phone shortcut
  if (type === "phone") {
    if (val.toLowerCase().startsWith("tel:")) return val;
    const digits = val.replace(/[^\d+]/g, "");
    return digits.length >= 6 ? `tel:${digits}` : null;
  }

  // Email shortcut
  if (type === "email") {
    if (val.toLowerCase().startsWith("mailto:")) return val;
    return val.includes("@") ? `mailto:${val}` : null;
  }

  // WhatsApp shortcut (accepts phone digits or wa.me URL)
  if (type === "whatsapp" && !/^https?:\/\//i.test(val)) {
    const digits = val.replace(/\D/g, "");
    return digits.length >= 8 ? `https://wa.me/${digits}` : null;
  }

  // UPI shortcut (accepts shop@upi or upi://pay?...)
  if (type === "upi") {
    if (val.toLowerCase().startsWith("upi://")) return val;
    if (val.includes("@") && !val.includes("://")) {
      const pn = encodeURIComponent((businessName || "Merchant").trim());
      return `upi://pay?pa=${encodeURIComponent(val)}&pn=${pn}`;
    }
  }

  // Already safe protocol
  const lower = val.toLowerCase();
  if (
    lower.startsWith("https://") ||
    lower.startsWith("http://") ||
    lower.startsWith("upi://") ||
    lower.startsWith("tel:") ||
    lower.startsWith("mailto:")
  ) {
    return val;
  }

  // Block dangerous schemes
  if (/^[a-z0-9+.-]+:/i.test(val)) return null;

  return `https://${val}`;
}

export function buildHubPublicUrl(slug: string, baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  return `${cleanBase}/h/${slug}`;
}

export interface UpiPaymentLinks {
  pa: string;
  genericUrl: string;
  gpayUrl: string;
  phonepeUrl: string;
  paytmUrl: string;
}

/**
 * Extracts UPI VPA (pa) & builds cross-platform deep links:
 * - Android generic chooser (`upi://pay?...`)
 * - iPhone + Android direct app links (GPay `tez://`, PhonePe `phonepe://`, Paytm `paytmmp://`)
 */
export function buildUpiPaymentLinks(
  rawUrl: string,
  businessName?: string
): UpiPaymentLinks | null {
  const val = (rawUrl || "").trim();
  if (!val) return null;

  let pa = "";
  let pn = (businessName || "Merchant").trim();
  let am = "";
  let cu = "INR";

  if (val.toLowerCase().startsWith("upi://")) {
    try {
      const parsed = new URL(val);
      pa = parsed.searchParams.get("pa") || "";
      pn = parsed.searchParams.get("pn") || pn;
      am = parsed.searchParams.get("am") || "";
      cu = parsed.searchParams.get("cu") || "INR";
    } catch {
      return null;
    }
  } else if (val.includes("@") && !val.includes("://")) {
    pa = val;
  } else {
    return null;
  }

  if (!pa) return null;
  const qp = new URLSearchParams();
  qp.set("pa", pa);
  qp.set("pn", pn);
  if (am) qp.set("am", am);
  qp.set("cu", cu);
  const query = qp.toString();

  return {
    pa,
    genericUrl: `upi://pay?${query}`,
    gpayUrl: `tez://upi/pay?${query}`,
    phonepeUrl: `phonepe://pay?${query}`,
    paytmUrl: `paytmmp://pay?${query}`,
  };
}
