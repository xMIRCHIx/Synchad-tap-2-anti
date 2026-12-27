"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Link2,
  List,
  Lock,
  LogOut,
  Menu,
  MessageSquareWarning,
  Moon,
  Nfc,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeWebsiteForReviewAction,
  portalChangeOwnAccountAction,
  portalDeleteReviewAction,
  portalLogoutAction,
  portalSaveCardSmartHubAction,
  portalSaveReviewProfileAction,
  portalToggleCardStatusAction,
  portalToggleReviewStatusAction,
  portalUpdateCardLabelAction,
  portalUpdateProductLinkAction,
} from "@/lib/portal-actions";
import {
  BUSINESS_CATEGORIES,
  generateSmartReview,
  getCategoryMeta,
  type ReviewLanguage,
} from "@/lib/review-generator";
import { downloadSingleQrPng } from "@/lib/qr-export";
import { HubView } from "@/components/hubs/hub-view";
import { HubLinkGlyph } from "@/components/hubs/hub-icon";
import {
  HUB_LINK_TYPES,
  HUB_THEMES,
  getHubLinkMeta,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubLinkType,
  type HubThemeId,
  type SmartHub,
} from "@/lib/smart-hubs";

interface PortalProduct {
  id: string;
  product_code: string;
  name: string;
  product_type: string;
  status: string;
  destination_url: string | null;
  qr_short_code: string;
  nfc_short_code: string;
  qr_scan_count: number;
  nfc_tap_count: number;
}

interface PortalReviewProfile {
  product_id: string;
  enabled: boolean;
  business_name: string;
  category: string;
  highlights: string[];
  language: ReviewLanguage;
  google_review_url: string | null;
  website_url?: string | null;
  about_business?: string | null;
  has_gemini_key?: boolean;
  gemini_key_hint?: string | null;
}

interface PortalReviewItem {
  id: string;
  product_id: string;
  rating: number;
  tags: string[];
  review_text: string | null;
  reviewer_name: string | null;
  reviewer_phone: string | null;
  routed_to: "internal" | "google";
  status: "new" | "resolved";
  created_at: string;
}

type PortalSection =
  | "overview"
  | "stands"
  | "smart_hub"
  | "google_reviews"
  | "inbox"
  | "account";

export function PortalDashboardClient({
  account: initialAccount,
  products: initialProducts,
  initialHubs = [],
  profiles,
  initialReviews,
  baseUrl,
}: {
  account: { loginId: string; displayName: string; accountType: "card" | "customer" };
  products: PortalProduct[];
  initialHubs?: SmartHub[];
  profiles: PortalReviewProfile[];
  initialReviews: PortalReviewItem[];
  baseUrl: string;
}) {
  // Default ALWAYS crisp light mode (v2 key clears any stuck dark preference)
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [section, setSection] = React.useState<PortalSection>("overview");
  const [account, setAccount] = React.useState(initialAccount);
  const [products, setProducts] = React.useState<PortalProduct[]>(initialProducts);
  const [hubs, setHubs] = React.useState<SmartHub[]>(initialHubs);
  const [reviews, setReviews] = React.useState<PortalReviewItem[]>(initialReviews);

  // Selected card for dedicated Google Reviews Studio
  const [studioProductId, setStudioProductId] = React.useState<string>(
    initialProducts[0]?.id ?? ""
  );
  const [previewLang, setPreviewLang] = React.useState<ReviewLanguage>("english");
  const [previewNonce, setPreviewNonce] = React.useState<number>(1);

  // Inbox filters
  const [ratingFilter, setRatingFilter] = React.useState<"all" | "low" | "high" | "unresolved">(
    "all"
  );
  const [inboxQuery, setInboxQuery] = React.useState("");
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Editable destination links & card names
  const [linkDrafts, setLinkDrafts] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initialProducts) map[p.id] = p.destination_url || "";
    return map;
  });
  const [nameDrafts, setNameDrafts] = React.useState<Record<string, string>>(() => {
    const map: Record<string, string> = {};
    for (const p of initialProducts) map[p.id] = p.name || "";
    return map;
  });
  const [editingNameId, setEditingNameId] = React.useState<string | null>(null);
  const [savingLinkId, setSavingLinkId] = React.useState<string | null>(null);
  const [togglingStatusId, setTogglingStatusId] = React.useState<string | null>(null);

  // Google Review profiles state
  const [profileDrafts, setProfileDrafts] = React.useState<Record<string, PortalReviewProfile>>(
    () => {
      const map: Record<string, PortalReviewProfile> = {};
      for (const p of initialProducts) {
        const existing = profiles.find((pr) => pr.product_id === p.id);
        map[p.id] = existing ?? {
          product_id: p.id,
          enabled: true,
          business_name: initialAccount.displayName || p.name,
          category: "general",
          highlights: ["great service", "friendly staff", "clean place", "value for money"],
          language: "english",
          google_review_url:
            p.destination_url && !p.destination_url.includes("/r/") ? p.destination_url : "",
          website_url: "",
          about_business: "",
        };
      }
      return map;
    }
  );
  const [savingProfileId, setSavingProfileId] = React.useState<string | null>(null);
  const [autofillId, setAutofillId] = React.useState<string | null>(null);
  const [geminiDrafts, setGeminiDrafts] = React.useState<Record<string, string>>({});

  // Account & Security state
  const [acctName, setAcctName] = React.useState(initialAccount.displayName);
  const [currPass, setCurrPass] = React.useState("");
  const [newPass, setNewPass] = React.useState("");
  const [showPass, setShowPass] = React.useState(false);
  const [savingAcct, setSavingAcct] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tapsync-portal-mode-v2");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      }
    } catch {
      // Keep crisp light default
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-portal-mode-v2", next);
      } catch {
        // Ignore
      }
      return next;
    });
  }

  const isDark = mode === "dark";
  const cleanBase = baseUrl.replace(/\/+$/, "");

  const totalScans = products.reduce((s, p) => s + Number(p.qr_scan_count || 0), 0);
  const totalTaps = products.reduce((s, p) => s + Number(p.nfc_tap_count || 0), 0);
  const totalInteractions = totalScans + totalTaps;
  const activeCount = products.filter((p) => p.status === "active").length;
  const lowReviews = reviews.filter((r) => r.rating <= 3);
  const unresolvedLow = lowReviews.filter((r) => r.status !== "resolved");
  const highReviews = reviews.filter((r) => r.rating >= 4);
  const happyPct =
    reviews.length > 0 ? Math.round((highReviews.length / reviews.length) * 100) : 100;
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : "5.0";

  const ratingCounts = [5, 4, 3, 2, 1].map((stars) => {
    const count = reviews.filter((r) => r.rating === stars).length;
    const pct = reviews.length > 0 ? Math.round((count / reviews.length) * 100) : 0;
    return { stars, count, pct };
  });

  const filteredReviews = reviews.filter((r) => {
    if (ratingFilter === "low" && r.rating > 3) return false;
    if (ratingFilter === "high" && r.rating < 4) return false;
    if (ratingFilter === "unresolved" && r.status === "resolved") return false;
    const q = inboxQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      (r.review_text || "").toLowerCase().includes(q) ||
      (r.reviewer_name || "").toLowerCase().includes(q) ||
      (r.reviewer_phone || "").toLowerCase().includes(q) ||
      (r.tags || []).some((t) => t.toLowerCase().includes(q))
    );
  });

  async function copyText(key: string, text: string, label = "Copied!") {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      toast.success(label);
      window.setTimeout(() => setCopiedId((c) => (c === key ? null : c)), 1800);
    } catch {
      toast.error("Could not copy");
    }
  }

  async function handleSaveLink(product: PortalProduct, overrideUrl?: string) {
    setSavingLinkId(product.id);
    try {
      const target = overrideUrl ?? linkDrafts[product.id] ?? "";
      const res = await portalUpdateProductLinkAction(product.id, target);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProducts((prev) =>
        prev.map((p) =>
          p.id === product.id ? { ...p, destination_url: res.destinationUrl ?? null } : p
        )
      );
      setLinkDrafts((prev) => ({ ...prev, [product.id]: res.destinationUrl ?? "" }));
      toast.success(`${product.product_code} destination updated live!`);
    } finally {
      setSavingLinkId(null);
    }
  }

  async function handleToggleCardStatus(product: PortalProduct) {
    const nextStatus = product.status === "active" ? "paused" : "active";
    setTogglingStatusId(product.id);
    try {
      const res = await portalToggleCardStatusAction(product.id, nextStatus);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, status: nextStatus } : p))
      );
      toast.success(
        nextStatus === "active"
          ? `${product.product_code} is now LIVE`
          : `${product.product_code} temporarily paused`
      );
    } finally {
      setTogglingStatusId(null);
    }
  }

  async function handleSaveCardLabel(product: PortalProduct) {
    const raw = nameDrafts[product.id] ?? "";
    const res = await portalUpdateCardLabelAction(product.id, raw);
    if (res.error || !res.name) {
      toast.error(res.error || "Could not rename card.");
      return;
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, name: res.name! } : p))
    );
    setEditingNameId(null);
    toast.success("Stand label updated!");
  }

  async function handleSaveProfile(
    product: PortalProduct,
    alsoActivateHelper: boolean,
    clearKey = false
  ) {
    const draft = profileDrafts[product.id];
    if (!draft) return;
    setSavingProfileId(product.id);
    try {
      const res = await portalSaveReviewProfileAction(product.id, {
        enabled: draft.enabled,
        business_name: draft.business_name,
        category: draft.category,
        highlights: draft.highlights.map((s) => s.trim()).filter(Boolean),
        language: draft.language,
        google_review_url: draft.google_review_url || "",
        website_url: draft.website_url || "",
        about_business: draft.about_business || "",
        gemini_api_key: geminiDrafts[product.id] || undefined,
        clear_gemini_key: clearKey,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      setProfileDrafts((prev) => ({
        ...prev,
        [product.id]: {
          ...draft,
          has_gemini_key: res.has_gemini_key,
          gemini_key_hint: res.gemini_key_hint,
        },
      }));
      setGeminiDrafts((prev) => ({ ...prev, [product.id]: "" }));
      if (alsoActivateHelper) {
        if ((product.destination_url || "").includes("/h/")) {
          toast.success(
            "Saved! Your Multi-Link Hub stays active and its Google Review button now uses these updated settings."
          );
        } else {
          const helperUrl = `${cleanBase}/r/${product.qr_short_code}`;
          await handleSaveLink(product, helperUrl);
        }
      } else {
        toast.success(
          clearKey ? "Gemini API key removed." : "Google Review profile saved!"
        );
      }
    } finally {
      setSavingProfileId(null);
    }
  }

  async function handleToggleResolved(rev: PortalReviewItem) {
    const next = rev.status === "resolved" ? "new" : "resolved";
    const res = await portalToggleReviewStatusAction(rev.id, next);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setReviews((prev) => prev.map((r) => (r.id === rev.id ? { ...r, status: next } : r)));
  }

  async function handleDeleteReview(rev: PortalReviewItem) {
    if (!window.confirm("Delete this feedback entry permanently?")) return;
    const res = await portalDeleteReviewAction(rev.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setReviews((prev) => prev.filter((r) => r.id !== rev.id));
    toast.success("Feedback deleted");
  }

  function exportReviewsCsv() {
    if (reviews.length === 0) {
      toast.error("No reviews to export yet.");
      return;
    }
    const header = ["Date", "Stand", "Rating", "Route", "Status", "Tags", "Name", "Phone", "Review"];
    const rows = reviews.map((r) => {
      const code = products.find((p) => p.id === r.product_id)?.product_code || "";
      const vals = [
        new Date(r.created_at).toISOString(),
        code,
        String(r.rating),
        r.routed_to,
        r.status,
        (r.tags || []).join("; "),
        r.reviewer_name || "",
        r.reviewer_phone || "",
        (r.review_text || "").replace(/\r?\n/g, " "),
      ];
      return vals.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",");
    });
    const blob = new Blob([[header.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${account.loginId}-reviews.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setSavingAcct(true);
    try {
      const res = await portalChangeOwnAccountAction({
        displayName: acctName,
        currentPassword: currPass || undefined,
        newPassword: newPass || undefined,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      if (res.displayName) {
        setAccount((prev) => ({ ...prev, displayName: res.displayName! }));
      }
      setCurrPass("");
      setNewPass("");
      toast.success(newPass ? "Password & profile updated!" : "Business display name updated!");
    } finally {
      setSavingAcct(false);
    }
  }

  async function handleLogout() {
    await portalLogoutAction();
    window.location.replace("/portal/login");
  }

  const studioProduct =
    products.find((p) => p.id === studioProductId) ?? products[0] ?? null;
  const studioDraft = studioProduct ? profileDrafts[studioProduct.id] : null;
  const studioUsingHelper = studioProduct
    ? (studioProduct.destination_url || "").includes(`/r/${studioProduct.qr_short_code}`)
    : false;

  // Smart Link Hub state for studioProduct
  const matchedHub = React.useMemo(() => {
    if (!studioProduct) return null;
    return (
      hubs.find(
        (h) =>
          (studioProduct.destination_url || "")
            .toLowerCase()
            .includes(`/h/${h.slug.toLowerCase()}`) ||
          h.slug.toLowerCase().startsWith(studioProduct.product_code.toLowerCase())
      ) ?? null
    );
  }, [hubs, studioProduct]);

  const [hubTitle, setHubTitle] = React.useState("");
  const [hubSubtitle, setHubSubtitle] = React.useState("");
  const [hubBadge, setHubBadge] = React.useState("Verified Business");
  const [hubTheme, setHubTheme] = React.useState<HubThemeId>("ivory");
  const [hubLayout, setHubLayout] = React.useState<HubLayoutStyle>("list");
  const [hubLinks, setHubLinks] = React.useState<HubLinkItem[]>([]);
  const [savingHub, setSavingHub] = React.useState(false);

  React.useEffect(() => {
    if (!studioProduct) return;
    const helperLink = `${cleanBase}/r/${studioProduct.qr_short_code}`;
    if (matchedHub) {
      setHubTitle(matchedHub.title);
      setHubSubtitle(matchedHub.subtitle ?? "");
      setHubBadge(matchedHub.badge_text ?? "Verified Business");
      setHubTheme(matchedHub.theme);
      setHubLayout(matchedHub.layout_style);
      setHubLinks(
        (matchedHub.links ?? []).map((l) =>
          l.type === "google_review" ? { ...l, url: helperLink } : l
        )
      );
    } else {
      setHubTitle(studioDraft?.business_name || account.displayName || studioProduct.name);
      setHubSubtitle("Tap any link below to connect");
      setHubBadge("Verified Business");
      setHubTheme("ivory");
      setHubLayout("list");
      setHubLinks([
        {
          id: "def-rev",
          type: "google_review",
          label: "Rate us on Google",
          subtitle: "Takes 10 seconds · AI Review Helper!",
          url: helperLink,
          highlight: true,
        },
        {
          id: "def-ig",
          type: "instagram",
          label: "Follow on Instagram",
          subtitle: "Reels, offers & updates",
          url: "",
        },
        {
          id: "def-wa",
          type: "whatsapp",
          label: "Chat on WhatsApp",
          subtitle: "Quick replies & orders",
          url: "",
        },
      ]);
    }
  }, [studioProduct, matchedHub, cleanBase, studioDraft?.business_name, account.displayName]);

  async function handleSavePortalHub(activateOnCard: boolean) {
    if (!studioProduct) return;
    setSavingHub(true);
    try {
      const res = await portalSaveCardSmartHubAction({
        productId: studioProduct.id,
        hubId: matchedHub?.id,
        title: hubTitle,
        subtitle: hubSubtitle,
        badge_text: hubBadge,
        theme: hubTheme,
        layout_style: hubLayout,
        links: hubLinks,
        activateOnCard,
      });
      if (res.error || !res.hub) {
        toast.error(res.error || "Failed to save Multi-Link Hub.");
        return;
      }
      setHubs((prev) => {
        const exists = prev.some((h) => h.id === res.hub!.id);
        return exists
          ? prev.map((h) => (h.id === res.hub!.id ? res.hub! : h))
          : [res.hub!, ...prev];
      });
      if (res.destinationUrl) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === studioProduct.id ? { ...p, destination_url: res.destinationUrl! } : p
          )
        );
      }
      toast.success(
        activateOnCard
          ? `Multi-Link Hub activated on ${studioProduct.product_code}! Google Review opens your Smart Review Dashboard first.`
          : "Multi-Link Hub saved!"
      );
    } finally {
      setSavingHub(false);
    }
  }

  const sampleReviewText = React.useMemo(() => {
    if (!studioDraft) return "";
    return generateSmartReview({
      businessName: studioDraft.business_name || account.displayName,
      category: studioDraft.category || "general",
      highlights: (studioDraft.highlights || []).filter(Boolean).slice(0, 3),
      language: previewLang,
      rating: 5,
      nonce: previewNonce,
    });
  }, [studioDraft, account.displayName, previewLang, previewNonce]);

  // Donezo Crisp SaaS Tokens
  const ui = isDark
    ? {
        bg: "#0b0f0e",
        surface: "#121716",
        surfaceAlt: "#181f1d",
        border: "#222c29",
        borderStrong: "#313f3b",
        text: "#f3f6f5",
        muted: "#909e99",
        accent: "#22a06b",
        accentSoft: "rgba(34, 160, 107, 0.16)",
        amber: "#f59e0b",
        amberSoft: "rgba(245, 158, 11, 0.15)",
      }
    : {
        bg: "#f5f7f6",
        surface: "#ffffff",
        surfaceAlt: "#f2f5f4",
        border: "#e6ece9",
        borderStrong: "#cedad5",
        text: "#111827",
        muted: "#667085",
        accent: "#146c43",
        accentSoft: "#e8f5ee",
        amber: "#b45309",
        amberSoft: "#fef3c7",
      };

  const initials = (account.displayName || "B")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const menuItems: {
    id: PortalSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: "overview", label: "Dashboard", icon: LayoutDashboard },
    { id: "stands", label: "Stands & Links", icon: Link2 },
    { id: "smart_hub", label: "Multi-Link Hub", icon: Layers },
    { id: "google_reviews", label: "Google Review", icon: Sparkles },
    {
      id: "inbox",
      label: "Feedback Inbox",
      icon: MessageSquareWarning,
      badge: unresolvedLow.length > 0 ? unresolvedLow.length : undefined,
    },
    { id: "account", label: "Account & Security", icon: KeyRound },
  ];

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        {/* Brand Logo */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="bento-hero flex h-9 w-9 items-center justify-center rounded-2xl text-white">
              <Nfc className="h-4.5 w-4.5" strokeWidth={2.2} />
            </div>
            <div>
              <div className="text-[17px] font-bold leading-tight tracking-tight">TapSync</div>
              <div className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: ui.muted }}>
                Owner Studio
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg lg:hidden"
            style={{ color: ui.muted }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Menu List */}
        <div className="mt-8">
          <div
            className="px-3 pb-2 text-[10px] font-bold uppercase tracking-[0.14em]"
            style={{ color: ui.muted }}
          >
            Menu
          </div>
          <nav className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className="relative flex min-h-[42px] w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left text-[13.5px] transition"
                  style={{
                    backgroundColor: active ? ui.accentSoft : "transparent",
                    color: active ? ui.text : ui.muted,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {active && (
                    <span
                      className="absolute top-2 bottom-2 -left-5 w-1.5 rounded-r-full"
                      style={{ backgroundColor: ui.accent }}
                    />
                  )}
                  <Icon
                    className={`h-4.5 w-4.5 shrink-0 ${active ? "text-[#146c43] dark:text-[#2ebd7f]" : ""}`}
                  />
                  <span className="truncate">{item.label}</span>
                  {item.badge ? (
                    <span
                      className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                      style={{ backgroundColor: ui.accent }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Donezo Bottom Promo / Live Stand Card */}
      <div className="space-y-3">
        {studioProduct && (
          <div className="bento-hero rounded-[22px] p-4 text-white">
            <div className="text-xs font-bold">Test Your Live Stand</div>
            <p className="mt-1 text-[11px] leading-relaxed text-white/80">
              Preview exactly what customers see when they tap or scan {studioProduct.product_code}.
            </p>
            <a
              href={`${cleanBase}/r/${studioProduct.qr_short_code}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-full bg-white text-xs font-bold text-[#111827] transition hover:opacity-95"
            >
              Open Review Page <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="flex h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl border px-3 text-xs font-semibold transition hover:opacity-85"
          style={{
            backgroundColor: ui.surfaceAlt,
            borderColor: ui.border,
            color: ui.muted,
          }}
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div
      className="flex min-h-[100dvh]"
      style={{ backgroundColor: ui.bg, color: ui.text }}
    >
      {/* Desktop Donezo Left Sidebar */}
      <aside
        className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r lg:block"
        style={{ backgroundColor: ui.surface, borderColor: ui.border }}
      >
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside
            className="fixed inset-y-0 left-0 z-10 w-[264px] border-r shadow-2xl"
            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
          >
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar (Donezo rounded white bar feel) */}
        <header
          className="sticky top-0 z-30 border-b px-4 py-3 sm:px-7"
          style={{
            backgroundColor: ui.surface,
            borderColor: ui.border,
          }}
        >
          <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border lg:hidden"
                style={{ borderColor: ui.border, backgroundColor: ui.surfaceAlt }}
              >
                <Menu className="h-5 w-5" />
              </button>

              {/* Pill Search Bar */}
              <div
                className="hidden h-10 w-[290px] items-center gap-2 rounded-full border px-4 sm:flex"
                style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
              >
                <Search className="h-3.5 w-3.5 shrink-0" style={{ color: ui.muted }} />
                <input
                  value={inboxQuery}
                  onChange={(e) => {
                    setInboxQuery(e.target.value);
                    if (section !== "inbox" && e.target.value.trim().length > 1) {
                      setSection("inbox");
                    }
                  }}
                  placeholder="Search reviews, customer, phone…"
                  className="w-full bg-transparent text-xs focus:outline-none"
                  style={{ color: ui.text }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleMode}
                aria-label="Toggle theme"
                className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition active:scale-95"
                style={{
                  backgroundColor: ui.surfaceAlt,
                  borderColor: ui.border,
                  color: ui.text,
                }}
              >
                {isDark ? (
                  <>
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="h-3.5 w-3.5 text-[#146c43]" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSection("account")}
                className="flex cursor-pointer items-center gap-2.5 rounded-full border py-1 pr-3.5 pl-1.5 transition hover:opacity-90"
                style={{ borderColor: ui.border, backgroundColor: ui.surfaceAlt }}
              >
                <span className="bento-hero flex h-7.5 w-7.5 items-center justify-center rounded-full text-xs font-bold text-white">
                  {initials || "TS"}
                </span>
                <div className="hidden text-left sm:block">
                  <div className="max-w-[140px] truncate text-xs font-bold leading-tight">
                    {account.displayName}
                  </div>
                  <div className="font-mono text-[10px]" style={{ color: ui.muted }}>
                    {account.loginId}
                  </div>
                </div>
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 space-y-6 px-4 py-6 sm:px-7">
          {/* ============================================================
           * SECTION 1: DONEZO EXECUTIVE OVERVIEW BENTO DASHBOARD
           * ============================================================ */}
          {section === "overview" && (
            <div className="space-y-5 animate-login-enter">
              {/* Header row */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="text-[28px] font-bold leading-tight tracking-tight">
                    Dashboard
                  </h1>
                  <p className="mt-1 text-sm" style={{ color: ui.muted }}>
                    Monitor scans, control your smart stands, and grow 5-star Google reviews with ease.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSection("google_reviews")}
                    className="bento-hero inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5 text-xs font-semibold text-white transition hover:opacity-95"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Google Review Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => setSection("stands")}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full border px-5 text-xs font-semibold transition"
                    style={{
                      backgroundColor: ui.surface,
                      borderColor: ui.borderStrong,
                      color: ui.text,
                    }}
                  >
                    <Link2 className="h-3.5 w-3.5" /> Change Stand Link
                  </button>
                </div>
              </div>

              {/* 4 Donezo Bento KPI Cards (1st Hero Forest Green + 3 Crisp White Cards) */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {/* HERO GREEN CARD */}
                <button
                  type="button"
                  onClick={() => setSection("stands")}
                  className="bento-hero card-interactive cursor-pointer rounded-[24px] p-5.5 text-left"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-medium text-white/90">
                      Total Interactions
                    </span>
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#111827]">
                      <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                    </span>
                  </div>
                  <div className="mt-4 text-[36px] font-bold leading-none tracking-tight text-white tabular-nums">
                    {totalInteractions.toLocaleString("en-IN")}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs text-white/85">
                    <span className="inline-flex items-center gap-1 rounded-md border border-white/25 bg-white/15 px-1.5 py-0.5 text-[10.5px] font-semibold">
                      <TrendingUp className="h-2.5 w-2.5" /> {activeCount}/{products.length} Live
                    </span>
                    <span>QR + NFC combined</span>
                  </div>
                </button>

                {/* WHITE CARD 2 */}
                <button
                  type="button"
                  onClick={() => setSection("stands")}
                  className="card-interactive cursor-pointer rounded-[24px] border p-5.5 text-left"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-semibold">QR Scans</span>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border"
                      style={{ borderColor: ui.borderStrong }}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-4 text-[36px] font-bold leading-none tracking-tight tabular-nums">
                    {totalScans.toLocaleString("en-IN")}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: ui.muted }}>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
                      style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                    >
                      Camera
                    </span>
                    <span>Printed stand scans</span>
                  </div>
                </button>

                {/* WHITE CARD 3 */}
                <button
                  type="button"
                  onClick={() => setSection("stands")}
                  className="card-interactive cursor-pointer rounded-[24px] border p-5.5 text-left"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-semibold">NFC Taps</span>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border"
                      style={{ borderColor: ui.borderStrong }}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-4 text-[36px] font-bold leading-none tracking-tight tabular-nums">
                    {totalTaps.toLocaleString("en-IN")}
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: ui.muted }}>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
                      style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                    >
                      Contactless
                    </span>
                    <span>Phone tap triggers</span>
                  </div>
                </button>

                {/* WHITE CARD 4 */}
                <button
                  type="button"
                  onClick={() => setSection("inbox")}
                  className="card-interactive cursor-pointer rounded-[24px] border p-5.5 text-left"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13.5px] font-semibold">Average Rating</span>
                    <span
                      className="flex h-9 w-9 items-center justify-center rounded-full border"
                      style={{ borderColor: ui.borderStrong }}
                    >
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline gap-2 text-[36px] font-bold leading-none tracking-tight tabular-nums">
                    {avgRating}
                    <Star className="h-6 w-6 text-amber-500" fill="currentColor" />
                  </div>
                  <div className="mt-4 flex items-center gap-2 text-xs" style={{ color: ui.muted }}>
                    <span
                      className="rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold"
                      style={{
                        backgroundColor: unresolvedLow.length > 0 ? ui.amberSoft : ui.accentSoft,
                        color: unresolvedLow.length > 0 ? ui.amber : ui.accent,
                      }}
                    >
                      {unresolvedLow.length > 0
                        ? `${unresolvedLow.length} Private Alert`
                        : `${reviews.length} Reviews`}
                    </span>
                    <span>View inbox</span>
                  </div>
                </button>
              </div>

              {/* Donezo Middle Bento Row: Pill Column Analytics + Active Stand Control + Satisfaction Gauge */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                {/* 5-Star Pill Column Distribution (Donezo Rounded Pill Bars) */}
                <div
                  className="rounded-[24px] border p-5.5 lg:col-span-5"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[15px] font-bold">Rating Analytics</h2>
                      <p className="text-xs" style={{ color: ui.muted }}>
                        5★ to 1★ customer sentiment breakdown
                      </p>
                    </div>
                    <span
                      className="rounded-full px-2.5 py-1 text-[11px] font-bold"
                      style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                    >
                      {happyPct}% Positive
                    </span>
                  </div>

                  {/* Donezo Vertical Rounded Pill Bars */}
                  <div className="mt-6 grid grid-cols-5 items-end gap-3 h-[155px] px-2">
                    {ratingCounts.map((r) => {
                      const barHeight = r.count > 0 ? Math.max(26, Math.round((r.pct / 100) * 130)) : 32;
                      const isPositive = r.stars >= 4;
                      return (
                        <div key={r.stars} className="flex flex-col items-center gap-2">
                          <span className="font-mono text-[11px] font-bold" style={{ color: ui.muted }}>
                            {r.count}
                          </span>
                          <div
                            className={`w-full max-w-[42px] rounded-full transition-all ${
                              r.count === 0 ? "bento-hatch border" : ""
                            }`}
                            style={{
                              height: `${barHeight}px`,
                              borderColor: r.count === 0 ? ui.borderStrong : "transparent",
                              backgroundColor:
                                r.count === 0
                                  ? undefined
                                  : isPositive
                                    ? r.stars === 5
                                      ? "#146c43"
                                      : "#3ca370"
                                    : "#f59e0b",
                            }}
                          />
                          <span className="text-xs font-bold">{r.stars}★</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Active Stands Quick Switcher */}
                <div
                  className="rounded-[24px] border p-5.5 flex flex-col justify-between lg:col-span-4"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-[15px] font-bold">Your Smart Stands</h2>
                      <button
                        type="button"
                        onClick={() => setSection("stands")}
                        className="cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold"
                        style={{ borderColor: ui.borderStrong }}
                      >
                        Manage
                      </button>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {products.slice(0, 3).map((p) => {
                        const onReview = (p.destination_url || "").includes(
                          `/r/${p.qr_short_code}`
                        );
                        return (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-2xl border p-3"
                            style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-xs font-bold">
                                  {p.product_code}
                                </span>
                                <span className="truncate text-xs font-semibold">{p.name}</span>
                              </div>
                              <div className="mt-0.5 truncate text-[11px]" style={{ color: ui.muted }}>
                                {onReview
                                  ? "Mode: Smart Google Review"
                                  : p.destination_url || "No link set"}
                              </div>
                            </div>
                            <span
                              className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold"
                              style={{
                                backgroundColor:
                                  p.status === "active" ? ui.accentSoft : ui.amberSoft,
                                color: p.status === "active" ? ui.accent : ui.amber,
                              }}
                            >
                              {p.status === "active" ? "Live" : "Paused"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSection("stands")}
                    className="bento-hero mt-4 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-semibold text-white"
                  >
                    Switch Destination Mode →
                  </button>
                </div>

                {/* Recent Feedback Feed */}
                <div
                  className="rounded-[24px] border p-5.5 flex flex-col justify-between lg:col-span-3"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h2 className="text-[15px] font-bold">Latest Feedback</h2>
                      <button
                        type="button"
                        onClick={() => setSection("inbox")}
                        className="cursor-pointer text-xs font-semibold"
                        style={{ color: ui.accent }}
                      >
                        All →
                      </button>
                    </div>

                    {reviews.length === 0 ? (
                      <div
                        className="mt-6 rounded-2xl border border-dashed p-6 text-center text-xs"
                        style={{ borderColor: ui.borderStrong, color: ui.muted }}
                      >
                        Customer ratings will appear here as soon as visitors scan your stand.
                      </div>
                    ) : (
                      <div className="mt-4 space-y-2.5">
                        {reviews.slice(0, 3).map((r) => (
                          <div
                            key={r.id}
                            className="rounded-2xl border p-3 text-xs"
                            style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold">{r.rating}.0 ★</span>
                              <span
                                className="text-[10px] font-semibold"
                                style={{
                                  color: r.routed_to === "google" ? ui.accent : ui.amber,
                                }}
                              >
                                {r.routed_to === "google" ? "Google" : "Private"}
                              </span>
                            </div>
                            <p className="mt-1 line-clamp-2 text-[11px]" style={{ color: ui.muted }}>
                              {r.review_text || (r.tags || []).join(", ") || "Star rating submitted"}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
           * SECTION 2: STANDS & FULL LINK CONTROLS
           * ============================================================ */}
          {section === "stands" && (
            <div className="space-y-4 animate-login-enter">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">
                    Stands &amp; Destination Control
                  </h1>
                  <p className="mt-0.5 text-sm" style={{ color: ui.muted }}>
                    Switch any stand between your Google Review Studio and any direct link instantly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSection("google_reviews")}
                  className="bento-hero inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4.5 text-xs font-semibold text-white"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Configure Google Review →
                </button>
              </div>

              {products.map((p) => {
                const helperUrl = `${cleanBase}/r/${p.qr_short_code}`;
                const qrPublicLink = `${cleanBase}/q/${p.qr_short_code}`;
                const nfcPublicLink = `${cleanBase}/n/${p.nfc_short_code}`;
                const usingHelper = (p.destination_url || "").includes(`/r/${p.qr_short_code}`);
                const isPaused = p.status !== "active";

                return (
                  <div
                    key={p.id}
                    className="rounded-[24px] border p-5.5 space-y-5 shadow-xs"
                    style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold"
                            style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                          >
                            {p.product_code}
                          </span>

                          {editingNameId === p.id ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                value={nameDrafts[p.id] ?? ""}
                                onChange={(e) =>
                                  setNameDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                className="h-8 rounded-lg border px-2.5 text-xs font-medium focus:outline-none"
                                style={{
                                  backgroundColor: ui.surfaceAlt,
                                  borderColor: ui.borderStrong,
                                  color: ui.text,
                                }}
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveCardLabel(p)}
                                className="bento-hero h-8 cursor-pointer rounded-full px-3 text-xs font-semibold text-white"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingNameId(null)}
                                className="h-8 cursor-pointer rounded-full border px-2.5 text-xs"
                                style={{ borderColor: ui.border }}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <h2 className="text-lg font-bold">{p.name}</h2>
                              <button
                                type="button"
                                onClick={() => setEditingNameId(p.id)}
                                title="Rename stand"
                                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md opacity-60 hover:opacity-100"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}

                          <span
                            className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                            style={{
                              backgroundColor: isPaused ? ui.amberSoft : ui.accentSoft,
                              color: isPaused ? ui.amber : ui.accent,
                            }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full bg-current" />
                            {isPaused ? "Paused" : "Live"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs" style={{ color: ui.muted }}>
                          <span className="inline-flex items-center gap-1">
                            <QrCode className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                            {p.qr_scan_count} QR scans
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Nfc className="h-3.5 w-3.5 text-blue-600" />
                            {p.nfc_tap_count} NFC taps
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                            <Lock className="h-3 w-3" /> Hardware ID locked ({p.nfc_short_code})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            downloadSingleQrPng({
                              product_code: p.product_code,
                              name: p.name,
                              qr_link: qrPublicLink,
                            })
                          }
                          className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        >
                          <Download className="h-3.5 w-3.5" /> QR PNG
                        </button>

                        <button
                          type="button"
                          onClick={() => copyText(`qr-${p.id}`, qrPublicLink, "Stand link copied!")}
                          className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        >
                          {copiedId === `qr-${p.id}` ? (
                            <Check className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          Copy Link
                        </button>

                        <button
                          type="button"
                          disabled={togglingStatusId === p.id}
                          onClick={() => handleToggleCardStatus(p)}
                          className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: isPaused ? ui.accent : ui.muted,
                          }}
                        >
                          {isPaused ? (
                            <>
                              <PlayCircle className="h-3.5 w-3.5" /> Resume
                            </>
                          ) : (
                            <>
                              <PauseCircle className="h-3.5 w-3.5" /> Pause
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Three Connected Modes: Google Review | Multi-Link Hub | Direct URL */}
                    {(() => {
                      const usingHub = (p.destination_url || "").includes("/h/");
                      const cardHub = hubs.find(
                        (h) =>
                          (p.destination_url || "")
                            .toLowerCase()
                            .includes(`/h/${h.slug.toLowerCase()}`) ||
                          h.slug.toLowerCase().startsWith(p.product_code.toLowerCase())
                      );
                      const hubUrl = cardHub ? `${cleanBase}/h/${cardHub.slug}` : null;

                      return (
                        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
                          {/* MODE A: SMART GOOGLE REVIEW */}
                          <div
                            className="flex flex-col justify-between rounded-2xl border p-4"
                            style={{
                              backgroundColor: usingHelper ? ui.accentSoft : ui.surfaceAlt,
                              borderColor: usingHelper ? ui.accent : ui.border,
                            }}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold">
                                  Mode A · Google Review Only
                                </span>
                                {usingHelper && (
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                                    style={{ backgroundColor: ui.accent }}
                                  >
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                                Opens Smart Review Page directly (1–3★ private · 4–5★ AI draft + Google).
                              </p>
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              {!usingHelper && (
                                <button
                                  type="button"
                                  disabled={savingLinkId === p.id}
                                  onClick={() => handleSaveLink(p, helperUrl)}
                                  className="bento-hero inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white"
                                >
                                  Activate
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setStudioProductId(p.id);
                                  setSection("google_reviews");
                                }}
                                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                                style={{ backgroundColor: ui.surface, borderColor: ui.borderStrong }}
                              >
                                Review Setup →
                              </button>
                            </div>
                          </div>

                          {/* MODE B: SMART MULTI-LINK HUB (auto-routes Google Review -> /r/...) */}
                          <div
                            className="flex flex-col justify-between rounded-2xl border p-4"
                            style={{
                              backgroundColor: usingHub ? ui.accentSoft : ui.surfaceAlt,
                              borderColor: usingHub ? ui.accent : ui.border,
                            }}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold">
                                  Mode B · Multi-Link Hub
                                </span>
                                {usingHub && (
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                                    style={{ backgroundColor: ui.accent }}
                                  >
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                                All links on 1 luxury page (Google Review auto-opens Smart Review Dashboard first + Insta + WA + UPI).
                              </p>
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-2">
                              {!usingHub && hubUrl && (
                                <button
                                  type="button"
                                  disabled={savingLinkId === p.id}
                                  onClick={() => handleSaveLink(p, hubUrl)}
                                  className="bento-hero inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white"
                                >
                                  Activate Hub
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setStudioProductId(p.id);
                                  setSection("smart_hub");
                                }}
                                className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                                style={{ backgroundColor: ui.surface, borderColor: ui.borderStrong }}
                              >
                                {cardHub ? "Edit Multi-Link Hub →" : "Build Multi-Link Hub →"}
                              </button>
                            </div>
                          </div>

                          {/* MODE C: DIRECT SINGLE URL */}
                          <div
                            className="flex flex-col justify-between rounded-2xl border p-4"
                            style={{
                              backgroundColor:
                                !usingHelper && !usingHub && p.destination_url
                                  ? ui.accentSoft
                                  : ui.surfaceAlt,
                              borderColor:
                                !usingHelper && !usingHub && p.destination_url
                                  ? ui.accent
                                  : ui.border,
                            }}
                          >
                            <div>
                              <div className="flex items-center justify-between">
                                <span className="text-xs font-bold">
                                  Mode C · Direct Website / Social
                                </span>
                                {!usingHelper && !usingHub && p.destination_url && (
                                  <span
                                    className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                                    style={{ backgroundColor: ui.accent }}
                                  >
                                    ACTIVE
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                                Redirect straight to Instagram, WhatsApp, YouTube, or your Website.
                              </p>
                            </div>

                            <div className="mt-3.5 flex gap-2">
                              <input
                                value={usingHelper || usingHub ? "" : linkDrafts[p.id] ?? ""}
                                onChange={(e) =>
                                  setLinkDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                                }
                                placeholder="https://instagram.com/yourshop"
                                className="h-9 min-w-0 flex-1 rounded-full border px-3.5 font-mono text-xs focus:outline-none"
                                style={{
                                  backgroundColor: ui.surface,
                                  borderColor: ui.borderStrong,
                                  color: ui.text,
                                }}
                              />
                              <button
                                type="button"
                                disabled={
                                  savingLinkId === p.id ||
                                  !(linkDrafts[p.id] || "").trim() ||
                                  (linkDrafts[p.id] || "").includes(`/r/${p.qr_short_code}`) ||
                                  (linkDrafts[p.id] || "").includes("/h/")
                                }
                                onClick={() => handleSaveLink(p)}
                                className="bento-hero inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3.5 text-xs font-semibold text-white disabled:opacity-45"
                              >
                                <Save className="h-3.5 w-3.5" /> Save
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <div
                      className="flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs"
                      style={{ borderColor: ui.border, color: ui.muted }}
                    >
                      <span className="truncate font-mono">
                        Active target: <strong style={{ color: ui.text }}>{p.destination_url || "Not set"}</strong>
                      </span>
                      <div className="flex items-center gap-4">
                        <a
                          href={qrPublicLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-semibold hover:underline"
                          style={{ color: ui.accent }}
                        >
                          Test Live Redirect <ExternalLink className="h-3 w-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => copyText(`nfc-${p.id}`, nfcPublicLink, "NFC URL copied!")}
                          className="cursor-pointer font-medium hover:underline"
                        >
                          Copy NFC Link
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ============================================================
           * SECTION 2B: DEDICATED MULTI-LINK HUB BUILDER FOR OWNERS
           * ============================================================ */}
          {section === "smart_hub" && studioProduct && (
            <div className="space-y-5 animate-login-enter">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">
                    Multi-Link Hub Builder
                  </h1>
                  <p className="mt-0.5 text-sm" style={{ color: ui.muted }}>
                    Combine Google Review, Instagram, WhatsApp, UPI &amp; Website on one luxury mobile page — Google Review automatically opens your Smart Review Dashboard first!
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {products.length > 1 && (
                    <select
                      value={studioProduct.id}
                      onChange={(e) => setStudioProductId(e.target.value)}
                      className="h-9.5 rounded-full border px-4 text-xs font-semibold focus:outline-none"
                      style={{
                        backgroundColor: ui.surface,
                        borderColor: ui.borderStrong,
                        color: ui.text,
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.product_code} · {p.name}
                        </option>
                      ))}
                    </select>
                  )}

                  {matchedHub && (
                    <a
                      href={`${cleanBase}/h/${matchedHub.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9.5 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold"
                      style={{
                        backgroundColor: ui.surface,
                        borderColor: ui.borderStrong,
                        color: ui.text,
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" /> Open Live Hub
                    </a>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left 7 Cols: Hub Settings & Links */}
                <div className="space-y-4 lg:col-span-7">
                  <div
                    className="rounded-[24px] border p-6 space-y-4"
                    style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                  >
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Shop / Brand Title *</label>
                        <input
                          value={hubTitle}
                          onChange={(e) => setHubTitle(e.target.value)}
                          placeholder="e.g. Royal Chai Cafe"
                          className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold">Tagline / Timings</label>
                        <input
                          value={hubSubtitle}
                          onChange={(e) => setHubSubtitle(e.target.value)}
                          placeholder="Ambikapur · Open 10 AM – 9 PM"
                          className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {(Object.keys(HUB_THEMES) as HubThemeId[]).map((tid) => {
                        const t = HUB_THEMES[tid];
                        const active = hubTheme === tid;
                        return (
                          <button
                            key={tid}
                            type="button"
                            onClick={() => setHubTheme(tid)}
                            className="flex cursor-pointer items-center gap-2 rounded-xl border p-2.5 text-left text-xs font-semibold transition"
                            style={{
                              backgroundColor: active ? ui.accentSoft : ui.surfaceAlt,
                              borderColor: active ? ui.accent : ui.border,
                            }}
                          >
                            <span
                              className="h-5 w-5 shrink-0 rounded-full border border-black/10"
                              style={{
                                background: `linear-gradient(135deg, ${t.previewBg} 45%, ${t.previewAccent} 100%)`,
                              }}
                            />
                            <span className="truncate">{t.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center justify-between border-t pt-3" style={{ borderColor: ui.border }}>
                      <span className="text-xs font-semibold">Button Layout</span>
                      <div
                        className="inline-flex rounded-full border p-0.5 text-xs font-semibold"
                        style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                      >
                        <button
                          type="button"
                          onClick={() => setHubLayout("list")}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1"
                          style={{
                            backgroundColor: hubLayout === "list" ? ui.accent : "transparent",
                            color: hubLayout === "list" ? "#ffffff" : ui.muted,
                          }}
                        >
                          <List className="h-3 w-3" /> List
                        </button>
                        <button
                          type="button"
                          onClick={() => setHubLayout("bento")}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1"
                          style={{
                            backgroundColor: hubLayout === "bento" ? ui.accent : "transparent",
                            color: hubLayout === "bento" ? "#ffffff" : ui.muted,
                          }}
                        >
                          <LayoutGrid className="h-3 w-3" /> Bento
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Hub Links List */}
                  <div
                    className="rounded-[24px] border p-6 space-y-3.5"
                    style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                  >
                    <div className="flex flex-wrap gap-1.5">
                      {HUB_LINK_TYPES.map((m) => (
                        <button
                          key={m.type}
                          type="button"
                          onClick={() =>
                            setHubLinks((prev) => [
                              ...prev,
                              {
                                id: `hl-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                                type: m.type,
                                label: m.defaultLabel,
                                subtitle: m.defaultSubtitle,
                                url:
                                  m.type === "google_review"
                                    ? `${cleanBase}/r/${studioProduct.qr_short_code}`
                                    : "",
                                highlight: m.type === "google_review",
                              },
                            ])
                          }
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition"
                          style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                        >
                          <Plus className="h-3 w-3" style={{ color: ui.accent }} /> {m.label}
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2.5">
                      {hubLinks.map((lnk) => {
                        const meta = getHubLinkMeta(lnk.type);
                        const isGoogleRev = lnk.type === "google_review";
                        return (
                          <div
                            key={lnk.id}
                            className="rounded-2xl border p-3.5 space-y-2"
                            style={{
                              backgroundColor: lnk.highlight ? ui.accentSoft : ui.surfaceAlt,
                              borderColor: lnk.highlight ? ui.accent : ui.border,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className="flex h-7 w-7 items-center justify-center rounded-lg"
                                  style={{ background: meta.iconBg, color: meta.iconColor }}
                                >
                                  <HubLinkGlyph type={lnk.type} className="h-3.5 w-3.5" />
                                </span>
                                <span className="text-xs font-bold">{meta.label}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHubLinks((prev) =>
                                      prev.map((x) =>
                                        x.id === lnk.id ? { ...x, highlight: !x.highlight } : x
                                      )
                                    )
                                  }
                                  title="Feature at top"
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border text-amber-500"
                                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                                >
                                  <Star
                                    className="h-3.5 w-3.5"
                                    fill={lnk.highlight ? "currentColor" : "none"}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setHubLinks((prev) => prev.filter((x) => x.id !== lnk.id))
                                  }
                                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border text-rose-500"
                                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <input
                                value={lnk.label}
                                onChange={(e) =>
                                  setHubLinks((prev) =>
                                    prev.map((x) =>
                                      x.id === lnk.id ? { ...x, label: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder="Button title"
                                className="h-8.5 rounded-xl border px-3 text-xs focus:outline-none"
                                style={{
                                  backgroundColor: ui.surface,
                                  borderColor: ui.border,
                                  color: ui.text,
                                }}
                              />
                              <input
                                value={lnk.subtitle || ""}
                                onChange={(e) =>
                                  setHubLinks((prev) =>
                                    prev.map((x) =>
                                      x.id === lnk.id ? { ...x, subtitle: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder="Subtitle (optional)"
                                className="h-8.5 rounded-xl border px-3 text-xs focus:outline-none"
                                style={{
                                  backgroundColor: ui.surface,
                                  borderColor: ui.border,
                                  color: ui.text,
                                }}
                              />
                            </div>

                            {isGoogleRev ? (
                              <div
                                className="space-y-2 rounded-xl border p-3 text-[11px]"
                                style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                              >
                                <div>
                                  <label className="mb-1 block font-bold">
                                    Final Google Review Link (opened after 4–5★ AI review copy):
                                  </label>
                                  <input
                                    value={
                                      lnk.google_review_url !== undefined
                                        ? lnk.google_review_url
                                        : studioDraft?.google_review_url || ""
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setHubLinks((prev) =>
                                        prev.map((x) =>
                                          x.id === lnk.id ? { ...x, google_review_url: val } : x
                                        )
                                      );
                                      if (studioDraft) {
                                        setProfileDrafts((prev) => ({
                                          ...prev,
                                          [studioProduct.id]: {
                                            ...studioDraft,
                                            google_review_url: val,
                                          },
                                        }));
                                      }
                                    }}
                                    placeholder="https://g.page/r/.../review  OR  https://search.google.com/local/writereview?placeid=..."
                                    className="h-8.5 w-full rounded-xl border px-3 font-mono text-[11px] focus:outline-none"
                                    style={{
                                      backgroundColor: ui.surfaceAlt,
                                      borderColor: ui.borderStrong,
                                      color: ui.text,
                                    }}
                                  />
                                </div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span style={{ color: ui.muted }}>
                                    Step 1: Opens{" "}
                                    <code className="font-mono" style={{ color: ui.accent }}>
                                      /r/{studioProduct.qr_short_code}
                                    </code>{" "}
                                    first → Step 2: 4–5★ opens Google link above!
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => setSection("google_reviews")}
                                    className="cursor-pointer font-bold hover:underline"
                                    style={{ color: ui.accent }}
                                  >
                                    AI Category &amp; Keywords →
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <input
                                value={lnk.url}
                                onChange={(e) =>
                                  setHubLinks((prev) =>
                                    prev.map((x) =>
                                      x.id === lnk.id ? { ...x, url: e.target.value } : x
                                    )
                                  )
                                }
                                placeholder={meta.placeholder}
                                className="h-8.5 w-full rounded-xl border px-3 font-mono text-[11px] focus:outline-none"
                                style={{
                                  backgroundColor: ui.surface,
                                  borderColor: ui.border,
                                  color: ui.text,
                                }}
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-2">
                      <button
                        type="button"
                        disabled={savingHub}
                        onClick={() => handleSavePortalHub(false)}
                        className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-5 text-xs font-semibold"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.borderStrong,
                          color: ui.text,
                        }}
                      >
                        Save Hub Only
                      </button>

                      <button
                        type="button"
                        disabled={savingHub}
                        onClick={() => handleSavePortalHub(true)}
                        className="bento-hero inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5.5 text-xs font-semibold text-white"
                      >
                        Save &amp; Activate Hub on {studioProduct.product_code}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Live Mobile Hub Preview */}
                <div className="lg:col-span-5">
                  <div className="lg:sticky lg:top-24 space-y-2.5">
                    <div className="flex items-center justify-between px-1 text-xs font-bold">
                      <span className="inline-flex items-center gap-1.5">
                        <Smartphone className="h-4 w-4" style={{ color: ui.accent }} />
                        Live Customer Preview
                      </span>
                    </div>
                    <div className="mx-auto w-full max-w-[336px] rounded-[42px] border-[7px] border-[#18191d] bg-[#121317] p-[3px] shadow-2xl">
                      <div className="h-[580px] overflow-y-auto rounded-[34px]">
                        <HubView
                          preview
                          hub={{
                            title: hubTitle || account.displayName,
                            subtitle: hubSubtitle,
                            badge_text: hubBadge,
                            logo_url: null,
                            theme: hubTheme,
                            layout_style: hubLayout,
                            links: hubLinks,
                            footer_text: "Powered by TapSync",
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
           * SECTION 3: DEDICATED GOOGLE REVIEW STUDIO PAGE
           * ============================================================ */}
          {section === "google_reviews" && studioProduct && studioDraft && (
            <div className="space-y-5 animate-login-enter">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">
                    Google Review Studio
                  </h1>
                  <p className="mt-0.5 text-sm" style={{ color: ui.muted }}>
                    Customize your shop details, direct Google Review link, and preview live customer review drafts.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {products.length > 1 && (
                    <select
                      value={studioProduct.id}
                      onChange={(e) => setStudioProductId(e.target.value)}
                      className="h-9.5 rounded-full border px-4 text-xs font-semibold focus:outline-none"
                      style={{
                        backgroundColor: ui.surface,
                        borderColor: ui.borderStrong,
                        color: ui.text,
                      }}
                    >
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.product_code} · {p.name}
                        </option>
                      ))}
                    </select>
                  )}

                  <a
                    href={`${cleanBase}/r/${studioProduct.qr_short_code}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9.5 items-center gap-1.5 rounded-full border px-4 text-xs font-semibold"
                    style={{
                      backgroundColor: ui.surface,
                      borderColor: ui.borderStrong,
                      color: ui.text,
                    }}
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> Preview Customer Page
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left 7 cols: Form */}
                <div
                  className="space-y-4 rounded-[24px] border p-6 lg:col-span-7"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 border-b pb-3.5"
                    style={{ borderColor: ui.border }}
                  >
                    <div>
                      <div className="text-sm font-bold">
                        {studioProduct.product_code} · {studioProduct.name}
                      </div>
                      <div className="text-xs" style={{ color: ui.muted }}>
                        {studioUsingHelper
                          ? "Google Review Helper is currently LIVE on this stand."
                          : "Stand is currently on a direct link — click Save & Activate to switch."}
                      </div>
                    </div>
                    <span
                      className="rounded-full px-3 py-1 text-[10.5px] font-bold"
                      style={{
                        backgroundColor: studioUsingHelper ? ui.accentSoft : ui.amberSoft,
                        color: studioUsingHelper ? ui.accent : ui.amber,
                      }}
                    >
                      {studioUsingHelper ? "Active on Stand" : "Custom URL Active"}
                    </span>
                  </div>

                  {/* Website Auto-Fill */}
                  <div
                    className="rounded-2xl border p-3.5 space-y-2"
                    style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                  >
                    <label className="flex items-center gap-1.5 text-xs font-bold">
                      <Globe className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                      Auto-Fill from Shop Website (Optional)
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        value={studioDraft.website_url || ""}
                        onChange={(e) =>
                          setProfileDrafts((prev) => ({
                            ...prev,
                            [studioProduct.id]: { ...studioDraft, website_url: e.target.value },
                          }))
                        }
                        placeholder="https://yourbusiness.com"
                        className="h-9.5 flex-1 rounded-full border px-3.5 font-mono text-xs focus:outline-none"
                        style={{
                          backgroundColor: ui.surface,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      />
                      <button
                        type="button"
                        disabled={
                          autofillId === studioProduct.id ||
                          !(studioDraft.website_url || "").trim()
                        }
                        onClick={async () => {
                          setAutofillId(studioProduct.id);
                          try {
                            const res = await analyzeWebsiteForReviewAction({
                              url: studioDraft.website_url || "",
                              productId: studioProduct.id,
                              draftGeminiKey: geminiDrafts[studioProduct.id] || undefined,
                              asAdmin: false,
                            });
                            if (res.error || !res.result) {
                              toast.error(res.error || "Could not read website.");
                              return;
                            }
                            setProfileDrafts((prev) => ({
                              ...prev,
                              [studioProduct.id]: {
                                ...studioDraft,
                                website_url: res.result!.website_url,
                                business_name:
                                  res.result!.business_name || studioDraft.business_name,
                                category: res.result!.category,
                                highlights: res.result!.highlights,
                                about_business:
                                  res.result!.about_business || studioDraft.about_business,
                              },
                            }));
                            toast.success("Auto-filled from website!");
                          } finally {
                            setAutofillId(null);
                          }
                        }}
                        className="bento-hero inline-flex h-9.5 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white disabled:opacity-45"
                      >
                        {autofillId === studioProduct.id ? "Scanning…" : "Auto-Fill"}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Shop / Business Name *</label>
                      <input
                        value={studioDraft.business_name}
                        onChange={(e) =>
                          setProfileDrafts((prev) => ({
                            ...prev,
                            [studioProduct.id]: { ...studioDraft, business_name: e.target.value },
                          }))
                        }
                        className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Business Category</label>
                      <select
                        value={studioDraft.category}
                        onChange={(e) => {
                          const cat = BUSINESS_CATEGORIES.find((c) => c.id === e.target.value);
                          setProfileDrafts((prev) => ({
                            ...prev,
                            [studioProduct.id]: {
                              ...studioDraft,
                              category: e.target.value,
                              highlights: cat ? cat.defaultHighlights : studioDraft.highlights,
                            },
                          }));
                        }}
                        className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      >
                        {BUSINESS_CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold">
                        Direct Google Review Link (for 4–5★ button)
                      </label>
                      <input
                        value={studioDraft.google_review_url || ""}
                        onChange={(e) =>
                          setProfileDrafts((prev) => ({
                            ...prev,
                            [studioProduct.id]: {
                              ...studioDraft,
                              google_review_url: e.target.value,
                            },
                          }))
                        }
                        placeholder="https://g.page/r/.../review"
                        className="h-10 w-full rounded-xl border px-3 font-mono text-[11px] focus:outline-none"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Default Language</label>
                      <select
                        value={studioDraft.language}
                        onChange={(e) => {
                          const lang = e.target.value as ReviewLanguage;
                          setPreviewLang(lang);
                          setProfileDrafts((prev) => ({
                            ...prev,
                            [studioProduct.id]: { ...studioDraft, language: lang },
                          }));
                        }}
                        className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      >
                        <option value="english">English</option>
                        <option value="hinglish">Hinglish</option>
                        <option value="hindi">Hindi</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      Keywords &amp; Highlights (comma-separated chips)
                    </label>
                    <input
                      value={studioDraft.highlights.join(", ")}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [studioProduct.id]: {
                            ...studioDraft,
                            highlights: e.target.value
                              .split(",")
                              .map((s) => s.replace(/^\s+/, "")),
                          },
                        }))
                      }
                      placeholder="genuine parts, fast repair, honest pricing"
                      className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                      style={{
                        backgroundColor: ui.surfaceAlt,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold">
                      About Your Business (1–2 lines for authentic reviews)
                    </label>
                    <textarea
                      rows={2}
                      maxLength={500}
                      value={studioDraft.about_business || ""}
                      onChange={(e) =>
                        setProfileDrafts((prev) => ({
                          ...prev,
                          [studioProduct.id]: {
                            ...studioDraft,
                            about_business: e.target.value,
                          },
                        }))
                      }
                      placeholder="e.g. Laptop, custom PC & CCTV shop known for genuine components, fast service & fair rates."
                      className="w-full rounded-xl border p-3 text-xs focus:outline-none"
                      style={{
                        backgroundColor: ui.surfaceAlt,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                  </div>

                  {/* BYOK Gemini Key */}
                  <div
                    className="rounded-2xl border p-3.5 space-y-2"
                    style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-bold">
                        Own Gemini API Key (Optional · Dedicated to Your Shop)
                      </label>
                      {studioDraft.has_gemini_key && (
                        <span
                          className="inline-flex items-center gap-2 font-mono text-[11px]"
                          style={{ color: ui.accent }}
                        >
                          Saved {studioDraft.gemini_key_hint}
                          <button
                            type="button"
                            onClick={() => handleSaveProfile(studioProduct, false, true)}
                            className="cursor-pointer text-rose-500 underline"
                          >
                            Remove
                          </button>
                        </span>
                      )}
                    </div>
                    <input
                      type="password"
                      name="gemini-api-key"
                      autoComplete="new-password"
                      value={geminiDrafts[studioProduct.id] || ""}
                      onChange={(e) =>
                        setGeminiDrafts((prev) => ({
                          ...prev,
                          [studioProduct.id]: e.target.value,
                        }))
                      }
                      placeholder={
                        studioDraft.has_gemini_key
                          ? "Paste new key to replace…"
                          : "AIzaSy… (free at aistudio.google.com/apikey — or leave blank)"
                      }
                      className="h-9.5 w-full rounded-xl border px-3 font-mono text-xs focus:outline-none"
                      style={{
                        backgroundColor: ui.surface,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={savingProfileId === studioProduct.id}
                      onClick={() => handleSaveProfile(studioProduct, false)}
                      className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border px-5 text-xs font-semibold"
                      style={{
                        backgroundColor: ui.surfaceAlt,
                        borderColor: ui.borderStrong,
                        color: ui.text,
                      }}
                    >
                      Save Only
                    </button>

                    <button
                      type="button"
                      disabled={savingProfileId === studioProduct.id}
                      onClick={() => handleSaveProfile(studioProduct, true)}
                      className="bento-hero inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5.5 text-xs font-semibold text-white"
                    >
                      Save &amp; Activate on {studioProduct.product_code}
                    </button>
                  </div>
                </div>

                {/* Right 5 cols: Live Draft Tester */}
                <div className="space-y-4 lg:col-span-5">
                  <div
                    className="rounded-[24px] border p-5.5 space-y-4"
                    style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">Live Review Simulator</span>
                      <div
                        className="inline-flex rounded-full border p-0.5 text-[10.5px] font-semibold"
                        style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                      >
                        {(["english", "hinglish", "hindi"] as ReviewLanguage[]).map((l) => (
                          <button
                            key={l}
                            type="button"
                            onClick={() => setPreviewLang(l)}
                            className="cursor-pointer rounded-full px-2.5 py-1 capitalize"
                            style={{
                              backgroundColor: previewLang === l ? ui.accent : "transparent",
                              color: previewLang === l ? "#ffffff" : ui.muted,
                            }}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div
                      className="rounded-2xl border p-4 space-y-3"
                      style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-bold">
                            {studioDraft.business_name || account.displayName}
                          </div>
                          <div className="text-[11px]" style={{ color: ui.muted }}>
                            {getCategoryMeta(studioDraft.category).label}
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star key={n} className="h-3.5 w-3.5" fill="currentColor" />
                          ))}
                        </div>
                      </div>

                      <p className="text-xs leading-relaxed">{sampleReviewText}</p>

                      <button
                        type="button"
                        onClick={() => setPreviewNonce((n) => n + 1)}
                        className="inline-flex h-8.5 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold"
                        style={{ backgroundColor: ui.surface, borderColor: ui.borderStrong }}
                      >
                        <RefreshCw className="h-3 w-3" /> Generate Another Sample
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================
           * SECTION 4: FEEDBACK INBOX
           * ============================================================ */}
          {section === "inbox" && (
            <div className="space-y-4 animate-login-enter">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-[26px] font-bold tracking-tight">
                    Feedback Inbox
                  </h1>
                  <p className="mt-0.5 text-sm" style={{ color: ui.muted }}>
                    1–3★ notes stay private here so you can resolve issues directly with customers.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={exportReviewsCsv}
                  className="inline-flex h-9.5 cursor-pointer items-center gap-1.5 rounded-full border px-4 text-xs font-semibold"
                  style={{
                    backgroundColor: ui.surface,
                    borderColor: ui.borderStrong,
                    color: ui.text,
                  }}
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: "all", label: `All (${reviews.length})` },
                  { id: "low", label: `1–3★ Private (${lowReviews.length})` },
                  { id: "unresolved", label: `Needs Action (${unresolvedLow.length})` },
                  { id: "high", label: `4–5★ Google (${highReviews.length})` },
                ].map((f) => {
                  const active = ratingFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        setRatingFilter(f.id as "all" | "low" | "high" | "unresolved")
                      }
                      className="cursor-pointer rounded-full border px-4 py-1.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor: active ? ui.accent : ui.surface,
                        borderColor: active ? ui.accent : ui.border,
                        color: active ? "#ffffff" : ui.muted,
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {filteredReviews.length === 0 ? (
                <div
                  className="rounded-[24px] border border-dashed py-16 text-center text-xs"
                  style={{
                    backgroundColor: ui.surface,
                    borderColor: ui.borderStrong,
                    color: ui.muted,
                  }}
                >
                  No matching feedback entries yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredReviews.map((r) => {
                    const prod = products.find((p) => p.id === r.product_id);
                    const cleanPhone = (r.reviewer_phone || "").replace(/\D/g, "");
                    const waHref =
                      cleanPhone.length >= 10
                        ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}`
                        : null;

                    return (
                      <div
                        key={r.id}
                        className="rounded-[22px] border p-5 space-y-2.5"
                        style={{
                          backgroundColor: ui.surface,
                          borderColor: r.rating <= 3 ? ui.amber : ui.border,
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {prod && (
                              <span
                                className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold"
                                style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                              >
                                {prod.product_code}
                              </span>
                            )}
                            <div className="flex items-center gap-0.5 text-amber-500">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className="h-3.5 w-3.5"
                                  fill={n <= r.rating ? "currentColor" : "transparent"}
                                />
                              ))}
                            </div>
                            <span
                              className="rounded-full px-2.5 py-0.5 text-[10.5px] font-bold"
                              style={{
                                backgroundColor:
                                  r.routed_to === "google" ? ui.accentSoft : ui.amberSoft,
                                color: r.routed_to === "google" ? ui.accent : ui.amber,
                              }}
                            >
                              {r.routed_to === "google" ? "Google Review" : "Private Owner Alert"}
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleResolved(r)}
                              className="inline-flex h-7.5 cursor-pointer items-center gap-1 rounded-full border px-3 text-[11px] font-semibold"
                              style={{
                                backgroundColor:
                                  r.status === "resolved" ? ui.accentSoft : ui.surfaceAlt,
                                borderColor: r.status === "resolved" ? ui.accent : ui.border,
                                color: r.status === "resolved" ? ui.accent : ui.text,
                              }}
                            >
                              <CheckCircle2 className="h-3 w-3" />
                              {r.status === "resolved" ? "Resolved" : "Mark Resolved"}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteReview(r)}
                              className="flex h-7.5 w-7.5 cursor-pointer items-center justify-center rounded-full border text-rose-500"
                              style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {r.tags?.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {r.tags.map((t) => (
                              <span
                                key={t}
                                className="rounded-full border px-2.5 py-0.5 text-[10.5px] font-medium"
                                style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}

                        {r.review_text && (
                          <p className="text-xs leading-relaxed">{r.review_text}</p>
                        )}

                        <div
                          className="flex flex-wrap items-center gap-3 pt-1 text-[11px]"
                          style={{ color: ui.muted }}
                        >
                          {r.reviewer_name && (
                            <span className="font-bold" style={{ color: ui.text }}>
                              {r.reviewer_name}
                            </span>
                          )}
                          {r.reviewer_phone && (
                            <a
                              href={`tel:${r.reviewer_phone}`}
                              className="inline-flex items-center gap-1 font-semibold hover:underline"
                              style={{ color: ui.accent }}
                            >
                              <Phone className="h-3 w-3" /> {r.reviewer_phone}
                            </a>
                          )}
                          {waHref && (
                            <a
                              href={waHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold hover:underline"
                              style={{ color: ui.accent }}
                            >
                              WhatsApp Reply →
                            </a>
                          )}
                          <span>
                            {new Date(r.created_at).toLocaleString("en-IN", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ============================================================
           * SECTION 5: ACCOUNT & PASSWORD CONTROL
           * ============================================================ */}
          {section === "account" && (
            <div className="max-w-xl space-y-4 animate-login-enter">
              <div>
                <h1 className="text-[26px] font-bold tracking-tight">
                  Account &amp; Security
                </h1>
                <p className="mt-0.5 text-sm" style={{ color: ui.muted }}>
                  Update your business display name or change your portal login password.
                </p>
              </div>

              <form
                onSubmit={handleSaveAccount}
                className="space-y-4 rounded-[24px] border p-6"
                style={{ backgroundColor: ui.surface, borderColor: ui.border }}
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: ui.muted }}>
                    Login ID / Username
                  </label>
                  <input
                    disabled
                    value={account.loginId}
                    className="h-10 w-full rounded-xl border px-3 font-mono text-xs opacity-70"
                    style={{
                      backgroundColor: ui.surfaceAlt,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold">
                    Business Display Name
                  </label>
                  <input
                    required
                    value={acctName}
                    onChange={(e) => setAcctName(e.target.value)}
                    className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: ui.surfaceAlt,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />
                </div>

                <div className="border-t pt-4 space-y-3" style={{ borderColor: ui.border }}>
                  <div className="text-xs font-bold">Change Password (Optional)</div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px]" style={{ color: ui.muted }}>
                        Current Password
                      </label>
                      <input
                        type={showPass ? "text" : "password"}
                        value={currPass}
                        onChange={(e) => setCurrPass(e.target.value)}
                        placeholder="Current password"
                        className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: ui.text,
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px]" style={{ color: ui.muted }}>
                        New Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPass ? "text" : "password"}
                          value={newPass}
                          onChange={(e) => setNewPass(e.target.value)}
                          placeholder="Min 4 characters"
                          className="h-10 w-full rounded-xl border pr-9 pl-3 text-xs focus:outline-none"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                            color: ui.text,
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer opacity-70"
                        >
                          {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: ui.muted }}>
                    <ShieldCheck className="h-4 w-4" style={{ color: ui.accent }} />
                    NFC &amp; QR hardware IDs remain locked
                  </span>
                  <button
                    type="submit"
                    disabled={savingAcct}
                    className="bento-hero inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-5.5 text-xs font-semibold text-white disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingAcct ? "Saving…" : "Save Changes"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
