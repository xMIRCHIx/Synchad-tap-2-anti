"use client";

import * as React from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquareHeart,
  Moon,
  RefreshCw,
  Send,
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

const STAR_LABELS: Record<number, { title: string; sub: string }> = {
  1: { title: "Not satisfied", sub: "Share privately with the owner so we can fix it" },
  2: { title: "Could be better", sub: "Tell us privately how we can improve" },
  3: { title: "It was okay", sub: "Send a quick private note to management" },
  4: { title: "Great visit!", sub: "Tap below to copy & post your review on Google" },
  5: { title: "Loved it!", sub: "Thank you! Copy & post on Google in one tap" },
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

  async function handleCopyOnly() {
    try {
      await navigator.clipboard.writeText(reviewText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  }

  async function handleCopyAndOpenGoogle() {
    setSubmitting(true);
    try {
      try {
        await navigator.clipboard.writeText(reviewText);
        setCopied(true);
      } catch {
        // Ignore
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
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-10"
      style={{ backgroundColor: ui.bg, color: ui.text }}
    >
      {/* Top-Right Clean Pill Theme Toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={toggleMode}
          aria-label="Toggle theme"
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold shadow-2xs transition active:scale-95"
          style={{
            backgroundColor: ui.card,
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

      {/* Crisp Donezo Product Card */}
      <div
        className="w-full max-w-[448px] animate-login-enter overflow-hidden rounded-[28px] border shadow-[0_18px_50px_-24px_rgba(16,24,40,0.16)]"
        style={{ backgroundColor: ui.card, borderColor: ui.border }}
      >
        {/* Top Donezo Forest Green Header Banner */}
        <div className="bento-hero relative px-6 pt-7 pb-11 text-white">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-xs">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
              {categoryShort}
            </span>

            {/* Official Google G Pill */}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#111827] shadow-2xs">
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

          <div className="mt-4">
            <h1 className="text-[24px] font-bold leading-snug tracking-tight text-white">
              {businessName}
            </h1>
            <p className="mt-1 text-xs text-white/80">
              How was your experience with us today?
            </p>
          </div>
        </div>

        {/* Overlapping Floating Avatar + Card Body */}
        <div className="relative px-6 pb-6">
          <div className="-mt-6 mb-3 flex items-end justify-between">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl border-4 text-sm font-extrabold shadow-sm"
              style={{
                backgroundColor: ui.accentSoft,
                borderColor: ui.card,
                color: ui.accent,
              }}
            >
              {initials || "TS"}
            </div>
            {rating > 0 && !submittedState && (
              <span
                className="rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: ui.accentSoft, color: ui.accent }}
              >
                {rating}.0 ★ Selected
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
              <h2 className="mt-3 text-base font-bold">Thank you for letting us know</h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: ui.muted }}>
                Your message was sent directly to the owner so we can make things right.
              </p>
              {googleReviewUrl && (
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-flex items-center gap-1 text-[11px] font-medium underline underline-offset-4"
                  style={{ color: ui.muted }}
                >
                  Continue to Google anyway <ExternalLink className="h-3 w-3" />
                </a>
              )}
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
              {/* Clean 5-Star Selector Box */}
              <div
                className="rounded-2xl border p-4 text-center"
                style={{ backgroundColor: ui.subtle, borderColor: ui.border }}
                onMouseLeave={() => setHoverStar(0)}
              >
                <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const filled = n <= activeStar;
                    return (
                      <button
                        key={n}
                        type="button"
                        onMouseEnter={() => setHoverStar(n)}
                        onClick={() => setRating(n)}
                        aria-label={`Rate ${n} stars`}
                        className="cursor-pointer rounded-xl p-1.5 transition-transform duration-150 hover:scale-110 active:scale-95"
                      >
                        <Star
                          className="h-9 w-9 transition-colors"
                          fill={filled ? "#f59e0b" : "transparent"}
                          stroke={filled ? "#f59e0b" : isDark ? "#4b5853" : "#cbd5d1"}
                          strokeWidth={1.75}
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2 min-h-[32px]">
                  {activeStar > 0 ? (
                    <>
                      <div className="text-xs font-bold">{STAR_LABELS[activeStar]?.title}</div>
                      <div className="text-[11px]" style={{ color: ui.muted }}>
                        {STAR_LABELS[activeStar]?.sub}
                      </div>
                    </>
                  ) : (
                    <p className="pt-1.5 text-xs font-medium" style={{ color: ui.muted }}>
                      Tap a star to rate your visit
                    </p>
                  )}
                </div>
              </div>

              {/* 1–3★ Private Feedback Form */}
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
                    <span>Tell the owner directly so we can improve immediately:</span>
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
                    {submitting ? "Sending…" : "Send Feedback to Owner"}
                  </button>

                  {googleReviewUrl && (
                    <div className="text-center">
                      <a
                        href={googleReviewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] underline underline-offset-4"
                        style={{ color: ui.muted }}
                      >
                        Post directly on Google instead
                      </a>
                    </div>
                  )}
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
            className="mt-5 border-t pt-3.5 text-center text-[11px] font-medium"
            style={{ borderColor: ui.border, color: ui.muted }}
          >
            TapSync · synchAD
          </div>
        </div>
      </div>
    </div>
  );
}
