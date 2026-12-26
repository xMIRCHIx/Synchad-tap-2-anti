"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquareHeart,
  Moon,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Sun,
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

const STAR_MOODS: Record<number, { title: string; note: string }> = {
  1: { title: "Rough visit", note: "Tell the owner directly so we can fix it" },
  2: { title: "Could be better", note: "Share quick private notes with management" },
  3: { title: "It was okay", note: "Help us make your next visit 5-star worthy" },
  4: { title: "Great experience!", note: "One tap copies your tailored Google review" },
  5: { title: "Loved everything!", note: "Thank you — post on Google in 2 seconds" },
};

export function ReviewHelperClient({
  productId,
  businessName,
  category,
  highlights,
  defaultLanguage,
  googleReviewUrl,
  hasGeminiKey = false,
}: ReviewHelperProps) {
  const [mode, setMode] = React.useState<"light" | "dark">("light");
  const [rating, setRating] = React.useState<number>(0);
  const [hoverStar, setHoverStar] = React.useState<number>(0);
  const [language, setLanguage] = React.useState<ReviewLanguage>(defaultLanguage);
  const [selectedTags, setSelectedTags] = React.useState<string[]>(() =>
    highlights.slice(0, 2)
  );
  const [nonce, setNonce] = React.useState<number>(() => Math.floor(Math.random() * 10000));
  const [reviewText, setReviewText] = React.useState<string>("");
  const [lowTags, setLowTags] = React.useState<string[]>([]);
  const [feedbackName, setFeedbackName] = React.useState("");
  const [feedbackPhone, setFeedbackPhone] = React.useState("");
  const [feedbackText, setFeedbackText] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);
  const [aiLoading, setAiLoading] = React.useState(false);
  const [aiSource, setAiSource] = React.useState<"gemini" | "smart">("smart");
  const [copied, setCopied] = React.useState(false);
  const [submittedState, setSubmittedState] = React.useState<null | "internal" | "google">(null);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem("tapsync-public-mode");
      if (saved === "dark" || saved === "light") {
        setMode(saved);
      } else if (window.matchMedia?.("(prefers-color-scheme: dark)").matches) {
        setMode("dark");
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  function toggleMode() {
    setMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("tapsync-public-mode", next);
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
  const categoryShort = getCategoryMeta(category).label.split("/")[0]?.trim() || "Verified Business";

  React.useEffect(() => {
    if (!isHigh) return;
    let cancelled = false;
    const chosen = selectedTags.length > 0 ? selectedTags : highlights.slice(0, 2);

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
      setAiSource("smart");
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
        if (cancelled) return;
        setReviewText(res.review);
        setAiSource(res.source);
      })
      .catch(() => {
        if (!cancelled) setAiSource("smart");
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
    highlights,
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

  async function handleCopyOnly() {
    try {
      await navigator.clipboard.writeText(reviewText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  async function handleCopyAndOpenGoogle() {
    setSubmitting(true);
    try {
      try {
        await navigator.clipboard.writeText(reviewText);
        setCopied(true);
      } catch {
        // Ignore clipboard denial
      }

      await submitCustomerReviewAction({
        productId,
        rating,
        tags: selectedTags,
        reviewText,
        routedTo: "google",
      });

      setSubmittedState("google");
      if (googleReviewUrl) {
        window.open(googleReviewUrl, "_blank", "noopener,noreferrer");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const initials = (businessName || "B")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const palette = isDark
    ? {
        bg: "#0b0d11",
        text: "#f5f1ea",
        muted: "#9d968c",
        cardBg: "rgba(20, 23, 29, 0.88)",
        cardBorder: "rgba(226, 193, 128, 0.20)",
        innerBg: "#11141a",
        innerBorder: "#262b35",
        accent: "#6ec4a7",
        accentInk: "#071712",
        gold: "#e2b86b",
        gridStroke: "rgba(255, 255, 255, 0.04)",
      }
    : {
        bg: "#f5efe4",
        text: "#1d1915",
        muted: "#6d6357",
        cardBg: "rgba(255, 253, 249, 0.94)",
        cardBorder: "rgba(182, 146, 86, 0.28)",
        innerBg: "#faf6ee",
        innerBorder: "#e2d8c7",
        accent: "#2c5e4f",
        accentInk: "#fdfbf7",
        gold: "#b8842f",
        gridStroke: "rgba(29, 25, 21, 0.045)",
      };

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden px-4 py-10 transition-colors duration-200"
      style={{
        backgroundColor: palette.bg,
        color: palette.text,
      }}
    >
      {/* Ambient Moving Decor Stage */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Fine architectural grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(to right, ${palette.gridStroke} 1px, transparent 1px), linear-gradient(to bottom, ${palette.gridStroke} 1px, transparent 1px)`,
            backgroundSize: "38px 38px",
            maskImage: "radial-gradient(ellipse 75% 65% at 50% 45%, #000 30%, transparent 85%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 75% 65% at 50% 45%, #000 30%, transparent 85%)",
          }}
        />

        {/* Drifting Champagne & Botanical Orbs */}
        <div
          className="animate-aurora-a absolute -top-24 left-[8%] h-80 w-80 rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(110,196,167,0.17) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(44,94,79,0.14) 0%, transparent 70%)",
          }}
        />
        <div
          className="animate-aurora-b absolute -bottom-24 right-[6%] h-96 w-96 rounded-full"
          style={{
            background: isDark
              ? "radial-gradient(circle, rgba(226,184,107,0.16) 0%, transparent 70%)"
              : "radial-gradient(circle, rgba(196,144,62,0.18) 0%, transparent 70%)",
          }}
        />

        {/* Subtle Orbital Halo Rings behind the Review Card */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className="animate-orbit-slow h-[520px] w-[520px] rounded-full border border-dashed opacity-25"
            style={{ borderColor: palette.gold }}
          />
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <div
            className="animate-orbit-reverse h-[640px] w-[640px] rounded-full border opacity-15"
            style={{ borderColor: palette.accent }}
          />
        </div>

        {/* Soft twinkling stars */}
        <svg
          className="animate-twinkle absolute top-[16%] left-[18%] h-4 w-4"
          viewBox="0 0 24 24"
          fill={palette.gold}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
        <svg
          className="animate-twinkle absolute top-[22%] right-[18%] h-3 w-3"
          style={{ animationDelay: "1.6s" }}
          viewBox="0 0 24 24"
          fill={palette.accent}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
        <svg
          className="animate-twinkle absolute bottom-[18%] left-[22%] h-3 w-3"
          style={{ animationDelay: "2.8s" }}
          viewBox="0 0 24 24"
          fill={palette.gold}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
      </div>

      {/* Top-Right Theme Switcher */}
      <div className="fixed top-4 right-4 z-30">
        <button
          type="button"
          onClick={toggleMode}
          aria-label="Switch light or dark theme"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold shadow-sm backdrop-blur-md transition active:scale-95"
          style={{
            backgroundColor: palette.cardBg,
            border: `1px solid ${palette.cardBorder}`,
            color: palette.text,
          }}
        >
          {isDark ? (
            <>
              <Sun className="h-3.5 w-3.5 text-[#e2b86b]" /> Light
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-[#2c5e4f]" /> Dark
            </>
          )}
        </button>
      </div>

      {/* Main Boutique Card */}
      <div
        className="relative z-10 w-full max-w-[460px] animate-login-enter overflow-hidden rounded-[32px] p-6 backdrop-blur-xl sm:p-8"
        style={{
          backgroundColor: palette.cardBg,
          border: `1px solid ${palette.cardBorder}`,
          boxShadow: isDark
            ? "0 32px 80px -24px rgba(0, 0, 0, 0.85), 0 1px 0 0 rgba(255, 248, 232, 0.08) inset"
            : "0 30px 75px -28px rgba(42, 33, 20, 0.25), 0 1px 0 0 rgba(255, 255, 255, 0.9) inset",
        }}
      >
        {/* Top metallic champagne hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-10 top-0 h-[2px] rounded-full opacity-80"
          style={{
            background: `linear-gradient(90deg, transparent, ${palette.gold}, transparent)`,
          }}
        />

        {/* Header */}
        <div className="flex flex-col items-center text-center">
          {/* Verified Pill */}
          <div
            className="mb-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]"
            style={{
              backgroundColor: isDark ? "rgba(110,196,167,0.12)" : "#e6f0ec",
              color: palette.accent,
              border: `1px solid ${isDark ? "rgba(110,196,167,0.25)" : "rgba(44,94,79,0.18)"}`,
            }}
          >
            <ShieldCheck className="h-3 w-3" />
            {categoryShort}
          </div>

          {/* Monogram Emblem */}
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="animate-radar pointer-events-none absolute h-18 w-18 rounded-2xl border opacity-45"
              style={{ borderColor: palette.gold }}
            />
            <div
              className="animate-float-calm relative flex h-18 w-18 items-center justify-center rounded-2xl p-[2px] shadow-lg"
              style={{
                background: `linear-gradient(135deg, ${palette.gold}, ${palette.accent})`,
              }}
            >
              <div
                className="flex h-full w-full items-center justify-center rounded-[14px] font-serif text-xl font-semibold tracking-tight"
                style={{
                  backgroundColor: isDark ? "#151922" : "#fffdfa",
                  color: palette.text,
                }}
              >
                {initials || "TS"}
              </div>
            </div>
          </div>

          <h1 className="mt-4 font-serif text-[28px] font-semibold leading-tight tracking-tight">
            {businessName}
          </h1>
          <p className="mt-1.5 max-w-[320px] text-xs leading-relaxed" style={{ color: palette.muted }}>
            Your feedback shapes what we do best. Tap a star below — it takes just a few seconds.
          </p>
        </div>

        {/* Submitted Confirmation States */}
        {submittedState === "internal" ? (
          <div
            className="mt-7 rounded-2xl p-6 text-center"
            style={{
              backgroundColor: isDark ? "rgba(110,196,167,0.10)" : "#e8f2ed",
              border: `1px solid ${isDark ? "rgba(110,196,167,0.28)" : "#c5dcd0"}`,
            }}
          >
            <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: palette.accent }} />
            <h2 className="mt-3 font-serif text-lg font-medium">
              Thank you for telling us
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: palette.muted }}>
              Your note has been shared privately with the owner so we can make your next visit genuinely great.
            </p>
            {googleReviewUrl && (
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-[11px] font-medium underline underline-offset-4 opacity-80 hover:opacity-100"
                style={{ color: palette.muted }}
              >
                Still want to post on Google? <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : submittedState === "google" ? (
          <div
            className="mt-7 rounded-2xl p-6 text-center"
            style={{
              backgroundColor: isDark ? "rgba(226,184,107,0.10)" : "#f8efe0",
              border: `1px solid ${isDark ? "rgba(226,184,107,0.30)" : "#e6d3b3"}`,
            }}
          >
            <CheckCircle2 className="mx-auto h-10 w-10" style={{ color: palette.gold }} />
            <h2 className="mt-3 font-serif text-lg font-medium">
              Review copied &amp; ready!
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed" style={{ color: palette.muted }}>
              Just tap <strong>Paste</strong> on the Google Review page that opened. Thank you for supporting {businessName}!
            </p>
            {googleReviewUrl && (
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition active:scale-[0.98]"
                style={{
                  backgroundColor: palette.accent,
                  color: palette.accentInk,
                }}
              >
                Open Google Reviews Again <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyOnly}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-medium transition"
              style={{
                backgroundColor: palette.innerBg,
                border: `1px solid ${palette.innerBorder}`,
                color: palette.text,
              }}
            >
              {copied ? (
                <Check className="h-3.5 w-3.5" style={{ color: palette.accent }} />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copied ? "Copied to clipboard!" : "Copy review text again"}
            </button>
          </div>
        ) : (
          <>
            {/* Interactive 5-Star Stage */}
            <div
              className="mt-6 rounded-2xl p-4 text-center transition-colors"
              style={{
                backgroundColor: palette.innerBg,
                border: `1px solid ${palette.innerBorder}`,
              }}
              onMouseLeave={() => setHoverStar(0)}
            >
              <div className="flex items-center justify-center gap-2 sm:gap-2.5">
                {[1, 2, 3, 4, 5].map((n) => {
                  const filled = n <= activeStar;
                  const selected = n === rating;
                  return (
                    <button
                      key={n}
                      type="button"
                      onMouseEnter={() => setHoverStar(n)}
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} star`}
                      className="group relative cursor-pointer rounded-2xl p-2 transition-all duration-150 hover:-translate-y-0.5 hover:scale-110 active:scale-95"
                      style={{
                        backgroundColor: filled
                          ? isDark
                            ? "rgba(226,184,107,0.14)"
                            : "rgba(184,132,47,0.12)"
                          : "transparent",
                        boxShadow: selected ? `0 0 0 1.5px ${palette.gold}` : undefined,
                      }}
                    >
                      <Star
                        className="h-8 w-8 sm:h-9 sm:w-9 transition-all duration-150"
                        fill={filled ? "#e0a946" : "transparent"}
                        stroke={filled ? "#c68e2c" : isDark ? "#525866" : "#bfb3a0"}
                        strokeWidth={1.65}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="mt-2.5 min-h-[34px]">
                {activeStar > 0 ? (
                  <div>
                    <div className="text-xs font-semibold" style={{ color: palette.text }}>
                      {STAR_MOODS[activeStar]?.title}
                    </div>
                    <div className="text-[11px]" style={{ color: palette.muted }}>
                      {STAR_MOODS[activeStar]?.note}
                    </div>
                  </div>
                ) : (
                  <p className="pt-1.5 text-[11px]" style={{ color: palette.muted }}>
                    Tap 1 to 5 stars to begin
                  </p>
                )}
              </div>
            </div>

            {/* 1-3 Stars: Private Owner Feedback Inbox */}
            {isLow && (
              <form onSubmit={handleSendPrivateFeedback} className="mt-5 space-y-3.5 animate-login-enter">
                <div
                  className="rounded-xl p-3 text-center text-xs"
                  style={{
                    backgroundColor: isDark ? "rgba(226,184,107,0.10)" : "#f8efe0",
                    border: `1px solid ${isDark ? "rgba(226,184,107,0.25)" : "#e7d4b5"}`,
                    color: isDark ? "#f1d49b" : "#6e4e1c",
                  }}
                >
                  <MessageSquareHeart className="mx-auto mb-1 h-4 w-4" style={{ color: palette.gold }} />
                  We truly want to improve. Send a private note directly to the owner:
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {LOW_RATING_TAGS.map((tag) => {
                    const active = lowTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleLowTag(tag)}
                        className="cursor-pointer rounded-full px-3 py-1 text-[11px] font-medium transition"
                        style={{
                          backgroundColor: active
                            ? isDark
                              ? "rgba(226,184,107,0.22)"
                              : "#efe0c4"
                            : palette.innerBg,
                          border: `1px solid ${active ? palette.gold : palette.innerBorder}`,
                          color: palette.text,
                        }}
                      >
                        {active ? "✓ " : ""}
                        {tag}
                      </button>
                    );
                  })}
                </div>

                <textarea
                  rows={3}
                  value={feedbackText}
                  onChange={(e) => setFeedbackText(e.target.value)}
                  placeholder="Tell us what went wrong so we can make it right..."
                  className="w-full rounded-xl p-3 text-xs focus:outline-none"
                  style={{
                    backgroundColor: palette.innerBg,
                    border: `1px solid ${palette.innerBorder}`,
                    color: palette.text,
                  }}
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={feedbackName}
                    onChange={(e) => setFeedbackName(e.target.value)}
                    placeholder="Your name (optional)"
                    className="h-9 rounded-xl px-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: palette.innerBg,
                      border: `1px solid ${palette.innerBorder}`,
                      color: palette.text,
                    }}
                  />
                  <input
                    value={feedbackPhone}
                    onChange={(e) => setFeedbackPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="h-9 rounded-xl px-3 text-xs focus:outline-none"
                    style={{
                      backgroundColor: palette.innerBg,
                      border: `1px solid ${palette.innerBorder}`,
                      color: palette.text,
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || (!feedbackText.trim() && lowTags.length === 0)}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-xs font-semibold transition active:scale-[0.98] disabled:opacity-50"
                  style={{
                    backgroundColor: palette.gold,
                    color: isDark ? "#1a1204" : "#fffdfa",
                  }}
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? "Sending…" : "Send Private Note to Owner"}
                </button>

                {googleReviewUrl && (
                  <div className="pt-1 text-center">
                    <a
                      href={googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] underline underline-offset-4 opacity-75 hover:opacity-100"
                      style={{ color: palette.muted }}
                    >
                      Prefer to post directly on Google?
                    </a>
                  </div>
                )}
              </form>
            )}

            {/* 4-5 Stars: Tailored Review Assistant + 1-Tap Copy & Google Redirect */}
            {isHigh && (
              <div className="mt-5 space-y-3.5 animate-login-enter">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 text-xs font-semibold"
                    style={{ color: palette.accent }}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiLoading
                      ? "Crafting a fresh note…"
                      : aiSource === "gemini"
                        ? "Personalised Review Draft"
                        : "Ready-to-Post Draft"}
                  </span>
                  <div
                    className="inline-flex rounded-lg p-0.5 text-[10px] font-semibold"
                    style={{
                      backgroundColor: palette.innerBg,
                      border: `1px solid ${palette.innerBorder}`,
                    }}
                  >
                    {(["english", "hinglish", "hindi"] as ReviewLanguage[]).map((lang) => {
                      const active = language === lang;
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setLanguage(lang)}
                          className="cursor-pointer rounded-md px-2.5 py-1 capitalize transition"
                          style={{
                            backgroundColor: active ? palette.accent : "transparent",
                            color: active ? palette.accentInk : palette.muted,
                          }}
                        >
                          {lang}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Highlight chips */}
                {highlights.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {highlights.map((tag) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleTag(tag)}
                          className="cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition"
                          style={{
                            backgroundColor: active
                              ? isDark
                                ? "rgba(110,196,167,0.18)"
                                : "#e4f0eb"
                              : palette.innerBg,
                            border: `1px solid ${active ? palette.accent : palette.innerBorder}`,
                            color: active ? palette.accent : palette.muted,
                          }}
                        >
                          {active ? "✓ " : "+ "}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="relative">
                  <textarea
                    rows={4}
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    className="w-full rounded-2xl p-3.5 text-xs leading-relaxed focus:outline-none"
                    style={{
                      backgroundColor: palette.innerBg,
                      border: `1px solid ${palette.innerBorder}`,
                      color: palette.text,
                    }}
                  />
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNonce((n) => n + 1)}
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition active:scale-95"
                    style={{
                      backgroundColor: palette.innerBg,
                      border: `1px solid ${palette.innerBorder}`,
                      color: palette.text,
                    }}
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${aiLoading ? "animate-spin" : ""}`} />
                    Shuffle
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAndOpenGoogle}
                    disabled={submitting}
                    className="relative inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl px-4 text-xs font-bold shadow-lg transition hover:opacity-95 active:scale-[0.98] disabled:opacity-60"
                    style={{
                      backgroundColor: palette.accent,
                      color: palette.accentInk,
                    }}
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
                      className="text-[11px] underline underline-offset-4 opacity-75 hover:opacity-100"
                      style={{ color: palette.muted }}
                    >
                      Skip draft &amp; write my own on Google →
                    </a>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Subtle Luxury Footer */}
        <div
          className="mt-7 flex items-center justify-center gap-2 border-t pt-4 text-[10.5px] font-medium tracking-wide"
          style={{
            borderColor: palette.innerBorder,
            color: palette.muted,
          }}
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: palette.accent }} />
          TapSync Smart Stand · synchAD
        </div>
      </div>
    </div>
  );
}
