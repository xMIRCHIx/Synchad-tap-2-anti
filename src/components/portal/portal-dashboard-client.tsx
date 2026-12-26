"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  LayoutDashboard,
  Link2,
  Lock,
  LogOut,
  MessageSquareWarning,
  Moon,
  Nfc,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  QrCode,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import {
  analyzeWebsiteForReviewAction,
  portalChangeOwnAccountAction,
  portalDeleteReviewAction,
  portalLogoutAction,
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

type PortalSection = "stands" | "google_reviews" | "inbox" | "account";

export function PortalDashboardClient({
  account: initialAccount,
  products: initialProducts,
  profiles,
  initialReviews,
  baseUrl,
}: {
  account: { loginId: string; displayName: string; accountType: "card" | "customer" };
  products: PortalProduct[];
  profiles: PortalReviewProfile[];
  initialReviews: PortalReviewItem[];
  baseUrl: string;
}) {
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [section, setSection] = React.useState<PortalSection>("stands");
  const [account, setAccount] = React.useState(initialAccount);
  const [products, setProducts] = React.useState<PortalProduct[]>(initialProducts);
  const [reviews, setReviews] = React.useState<PortalReviewItem[]>(initialReviews);

  // Selected card for dedicated Google Reviews Studio
  const [studioProductId, setStudioProductId] = React.useState<string>(
    initialProducts[0]?.id ?? ""
  );
  const [previewLang, setPreviewLang] = React.useState<ReviewLanguage>("english");
  const [previewNonce, setPreviewNonce] = React.useState<number>(1);

  // Inbox filters
  const [ratingFilter, setRatingFilter] = React.useState<"all" | "low" | "high" | "unresolved">("all");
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
      const saved = window.localStorage.getItem("tapsync-portal-theme");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        setMode("dark");
      }
    } catch {
      // Ignore
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-portal-theme", next);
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
  const lowReviews = reviews.filter((r) => r.rating <= 3);
  const unresolvedLow = lowReviews.filter((r) => r.status !== "resolved");
  const highReviews = reviews.filter((r) => r.rating >= 4);
  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
      : "—";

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
        const helperUrl = `${cleanBase}/r/${product.qr_short_code}`;
        await handleSaveLink(product, helperUrl);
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

  // Unified Boutique Palette (Crisp Light & Velvet Dark)
  const ui = isDark
    ? {
        bg: "#0c0e12",
        surface: "#14181f",
        surfaceAlt: "#0f1218",
        border: "#252b36",
        borderStrong: "#363f4f",
        text: "#f5f1ea",
        muted: "#9b948a",
        accent: "#6ec4a7",
        accentSoft: "rgba(110,196,167,0.14)",
        accentInk: "#071812",
        gold: "#e2b86b",
        goldSoft: "rgba(226,184,107,0.14)",
      }
    : {
        bg: "#f5efe4",
        surface: "#fffdfa",
        surfaceAlt: "#faf5ec",
        border: "#e3dacb",
        borderStrong: "#cbbda6",
        text: "#1c1815",
        muted: "#6d6357",
        accent: "#2c5e4f",
        accentSoft: "#e6f0ec",
        accentInk: "#fdfbf7",
        gold: "#a87624",
        goldSoft: "#f8efe0",
      };

  const navItems: {
    id: PortalSection;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: "stands",
      label: "My Stands & Links",
      shortLabel: "Stands",
      icon: Link2,
    },
    {
      id: "google_reviews",
      label: "Google Review Studio",
      shortLabel: "Google Review",
      icon: Sparkles,
    },
    {
      id: "inbox",
      label: "Feedback Inbox",
      shortLabel: "Feedback",
      icon: MessageSquareWarning,
      badge: unresolvedLow.length > 0 ? unresolvedLow.length : undefined,
    },
    {
      id: "account",
      label: "My Account & Security",
      shortLabel: "Account",
      icon: KeyRound,
    },
  ];

  return (
    <div
      className="relative min-h-[100dvh] transition-colors duration-200"
      style={{ backgroundColor: ui.bg, color: ui.text }}
    >
      {/* Subtle Ambient Background Decor */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="animate-aurora-a absolute -top-28 -left-24 h-96 w-96 rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(110,196,167,0.10) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(44,94,79,0.10) 0%, transparent 70%)",
          }}
        />
        <div
          className="animate-aurora-b absolute -right-24 -bottom-28 h-[420px] w-[420px] rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(226,184,107,0.09) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(184,132,47,0.11) 0%, transparent 70%)",
          }}
        />
      </div>

      {/* Top Navigation Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-xl"
        style={{
          backgroundColor: isDark ? "rgba(18, 21, 27, 0.88)" : "rgba(255, 253, 250, 0.90)",
          borderColor: ui.border,
        }}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border shadow-xs"
              style={{
                backgroundColor: ui.accentSoft,
                borderColor: isDark ? "rgba(110,196,167,0.28)" : "rgba(44,94,79,0.2)",
                color: ui.accent,
              }}
            >
              <Nfc className="h-5 w-5" strokeWidth={1.9} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate font-serif text-[17px] font-semibold leading-tight">
                  {account.displayName}
                </span>
                <span
                  className="hidden rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider sm:inline-block"
                  style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                >
                  {account.accountType === "card" ? "Stand Owner" : "Business Suite"}
                </span>
              </div>
              <div className="font-mono text-[11px]" style={{ color: ui.muted }}>
                ID: {account.loginId} · {products.length}{" "}
                {products.length === 1 ? "smart stand" : "smart stands"}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleMode}
              aria-label="Toggle theme"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-95"
              style={{
                backgroundColor: ui.surface,
                borderColor: ui.border,
                color: ui.text,
              }}
            >
              {isDark ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-[#e2b86b]" />
                  <span className="hidden sm:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#2c5e4f]" />
                  <span className="hidden sm:inline">Dark</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition active:scale-95"
              style={{
                backgroundColor: ui.surfaceAlt,
                borderColor: ui.border,
                color: ui.text,
              }}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Dedicated Page Navigation Bar */}
        <div
          className="border-t"
          style={{ borderColor: ui.border }}
        >
          <div className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition"
                  style={{
                    backgroundColor: active ? ui.accent : "transparent",
                    borderColor: active ? ui.accent : "transparent",
                    color: active ? ui.accentInk : ui.muted,
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {item.badge ? (
                    <span
                      className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: active ? "rgba(0,0,0,0.22)" : ui.gold,
                        color: active ? "#ffffff" : isDark ? "#1a1204" : "#fffdfa",
                      }}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
        {/* Executive KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
          >
            <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: ui.muted }}>
              <span>QR Scans</span>
              <QrCode className="h-3.5 w-3.5" style={{ color: ui.accent }} />
            </div>
            <div className="mt-1.5 font-serif text-2xl font-semibold tabular-nums" style={{ color: ui.accent }}>
              {totalScans.toLocaleString("en-IN")}
            </div>
          </div>

          <div
            className="rounded-2xl border p-4"
            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
          >
            <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: ui.muted }}>
              <span>NFC Taps</span>
              <Nfc className="h-3.5 w-3.5 text-[#5b8bc0]" />
            </div>
            <div className="mt-1.5 font-serif text-2xl font-semibold tabular-nums text-[#5b8bc0]">
              {totalTaps.toLocaleString("en-IN")}
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setSection("inbox");
              setRatingFilter("low");
            }}
            className="cursor-pointer rounded-2xl border p-4 text-left transition hover:-translate-y-0.5"
            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
          >
            <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: ui.muted }}>
              <span>Private Alerts (1–3★)</span>
              <MessageSquareWarning className="h-3.5 w-3.5" style={{ color: ui.gold }} />
            </div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="font-serif text-2xl font-semibold tabular-nums" style={{ color: ui.gold }}>
                {lowReviews.length}
              </span>
              {unresolvedLow.length > 0 && (
                <span className="text-[11px] font-medium" style={{ color: ui.muted }}>
                  ({unresolvedLow.length} open)
                </span>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setSection("google_reviews")}
            className="cursor-pointer rounded-2xl border p-4 text-left transition hover:-translate-y-0.5"
            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
          >
            <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: ui.muted }}>
              <span>Average Rating</span>
              <Star className="h-3.5 w-3.5 text-[#d9a036]" fill="currentColor" />
            </div>
            <div className="mt-1.5 flex items-center gap-2 font-serif text-2xl font-semibold tabular-nums">
              {avgRating}
              <span className="font-sans text-[11px] font-normal" style={{ color: ui.muted }}>
                ({reviews.length} total)
              </span>
            </div>
          </button>
        </div>

        {/* ============================================================
         * PAGE 1: MY STANDS & FULL SELF-SERVICE LINK CONTROLS
         * ============================================================ */}
        {section === "stands" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-semibold tracking-tight">
                  My Smart Stands &amp; Destination Control
                </h1>
                <p className="mt-0.5 text-xs" style={{ color: ui.muted }}>
                  Switch any stand between your Google Review Page and any direct URL (Instagram, WhatsApp, Website, Menu) instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSection("google_reviews")}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition"
                style={{
                  backgroundColor: ui.goldSoft,
                  borderColor: isDark ? "rgba(226,184,107,0.3)" : "#e3cfa8",
                  color: ui.gold,
                }}
              >
                <Sparkles className="h-3.5 w-3.5" /> Open Google Review Studio →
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
                  className="rounded-[24px] border p-5 sm:p-6 space-y-5"
                  style={{
                    backgroundColor: ui.surface,
                    borderColor: ui.border,
                    boxShadow: isDark
                      ? "0 16px 40px -24px rgba(0,0,0,0.6)"
                      : "0 14px 36px -24px rgba(42,35,24,0.16)",
                  }}
                >
                  {/* Card Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-lg border px-2.5 py-0.5 font-mono text-xs font-bold"
                          style={{
                            backgroundColor: ui.surfaceAlt,
                            borderColor: ui.border,
                          }}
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
                              placeholder="e.g. Main Billing Counter"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCardLabel(p)}
                              className="h-8 cursor-pointer rounded-lg px-2.5 text-xs font-semibold"
                              style={{ backgroundColor: ui.accent, color: ui.accentInk }}
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingNameId(null)}
                              className="h-8 cursor-pointer rounded-lg border px-2 text-xs"
                              style={{ borderColor: ui.border }}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <h2 className="font-serif text-lg font-semibold">{p.name}</h2>
                            <button
                              type="button"
                              onClick={() => setEditingNameId(p.id)}
                              title="Rename stand label"
                              className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md opacity-60 hover:opacity-100"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                          </div>
                        )}

                        <span
                          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold"
                          style={{
                            backgroundColor: isPaused ? ui.goldSoft : ui.accentSoft,
                            color: isPaused ? ui.gold : ui.accent,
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
                          <Nfc className="h-3.5 w-3.5 text-[#5b8bc0]" />
                          {p.nfc_tap_count} NFC taps
                        </span>
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] opacity-80">
                          <Lock className="h-3 w-3" /> Hardware ID locked ({p.nfc_short_code})
                        </span>
                      </div>
                    </div>

                    {/* Card Utility Actions */}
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
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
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
                        onClick={() => copyText(`qr-${p.id}`, qrPublicLink, "Stand short link copied!")}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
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
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition"
                        style={{
                          backgroundColor: ui.surfaceAlt,
                          borderColor: ui.border,
                          color: isPaused ? ui.accent : ui.muted,
                        }}
                      >
                        {isPaused ? (
                          <>
                            <PlayCircle className="h-3.5 w-3.5" /> Resume Stand
                          </>
                        ) : (
                          <>
                            <PauseCircle className="h-3.5 w-3.5" /> Pause Stand
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Mode Switcher: Google Review Helper vs Direct Custom Link */}
                  <div
                    className="grid grid-cols-1 gap-3 rounded-2xl border p-3.5 sm:grid-cols-2"
                    style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                  >
                    <div
                      className="flex flex-col justify-between rounded-xl border p-3.5 transition"
                      style={{
                        backgroundColor: usingHelper ? ui.surface : "transparent",
                        borderColor: usingHelper ? ui.accent : ui.border,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            <Sparkles className="h-3.5 w-3.5" style={{ color: ui.gold }} />
                            Mode A · Smart Google Review Page
                          </span>
                          {usingHelper && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                            >
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: ui.muted }}>
                          1–3★ ratings stay private in your inbox; 4–5★ visitors get tailored AI Google reviews.
                        </p>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {!usingHelper && (
                          <button
                            type="button"
                            disabled={savingLinkId === p.id}
                            onClick={() => handleSaveLink(p, helperUrl)}
                            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                            style={{ backgroundColor: ui.accent, color: ui.accentInk }}
                          >
                            Activate Review Mode
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setStudioProductId(p.id);
                            setSection("google_reviews");
                          }}
                          className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold"
                          style={{ borderColor: ui.border, backgroundColor: ui.surface }}
                        >
                          Customize Review Page →
                        </button>
                      </div>
                    </div>

                    <div
                      className="flex flex-col justify-between rounded-xl border p-3.5 transition"
                      style={{
                        backgroundColor: !usingHelper ? ui.surface : "transparent",
                        borderColor: !usingHelper ? ui.accent : ui.border,
                      }}
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                            <Globe className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                            Mode B · Direct Custom Link
                          </span>
                          {!usingHelper && p.destination_url && (
                            <span
                              className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
                            >
                              ACTIVE
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed" style={{ color: ui.muted }}>
                          Send taps &amp; scans straight to Instagram, WhatsApp, YouTube, Menu, or your Website.
                        </p>
                      </div>

                      <div className="mt-3 flex gap-1.5">
                        <input
                          value={usingHelper ? "" : linkDrafts[p.id] ?? ""}
                          onChange={(e) =>
                            setLinkDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          placeholder="https://instagram.com/yourshop or website"
                          className="h-8 min-w-0 flex-1 rounded-lg border px-2.5 font-mono text-[11px] focus:outline-none"
                          style={{
                            backgroundColor: ui.surface,
                            borderColor: ui.borderStrong,
                            color: ui.text,
                          }}
                        />
                        <button
                          type="button"
                          disabled={savingLinkId === p.id || !(linkDrafts[p.id] || "").trim() || (linkDrafts[p.id] || "").includes(`/r/${p.qr_short_code}`)}
                          onClick={() => handleSaveLink(p)}
                          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-lg px-3 text-xs font-semibold disabled:opacity-45"
                          style={{ backgroundColor: ui.accent, color: ui.accentInk }}
                        >
                          <Save className="h-3 w-3" /> Set URL
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Live Hardware Endpoints */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{ color: ui.muted }}>
                    <span className="truncate font-mono">
                      Current destination:{" "}
                      <strong style={{ color: ui.text }}>
                        {p.destination_url || "Not set yet"}
                      </strong>
                    </span>
                    <div className="flex items-center gap-3">
                      <a
                        href={qrPublicLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold hover:underline"
                        style={{ color: ui.accent }}
                      >
                        Test Live Stand <ExternalLink className="h-3 w-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => copyText(`nfc-${p.id}`, nfcPublicLink, "NFC URL copied!")}
                        className="cursor-pointer hover:underline"
                      >
                        Copy NFC URL
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================
         * PAGE 2: DEDICATED GOOGLE REVIEW STUDIO (SEPARATE PAGE)
         * ============================================================ */}
        {section === "google_reviews" && studioProduct && studioDraft && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div
                  className="mb-1.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.13em]"
                  style={{ backgroundColor: ui.goldSoft, color: ui.gold }}
                >
                  <Sparkles className="h-3 w-3" /> Dedicated Google Review Control
                </div>
                <h1 className="font-serif text-2xl font-semibold tracking-tight">
                  Google Review Studio
                </h1>
                <p className="mt-0.5 text-xs" style={{ color: ui.muted }}>
                  Train your review assistant around your exact shop, set your Google Review link, and preview what customers see.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {products.length > 1 && (
                  <select
                    value={studioProduct.id}
                    onChange={(e) => setStudioProductId(e.target.value)}
                    className="h-9 rounded-xl border px-3 text-xs font-semibold focus:outline-none"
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
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold"
                  style={{
                    backgroundColor: ui.surface,
                    borderColor: ui.border,
                    color: ui.text,
                  }}
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Open Live Review Page
                </a>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 7 Cols: Business Profile & AI Controls */}
              <div
                className="space-y-4 rounded-[24px] border p-5 sm:p-6 lg:col-span-7"
                style={{ backgroundColor: ui.surface, borderColor: ui.border }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3.5" style={{ borderColor: ui.border }}>
                  <div>
                    <div className="text-sm font-semibold">
                      {studioProduct.product_code} · {studioProduct.name}
                    </div>
                    <div className="text-[11px]" style={{ color: ui.muted }}>
                      {studioUsingHelper
                        ? "Smart Review Page is currently ACTIVE on this stand."
                        : "Stand is currently pointing to a custom URL. Click 'Save & Activate' below to switch."}
                    </div>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                    style={{
                      backgroundColor: studioUsingHelper ? ui.accentSoft : ui.goldSoft,
                      color: studioUsingHelper ? ui.accent : ui.gold,
                    }}
                  >
                    {studioUsingHelper ? "Active on Stand" : "Stand on Custom Link"}
                  </span>
                </div>

                {/* Optional Website Auto-Fill */}
                <div
                  className="rounded-2xl border p-3.5 space-y-2"
                  style={{
                    backgroundColor: ui.surfaceAlt,
                    borderColor: ui.border,
                  }}
                >
                  <label className="flex items-center gap-1.5 text-xs font-semibold">
                    <Globe className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                    Auto-Fill from Your Website (Optional)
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
                      className="h-9 flex-1 rounded-xl border px-3 font-mono text-xs focus:outline-none"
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
                          toast.success("Business details auto-filled from website!");
                        } finally {
                          setAutofillId(null);
                        }
                      }}
                      className="inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold disabled:opacity-45"
                      style={{ backgroundColor: ui.accent, color: ui.accentInk }}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {autofillId === studioProduct.id ? "Scanning…" : "Auto-Fill"}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium">Business / Shop Name *</label>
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
                    <label className="mb-1 block text-xs font-medium">Business Category</label>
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
                    <label className="mb-1 block text-xs font-medium">
                      Direct Google Review URL (opened on 4–5★)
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
                      placeholder="https://g.page/r/.../review or search.google.com/local/writereview?placeid=..."
                      className="h-10 w-full rounded-xl border px-3 font-mono text-[11px] focus:outline-none"
                      style={{
                        backgroundColor: ui.surfaceAlt,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium">Default Language</label>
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
                  <label className="mb-1 block text-xs font-medium">
                    Specialties &amp; Highlights (comma-separated chips shown to customers)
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
                    placeholder="e.g. genuine laptop parts, fast service, honest pricing"
                    className="h-10 w-full rounded-xl border px-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: ui.surfaceAlt,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium">
                    About Your Shop (1–2 lines so AI writes authentic, non-generic reviews)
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
                    placeholder="e.g. Laptop, custom PC & CCTV store in Ambikapur known for genuine parts, quick repairs & transparent rates."
                    className="w-full rounded-xl border p-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: ui.surfaceAlt,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />
                </div>

                {/* Optional BYOK Gemini API Key */}
                <div
                  className="rounded-2xl border p-3.5 space-y-2"
                  style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold">
                      Your Own Gemini API Key (Optional · 100% Dedicated to Your Shop)
                    </label>
                    {studioDraft.has_gemini_key && (
                      <span
                        className="inline-flex items-center gap-2 font-mono text-[11px]"
                        style={{ color: ui.accent }}
                      >
                        Active ({studioDraft.gemini_key_hint || "saved"})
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
                    value={geminiDrafts[studioProduct.id] || ""}
                    onChange={(e) =>
                      setGeminiDrafts((prev) => ({
                        ...prev,
                        [studioProduct.id]: e.target.value,
                      }))
                    }
                    placeholder={
                      studioDraft.has_gemini_key
                        ? "Paste new key to replace existing…"
                        : "AIzaSy… (free at aistudio.google.com/apikey — or leave blank)"
                    }
                    className="h-9 w-full rounded-xl border px-3 font-mono text-xs focus:outline-none"
                    style={{
                      backgroundColor: ui.surface,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />
                  <p className="text-[11px]" style={{ color: ui.muted }}>
                    Stored encrypted server-side only. Never shared with any other business or browser.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={savingProfileId === studioProduct.id}
                    onClick={() => handleSaveProfile(studioProduct, false)}
                    className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition"
                    style={{
                      backgroundColor: ui.surfaceAlt,
                      borderColor: ui.borderStrong,
                      color: ui.text,
                    }}
                  >
                    <Save className="h-3.5 w-3.5" /> Save Settings
                  </button>

                  <button
                    type="button"
                    disabled={savingProfileId === studioProduct.id}
                    onClick={() => handleSaveProfile(studioProduct, true)}
                    className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-bold shadow-md transition hover:opacity-95"
                    style={{ backgroundColor: ui.accent, color: ui.accentInk }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Save &amp; Activate on {studioProduct.product_code}
                  </button>
                </div>
              </div>

              {/* Right 5 Cols: Live Review Draft Simulator + Rating Breakdown */}
              <div className="space-y-4 lg:col-span-5">
                <div
                  className="rounded-[24px] border p-5 space-y-4"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: ui.muted }}>
                      Live Customer Draft Preview
                    </span>
                    <div
                      className="inline-flex rounded-lg border p-0.5 text-[10px] font-semibold"
                      style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                    >
                      {(["english", "hinglish", "hindi"] as ReviewLanguage[]).map((l) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => setPreviewLang(l)}
                          className="cursor-pointer rounded-md px-2 py-0.5 capitalize"
                          style={{
                            backgroundColor: previewLang === l ? ui.accent : "transparent",
                            color: previewLang === l ? ui.accentInk : ui.muted,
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
                        <div className="font-serif text-base font-semibold">
                          {studioDraft.business_name || account.displayName}
                        </div>
                        <div className="text-[11px]" style={{ color: ui.muted }}>
                          {getCategoryMeta(studioDraft.category).label}
                        </div>
                      </div>
                      <div className="flex items-center gap-0.5 text-[#d9a036]">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className="h-3.5 w-3.5" fill="currentColor" />
                        ))}
                      </div>
                    </div>

                    <p className="text-xs leading-relaxed">{sampleReviewText}</p>

                    <div className="flex items-center justify-between pt-1">
                      <button
                        type="button"
                        onClick={() => setPreviewNonce((n) => n + 1)}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-semibold"
                        style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                      >
                        <RefreshCw className="h-3 w-3" /> Test Another Variation
                      </button>
                      <span className="text-[10.5px]" style={{ color: ui.muted }}>
                        {studioDraft.has_gemini_key ? "Gemini AI + Fallback Ready" : "Smart Engine Active"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Star Distribution Card */}
                <div
                  className="rounded-[24px] border p-5 space-y-3"
                  style={{ backgroundColor: ui.surface, borderColor: ui.border }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold">Rating Breakdown</span>
                    <span className="text-xs" style={{ color: ui.muted }}>
                      {highReviews.length} public · {lowReviews.length} private
                    </span>
                  </div>
                  <div className="space-y-2">
                    {ratingCounts.map((row) => (
                      <div key={row.stars} className="flex items-center gap-2.5 text-xs">
                        <span className="w-8 font-mono font-semibold">{row.stars}★</span>
                        <div
                          className="h-2 flex-1 overflow-hidden rounded-full"
                          style={{ backgroundColor: ui.surfaceAlt }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${row.pct}%`,
                              backgroundColor: row.stars >= 4 ? ui.accent : ui.gold,
                            }}
                          />
                        </div>
                        <span className="w-8 text-right font-mono text-[11px]" style={{ color: ui.muted }}>
                          {row.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
         * PAGE 3: CUSTOMER FEEDBACK & REVIEWS INBOX
         * ============================================================ */}
        {section === "inbox" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h1 className="font-serif text-2xl font-semibold tracking-tight">
                  Customer Reviews &amp; Private Alerts
                </h1>
                <p className="mt-0.5 text-xs" style={{ color: ui.muted }}>
                  1–3★ feedback is captured privately here so you can call or WhatsApp the customer directly.
                </p>
              </div>
              <button
                type="button"
                onClick={exportReviewsCsv}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold"
                style={{
                  backgroundColor: ui.surface,
                  borderColor: ui.border,
                  color: ui.text,
                }}
              >
                <Download className="h-3.5 w-3.5" /> Export CSV
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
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
                      className="cursor-pointer rounded-full border px-3 py-1.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor: active ? ui.text : ui.surface,
                        borderColor: active ? ui.text : ui.border,
                        color: active ? ui.bg : ui.muted,
                      }}
                    >
                      {f.label}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2"
                  style={{ color: ui.muted }}
                />
                <input
                  value={inboxQuery}
                  onChange={(e) => setInboxQuery(e.target.value)}
                  placeholder="Search name, phone, comment…"
                  className="h-9 w-full rounded-xl border pr-3 pl-8.5 text-xs focus:outline-none"
                  style={{
                    backgroundColor: ui.surface,
                    borderColor: ui.border,
                    color: ui.text,
                  }}
                />
              </div>
            </div>

            {filteredReviews.length === 0 ? (
              <div
                className="rounded-2xl border border-dashed py-16 text-center text-xs"
                style={{ borderColor: ui.borderStrong, color: ui.muted }}
              >
                No matching reviews found.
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
                      className="rounded-2xl border p-4 sm:p-5 space-y-2.5"
                      style={{
                        backgroundColor: r.rating <= 3 ? ui.goldSoft : ui.surface,
                        borderColor: r.rating <= 3 ? ui.gold : ui.border,
                      }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {prod && (
                            <span
                              className="rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold"
                              style={{ backgroundColor: ui.surfaceAlt, borderColor: ui.border }}
                            >
                              {prod.product_code}
                            </span>
                          )}
                          <div className="flex items-center gap-0.5 text-[#d9a036]">
                            {[1, 2, 3, 4, 5].map((n) => (
                              <Star
                                key={n}
                                className="h-3.5 w-3.5"
                                fill={n <= r.rating ? "currentColor" : "transparent"}
                                strokeWidth={1.6}
                              />
                            ))}
                          </div>
                          <span
                            className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor:
                                r.routed_to === "google" ? ui.accentSoft : ui.surface,
                              color: r.routed_to === "google" ? ui.accent : ui.gold,
                            }}
                          >
                            {r.routed_to === "google" ? "Posted to Google" : "Private Owner Alert"}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleResolved(r)}
                            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor:
                                r.status === "resolved" ? ui.accentSoft : ui.surface,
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
                            title="Delete entry"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border text-rose-500"
                            style={{ backgroundColor: ui.surface, borderColor: ui.border }}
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
                              className="rounded-md border px-2 py-0.5 text-[10.5px] font-medium"
                              style={{ backgroundColor: ui.surface, borderColor: ui.border }}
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
                          <span className="font-semibold" style={{ color: ui.text }}>
                            {r.reviewer_name}
                          </span>
                        )}
                        {r.reviewer_phone && (
                          <a
                            href={`tel:${r.reviewer_phone}`}
                            className="inline-flex items-center gap-1 font-semibold hover:underline"
                            style={{ color: ui.accent }}
                          >
                            <Phone className="h-3 w-3" /> Call {r.reviewer_phone}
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
                            WhatsApp Customer →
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
         * PAGE 4: OWN ACCOUNT & PASSWORD CONTROL
         * ============================================================ */}
        {section === "account" && (
          <div className="max-w-xl space-y-4">
            <div>
              <h1 className="font-serif text-2xl font-semibold tracking-tight">
                Account &amp; Security
              </h1>
              <p className="mt-0.5 text-xs" style={{ color: ui.muted }}>
                Update your business display name or change your portal login password anytime.
              </p>
            </div>

            <form
              onSubmit={handleSaveAccount}
              className="space-y-4 rounded-[24px] border p-6"
              style={{ backgroundColor: ui.surface, borderColor: ui.border }}
            >
              <div>
                <label className="mb-1 block text-xs font-medium" style={{ color: ui.muted }}>
                  Login ID / Username (permanent)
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
                <label className="mb-1 block text-xs font-medium">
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
                <div className="text-xs font-semibold">Change Password (Optional)</div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-[11px]" style={{ color: ui.muted }}>
                      Current Password
                    </label>
                    <input
                      type={showPass ? "text" : "password"}
                      value={currPass}
                      onChange={(e) => setCurrPass(e.target.value)}
                      placeholder="Enter current password"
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
                        className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer opacity-70 hover:opacity-100"
                      >
                        {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: ui.muted }}>
                  <ShieldCheck className="h-3.5 w-3.5" style={{ color: ui.accent }} />
                  Hardware NFC/QR IDs remain safely locked
                </span>
                <button
                  type="submit"
                  disabled={savingAcct}
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl px-5 text-xs font-bold shadow-sm transition hover:opacity-95 disabled:opacity-50"
                  style={{ backgroundColor: ui.accent, color: ui.accentInk }}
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
  );
}
