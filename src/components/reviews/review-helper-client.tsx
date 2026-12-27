"use client";

import * as React from "react";
import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  CakeSlice,
  Camera,
  Car,
  Check,
  CheckCircle2,
  Copy,
  Dumbbell,
  Gem,
  GraduationCap,
  Laptop,
  MessageSquareHeart,
  Moon,
  PawPrint,
  RefreshCw,
  Scissors,
  Send,
  ShoppingBag,
  Smartphone,
  Sofa,
  Sparkles,
  Star,
  Stethoscope,
  Store,
  Sun,
  Utensils,
} from "lucide-react";
import {
  LOW_RATING_TAGS,
  generateSmartReview,
  getCategoryMeta,
  type ReviewLanguage,
} from "@/lib/review-generator";
import {
  generateBusinessAiReviewAction,
  submitCustomerReviewAction,
} from "@/lib/portal-actions";

export interface ReviewHelperProps {
  productId: string;
  businessName: string;
  category: string;
  highlights: string[];
  defaultLanguage: ReviewLanguage;
  googleReviewUrl: string | null;
  hasGeminiKey?: boolean;
}

const STAR_LABELS: Record<number, { title: string; sub: string }> = {
  1: { title: "Not satisfied", sub: "Tell us what went wrong so we can improve" },
  2: { title: "Could be better", sub: "Share your feedback to help us improve" },
  3: { title: "It was okay", sub: "Let us know how we can do better next time" },
  4: { title: "Great visit!", sub: "One tap to copy & post your review on Google" },
  5: { title: "Loved it!", sub: "Thank you! One tap to copy & post on Google" },
};

/**
 * Synchronous iOS-safe clipboard copy (MUST run inside the click gesture before any await!).
 * Ensures iPhone Safari, Android Chrome, and in-app QR scanners actually write to clipboard.
 */
function copyTextSync(text: string): boolean {
  if (!text) return false;
  let ok = false;
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.top = "-9999px";
    el.style.left = "-9999px";
    el.style.opacity = "0";
    el.style.fontSize = "16px"; // prevents iOS Safari auto-zoom
    document.body.appendChild(el);
    el.focus();
    el.select();
    el.setSelectionRange(0, text.length); // critical for iOS Safari
    ok = document.execCommand("copy");
    document.body.removeChild(el);
  } catch {
    ok = false;
  }
  try {
    if (navigator.clipboard?.writeText) {
      // Fire synchronously inside click gesture (no await!)
      navigator.clipboard.writeText(text).catch(() => {});
    }
  } catch {
    // Ignore
  }
  return ok;
}

function logReviewFireAndForget(payload: {
  productId: string;
  rating: number;
  tags: string[];
  reviewText: string;
  routedTo: "google" | "internal";
}) {
  try {
    const json = JSON.stringify(payload);
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([json], { type: "application/json" });
      if (navigator.sendBeacon("/api/review-log", blob)) return;
    }
    void fetch("/api/review-log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: json,
      keepalive: true,
    }).catch(() => {});
  } catch {
    void submitCustomerReviewAction(payload).catch(() => {});
  }
}

const CATEGORY_ICONS: Record<string, React.ComponentType<{ className?: string; strokeWidth?: number }>> = {
  clothing_store: ShoppingBag,
  photo_studio: Camera,
  cafe_restaurant: Utensils,
  bakery_sweets: CakeSlice,
  salon_spa: Scissors,
  makeup_artist: Sparkles,
  clinic_dental: Stethoscope,
  hotel_resort: Building2,
  gym_fitness: Dumbbell,
  jewelry_optical: Gem,
  computer_shop: Laptop,
  mobile_tech: Smartphone,
  electronics_furniture: Sofa,
  retail_boutique: ShoppingBag,
  pet_shop: PawPrint,
  auto_service: Car,
  coaching_education: GraduationCap,
  real_estate: Building2,
  general: Store,
};

function BannerGraphics({ category }: { category: string }) {
  const WatermarkIcon = CATEGORY_ICONS[category] ?? Store;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Soft top-right emerald/mint radial spotlight */}
      <div
        className="absolute -top-16 -right-12 h-52 w-52 rounded-full opacity-55 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(110, 231, 183, 0.55) 0%, rgba(16, 185, 129, 0.14) 55%, transparent 75%)",
        }}
      />
      {/* Warm gold subtle rim glow near bottom-left */}
      <div
        className="absolute -bottom-14 -left-10 h-40 w-40 rounded-full opacity-35 blur-2xl"
        style={{
          background:
            "radial-gradient(circle, rgba(251, 191, 36, 0.35) 0%, transparent 70%)",
        }}
      />

      {/* Crisp architectural ribbon & arc rings SVG */}
      <svg
        viewBox="0 0 460 190"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="ts-rib-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#a7f3d0" stopOpacity="0.02" />
          </linearGradient>
          <linearGradient id="ts-rib-b" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#d1fae5" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Smooth flowing diagonal silk ribbons */}
        <path
          d="M235 -30 C 310 18, 365 55, 480 42 L 480 120 C 375 112, 290 78, 195 -30 Z"
          fill="url(#ts-rib-a)"
        />
        <path
          d="M150 205 C 245 140, 335 128, 480 148 L 480 210 L 150 210 Z"
          fill="url(#ts-rib-b)"
        />

        {/* Minimal concentric frosted rings */}
        <circle cx="408" cy="48" r="68" stroke="#ffffff" strokeOpacity="0.14" strokeWidth="1.2" />
        <circle cx="408" cy="48" r="102" stroke="#ffffff" strokeOpacity="0.09" strokeWidth="1" />
        <circle cx="408" cy="48" r="138" stroke="#ffffff" strokeOpacity="0.05" strokeWidth="1" strokeDasharray="4 6" />

        {/* Subtle geometric dot matrix accent */}
        <g fill="#ffffff" fillOpacity="0.16">
          <circle cx="242" cy="24" r="1.4" />
          <circle cx="256" cy="24" r="1.4" />
          <circle cx="270" cy="24" r="1.4" />
          <circle cx="284" cy="24" r="1.4" />
          <circle cx="242" cy="38" r="1.4" />
          <circle cx="256" cy="38" r="1.4" />
          <circle cx="270" cy="38" r="1.4" />
          <circle cx="242" cy="52" r="1.4" />
          <circle cx="256" cy="52" r="1.4" />
        </g>

        {/* Subtle twinkle star accents */}
        <path
          d="M312 68 L314.2 74.8 L321 77 L314.2 79.2 L312 86 L309.8 79.2 L303 77 L309.8 74.8 Z"
          fill="#fef3c7"
          fillOpacity="0.5"
        />
        <path
          d="M278 118 L279.3 122 L283.3 123.3 L279.3 124.6 L278 128.6 L276.7 124.6 L272.7 123.3 L276.7 122 Z"
          fill="#ffffff"
          fillOpacity="0.34"
        />
        <circle cx="342" cy="112" r="2.2" fill="#fde68a" fillOpacity="0.55" />
      </svg>

      {/* Tilted glassmorphic category emblem watermark */}
      <div
        className="absolute right-5 bottom-4 flex h-[68px] w-[68px] -rotate-12 items-center justify-center rounded-[20px] border border-white/20 bg-white/[0.09] text-white/75 shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-[2px]"
      >
        <WatermarkIcon className="h-8 w-8" strokeWidth={1.6} />
      </div>

      {/* Crisp top-edge glass specular hairline */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent" />
    </div>
  );
}

export function ReviewHelperClient({
  productId,
  businessName,
  category,
  highlights,
  defaultLanguage,
  googleReviewUrl,
  hasGeminiKey = false,
}: ReviewHelperProps) {
  // Always default to crisp Light Mode (no sci-fi dark grids)
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [rating, setRating] = React.useState<number>(0);
  const [hoverStar, setHoverStar] = React.useState<number>(0);
  const [language, setLanguage] = React.useState<ReviewLanguage>(defaultLanguage);
  // Start with NO forced highlight chips so the default first review applies to everyone
  const [selectedTags, setSelectedTags] = React.useState<string[]>([]);
  const [nonce, setNonce] = React.useState<number>(0);
  const [reviewText, setReviewText] = React.useState<string>("");
  const [lowTags, setLowTags] = React.useState<string[]>([]);
  const [feedbackName, setFeedbackName] = React.useState("");
  const [feedbackPhone, setFeedbackPhone] = React.useState("");
  const [feedbackText, setFeedbackText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [submittedState, setSubmittedState] = React.useState<null | "internal" | "google">(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tapsync-review-mode-v2");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      }
    } catch {
      // Keep light mode default
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-review-mode-v2", next);
      } catch {
        // Ignore
      }
      return next;
    });
  }

  const isDark = mode === "dark";
  const isLow = rating >= 1 && rating <= 3;
  const isHigh = rating >= 4;
  const activeStar = hoverStar || rating;
  const categoryShort =
    getCategoryMeta(category).label.split("/")[0]?.trim() || "Verified Business";

  React.useEffect(() => {
    if (!isHigh) return;
    let cancelled = false;
    // Keep default review universally applicable when user hasn't picked specific chips
    const chosen = selectedTags;

    setReviewText(
      generateSmartReview({
        businessName,
        category,
        highlights: chosen,
        language,
        rating,
        nonce,
      })
    );

    if (!hasGeminiKey) {
      setAiLoading(false);
      return;
    }

    setAiLoading(true);
    generateBusinessAiReviewAction({
      productId,
      rating,
      selectedTags: chosen,
      language,
      nonce,
    })
      .then((res) => {
        if (!cancelled) setReviewText(res.review);
      })
      .catch(() => {
        // Built-in draft is already populated
      })
      .finally(() => {
        if (!cancelled) setAiLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    isHigh,
    hasGeminiKey,
    productId,
    businessName,
    category,
    selectedTags,
    language,
    rating,
    nonce,
  ]);

  function toggleTag(tag: string) {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag].slice(0, 4)
    );
  }

  function toggleLowTag(tag: string) {
    setLowTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  }

  async function handleSendPrivateFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (!feedbackText.trim() && lowTags.length === 0) return;
    setSubmitting(true);
    try {
      await submitCustomerReviewAction({
        productId,
        rating,
        tags: lowTags,
        reviewText: feedbackText,
        reviewerName: feedbackName,
        reviewerPhone: feedbackPhone,
        routedTo: "internal",
      });
      setSubmittedState("internal");
    } finally {
      setSubmitting(false);
    }
  }

  function handleCopyOnly() {
    copyTextSync(reviewText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  function handleCopyAndOpenGoogle() {
    // 1. Copy synchronously inside tap gesture (0ms, works reliably on iPhone Safari!)
    copyTextSync(reviewText);
    setCopied(true);

    // 2. Log review in background via sendBeacon/keepalive (0ms blocking!)
    logReviewFireAndForget({
      productId,
      rating,
      tags: selectedTags,
      reviewText,
      routedTo: "google",
    });

    // 3. Navigate immediately inside the same tap gesture so iPhone NEVER blocks it!
    if (googleReviewUrl) {
      const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isIOS) {
        // Same-tab navigation bypasses Safari/in-app popup blockers completely
        window.location.assign(googleReviewUrl);
        return;
      }
      const win = window.open(googleReviewUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        window.location.assign(googleReviewUrl);
        return;
      }
    }

    setSubmittedState("google");
  }

  const initials = (businessName || "B")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const ui = isDark
    ? {
        bg: "#0b0f0e",
        card: "#131917",
        subtle: "#1a221f",
        border: "#25302c",
        text: "#f3f6f5",
        muted: "#92a09b",
        accent: "#22a06b",
        accentSoft: "rgba(34, 160, 107, 0.16)",
      }
    : {
        bg: "#f3f6f4",
        card: "#ffffff",
        subtle: "#f6f8f7",
        border: "#e5ece9",
        text: "#111827",
        muted: "#667085",
        accent: "#146c43",
        accentSoft: "#e8f5ee",
      };

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-10"
      style={{
        backgroundColor: ui.bg,
        color: ui.text,
        backgroundImage: isDark
          ? "radial-gradient(640px circle at 18% 12%, rgba(20, 108, 67, 0.22), transparent 60%), radial-gradient(520px circle at 86% 88%, rgba(34, 160, 107, 0.14), transparent 58%), radial-gradient(rgba(255,255,255,0.05) 1px, transparent 1px)"
          : "radial-gradient(680px circle at 16% 12%, rgba(20, 108, 67, 0.085), transparent 58%), radial-gradient(560px circle at 88% 88%, rgba(245, 158, 11, 0.07), transparent 58%), radial-gradient(rgba(17,24,39,0.045) 1px, transparent 1px)",
        backgroundSize: "100% 100%, 100% 100%, 24px 24px",
      }}
    >
      {/* Top-Right Clean Pill Theme Toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={toggleMode}
          aria-label="Toggle theme"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-sm backdrop-blur-md transition active:scale-95"
          style={{
            backgroundColor: isDark ? "rgba(19,25,23,0.85)" : "rgba(255,255,255,0.88)",
            borderColor: ui.border,
            color: ui.text,
          }}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-400" /> Light
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#146c43]" /> Dark
            </>
          )}
        </button>
      </div>

      {/* Crisp Elevated Donezo Product Card */}
      <div
        className="relative z-10 w-full max-w-[448px] animate-login-enter overflow-hidden rounded-[30px] border transition-shadow"
        style={{
          backgroundColor: ui.card,
          borderColor: ui.border,
          boxShadow: isDark
            ? "0 28px 70px -24px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(255,255,255,0.03) inset"
            : "0 26px 64px -26px rgba(13, 74, 46, 0.24), 0 6px 20px -10px rgba(16, 24, 40, 0.08)",
        }}
      >
        {/* Top Layered Forest Emerald Banner with Vector Graphics */}
        <div
          className="relative overflow-hidden px-6 pt-6 pb-12 text-white"
          style={{
            background: "linear-gradient(135deg, #073822 0%, #0f5a38 50%, #1a7c50 100%)",
          }}
        >
          <BannerGraphics category={category} />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/12 px-3 py-1 text-[11px] font-semibold tracking-wide backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_8px_rgba(110,231,183,0.9)]" />
              {categoryShort}
            </span>

            {/* Official Google G Pill */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#111827] shadow-[0_4px_14px_rgba(0,0,0,0.16)]">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.58-1.14 2.92-2.4 3.82v3.18h3.88c2.27-2.09 3.54-5.17 3.54-9.24z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.18c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.29C3.26 21.3 7.31 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.11c-.24-.72-.38-1.49-.38-2.11s.14-1.39.38-2.11V6.6H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.4l3.99-3.29z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.6l3.99 3.29c.95-2.85 3.6-4.96 6.72-4.96z"
                />
              </svg>
              Reviews
            </span>
          </div>

          <div className="relative z-10 mt-5 max-w-[78%]">
            <h1 className="text-[25px] font-extrabold leading-tight tracking-[-0.02em] text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.18)]">
              {businessName}
            </h1>
            <p className="mt-1 text-[12.5px] font-medium text-emerald-50/85">
              How was your experience with us today?
            </p>
          </div>
        </div>

        {/* Overlapping Floating Monogram Badge + Card Body */}
        <div className="relative px-6 pb-6">
          <div className="-mt-7 mb-4 flex items-end justify-between gap-3">
            <div className="relative">
              <div
                className="flex h-14 w-14 items-center justify-center rounded-[18px] border-4 text-[15px] font-extrabold tracking-tight shadow-[0_10px_24px_-8px_rgba(13,74,46,0.32)]"
                style={{
                  background: isDark
                    ? "linear-gradient(145deg, #1b3127 0%, #12211b 100%)"
                    : "linear-gradient(145deg, #ffffff 0%, #e7f5ee 100%)",
                  borderColor: ui.card,
                  color: ui.accent,
                }}
              >
                {initials || "TS"}
              </div>
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -bottom-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-white shadow-xs"
                style={{ backgroundColor: ui.accent, borderColor: ui.card }}
              >
                <BadgeCheck className="h-3 w-3" strokeWidth={2.5} />
              </span>
            </div>

            {rating > 0 && !submittedState ? (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-bold"
                style={{
                  backgroundColor: rating >= 4 ? ui.accentSoft : isDark ? "rgba(245,158,11,0.14)" : "#fffbeb",
                  borderColor: rating >= 4 ? "rgba(20,108,67,0.2)" : "rgba(245,158,11,0.3)",
                  color: rating >= 4 ? ui.accent : isDark ? "#fcd34d" : "#b45309",
                }}
              >
                <Star className="h-3 w-3 fill-amber-400 stroke-amber-400" />
                {rating}.0 Selected
              </span>
            ) : (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold"
                style={{
                  backgroundColor: ui.subtle,
                  borderColor: ui.border,
                  color: ui.muted,
                }}
              >
                Takes 10 sec
              </span>
            )}
          </div>

          {/* Submitted States */}
          {submittedState === "internal" ? (
            <div
              className="mt-2 rounded-2xl border p-6 text-center"
              style={{ backgroundColor: ui.subtle, borderColor: ui.border }}
            >
              <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: ui.accent }} />
              <h2 className="mt-3 text-base font-bold">Thank you for your feedback!</h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                We appreciate you taking a moment to share your experience with {businessName}.
              </p>
            </div>
          ) : submittedState === "google" ? (
            <div
              className="mt-2 rounded-2xl border p-6 text-center"
              style={{ backgroundColor: ui.subtle, borderColor: ui.border }}
            >
              <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: ui.accent }} />
              <h2 className="mt-3 text-base font-bold">Review copied to clipboard!</h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                Tap <strong>Paste</strong> in the Google Review box that just opened. Thank you for supporting {businessName}!
              </p>
              {googleReviewUrl && (
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bento-hero mt-4 inline-flex h-10.5 w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold text-white"
                >
                  Open Google Reviews <ArrowUpRight className="h-4 w-4" />
                </a>
              )}
              <button
                type="button"
                onClick={handleCopyOnly}
                className="mt-2 inline-flex h-9.5 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border text-xs font-semibold"
                style={{
                  backgroundColor: ui.card,
                  borderColor: ui.border,
                  color: ui.text,
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" style={{ color: ui.accent }} /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied!" : "Copy text again"}
              </button>
            </div>
          ) : (
            <>
              {/* Tactile 5-Star Selector Box */}
              <div
                className="rounded-[22px] border px-3 py-5 text-center transition-colors"
                style={{
                  backgroundColor: ui.subtle,
                  borderColor: activeStar > 0 ? "rgba(245,158,11,0.35)" : ui.border,
                  boxShadow: isDark
                    ? "inset 0 1px 0 rgba(255,255,255,0.03)"
                    : "inset 0 1px 0 rgba(255,255,255,0.9)",
                }}
                onMouseLeave={() => setHoverStar(0)}
              >
                <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const filled = n <= activeStar;
                    return (
                      <button
                        key={n}
                        type="button"
                        onMouseEnter={() => setHoverStar(n)}
                        onClick={() => setRating(n)}
                        aria-label={`Rate ${n} stars`}
                        className="group flex h-12 w-12 cursor-pointer items-center justify-center rounded-2xl transition-all duration-150 hover:-translate-y-0.5 hover:scale-110 active:scale-95"
                        style={{
                          backgroundColor: filled
                            ? isDark
                              ? "rgba(245, 158, 11, 0.14)"
                              : "rgba(254, 243, 199, 0.9)"
                            : "transparent",
                        }}
                      >
                        <Star
                          className="h-8 w-8 transition-all duration-150"
                          style={
                            filled
                              ? { filter: "drop-shadow(0 3px 8px rgba(245, 158, 11, 0.38))" }
                              : undefined
                          }
                          fill={filled ? "#f59e0b" : "transparent"}
                          stroke={filled ? "#d97706" : isDark ? "#4b5853" : "#cbd5e1"}
                          strokeWidth={1.75}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 min-h-[34px]">
                  {activeStar > 0 ? (
                    <>
                      <div className="text-[13px] font-bold tracking-tight">{STAR_LABELS[activeStar]?.title}</div>
                      <div className="mt-0.5 text-[11px]" style={{ color: ui.muted }}>
                        {STAR_LABELS[activeStar]?.sub}
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-[12.5px] font-semibold" style={{ color: ui.text }}>
                        Tap a star to rate your visit
                      </p>
                      <p className="mt-0.5 text-[11px]" style={{ color: ui.muted }}>
                        Your honest feedback helps us serve you better
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* 1–3★ Feedback Form (neutral, respectful copy) */}
              {isLow && (
                <form onSubmit={handleSendPrivateFeedback} className="mt-4 space-y-3 animate-login-enter">
                  <div
                    className="flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium"
                    style={{
                      backgroundColor: isDark ? "rgba(245,158,11,0.12)" : "#fffbeb",
                      borderColor: isDark ? "rgba(245,158,11,0.3)" : "#fde68a",
                      color: isDark ? "#fcd34d" : "#92400e",
                    }}
                  >
                    <MessageSquareHeart className="h-4 w-4 shrink-0" />
                    <span>Help us improve — share what stood out during your visit:</span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {LOW_RATING_TAGS.map((tag) => {
                      const active = lowTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleLowTag(tag)}
                          className="cursor-pointer rounded-full border px-3 py-1 text-[11px] font-semibold transition"
                          style={{
                            backgroundColor: active ? ui.accent : ui.subtle,
                            borderColor: active ? ui.accent : ui.border,
                            color: active ? "#ffffff" : ui.text,
                          }}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>

                  <textarea
                    rows={3}
                    value={feedbackText}
                    onChange={(e) => setFeedbackText(e.target.value)}
                    placeholder="What could we have done better?"
                    className="w-full rounded-xl border p-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: ui.subtle,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={feedbackName}
                      onChange={(e) => setFeedbackName(e.target.value)}
                      placeholder="Your name (optional)"
                      className="h-9.5 rounded-xl border px-3 text-xs focus:outline-none"
                      style={{
                        backgroundColor: ui.subtle,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                    <input
                      value={feedbackPhone}
                      onChange={(e) => setFeedbackPhone(e.target.value)}
                      placeholder="Phone (optional)"
                      className="h-9.5 rounded-xl border px-3 text-xs focus:outline-none"
                      style={{
                        backgroundColor: ui.subtle,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || (!feedbackText.trim() && lowTags.length === 0)}
                    className="bento-hero inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-xs font-semibold text-white transition hover:opacity-95 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? "Submitting…" : "Submit Feedback"}
                  </button>
                </form>
              )}

              {/* 4–5★ Ready-to-Post Google Review Helper */}
              {isHigh && (
                <div className="mt-4 space-y-3 animate-login-enter">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {aiLoading ? "Writing fresh review…" : "Quick Review Draft"}
                    </span>
                    <div
                      className="inline-flex rounded-full border p-0.5 text-[10.5px] font-semibold"
                      style={{ backgroundColor: ui.subtle, borderColor: ui.border }}
                    >
                      {(["english", "hinglish", "hindi"] as ReviewLanguage[]).map((lang) => {
                        const active = language === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => setLanguage(lang)}
                            className="cursor-pointer rounded-full px-2.5 py-0.5 capitalize transition"
                            style={{
                              backgroundColor: active ? ui.accent : "transparent",
                              color: active ? "#ffffff" : ui.muted,
                            }}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {highlights.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-medium" style={{ color: ui.muted }}>
                        Optional — tap to personalize:
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {highlights.map((tag) => {
                          const active = selectedTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() => toggleTag(tag)}
                              className="cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize transition"
                              style={{
                                backgroundColor: active ? ui.accentSoft : ui.subtle,
                                borderColor: active ? ui.accent : ui.border,
                                color: active ? ui.accent : ui.muted,
                              }}
                            >
                              {active ? "✓ " : "+ "}
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <textarea
                    rows={4}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="w-full rounded-2xl border p-3.5 text-xs leading-relaxed focus:outline-none"
                    style={{
                      backgroundColor: ui.subtle,
                      borderColor: ui.border,
                      color: ui.text,
                    }}
                  />

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setNonce((n) => n + 1)}
                      className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border px-4 text-xs font-semibold transition active:scale-95"
                      style={{
                        backgroundColor: ui.subtle,
                        borderColor: ui.border,
                        color: ui.text,
                      }}
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? "animate-spin" : ""}`} />
                      New Draft
                    </button>

                    <button
                      type="button"
                      onClick={handleCopyAndOpenGoogle}
                      disabled={submitting}
                      className="bento-hero inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-4 text-xs font-semibold text-white transition hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {submitting
                        ? "Opening Google…"
                        : googleReviewUrl
                          ? "Copy & Post on Google"
                          : "Save & Copy Review"}
                    </button>
                  </div>

                  {googleReviewUrl && (
                    <div className="text-center">
                      <a
                        href={googleReviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] font-medium underline underline-offset-4"
                        style={{ color: ui.muted }}
                      >
                        Write my own review on Google →
                      </a>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          <div
            className="mt-5 flex items-center justify-center gap-1.5 border-t pt-3.5 text-[11px] font-medium"
            style={{ borderColor: ui.border, color: ui.muted }}
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: ui.accent }}
            />
            <span>TapSync · synchAD</span>
          </div>
        </div>
      </div>
    </div>
  );
}
