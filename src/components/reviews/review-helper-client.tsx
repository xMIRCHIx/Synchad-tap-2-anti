"use client";

import * as React from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageSquareHeart,
  RefreshCw,
  Send,
  Sparkles,
  Star,
} from "lucide-react";
import {
  LOW_RATING_TAGS,
  generateSmartReview,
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

export function ReviewHelperClient({
  productId,
  businessName,
  category,
  highlights,
  defaultLanguage,
  googleReviewUrl,
  hasGeminiKey = false,
}: ReviewHelperProps) {
  const [rating, setRating] = React.useState<number>(0);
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

  const isLow = rating >= 1 && rating <= 3;
  const isHigh = rating >= 4;

  // Regenerate fresh unique text whenever user picks 4-5★, language, tags, or shuffle
  React.useEffect(() => {
    if (!isHigh) return;
    let cancelled = false;
    const chosen = selectedTags.length > 0 ? selectedTags : highlights.slice(0, 2);

    // Show instant draft immediately so customer never stares at an empty box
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
  }, [isHigh, hasGeminiKey, productId, businessName, category, selectedTags, highlights, language, rating, nonce]);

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

      // Save happy review to owner dashboard + admin dashboard (non-blocking UX)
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

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center px-4 py-8"
      style={{
        backgroundColor: "#0a0e14",
        backgroundImage:
          "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(212, 175, 55, 0.22), transparent 60%), radial-gradient(ellipse 60% 45% at 85% 95%, rgba(20, 184, 166, 0.16), transparent 60%)",
        color: "#f8fafc",
      }}
    >
      <div className="w-full max-w-[440px] rounded-[28px] border border-white/12 bg-white/[0.05] p-6 shadow-[0_28px_80px_-20px_rgba(0,0,0,0.8)] backdrop-blur-xl sm:p-7">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-300/35 bg-gradient-to-br from-amber-300/20 to-teal-400/15 text-xl font-bold tracking-tight text-amber-200 shadow-inner">
            {initials || "TS"}
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-white">
            {businessName}
          </h1>
          <p className="mt-1 text-xs text-slate-300/85">
            How was your experience with us today?
          </p>
        </div>

        {/* Submitted Confirmation States */}
        {submittedState === "internal" ? (
          <div className="mt-7 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
            <h2 className="mt-3 text-base font-semibold text-white">
              Thank you for letting us know
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Your feedback has been sent directly to the owner so we can make things right.
            </p>
            {googleReviewUrl && (
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-1.5 text-[11px] text-slate-400 underline underline-offset-4 hover:text-slate-200"
              >
                Still want to post on Google? <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        ) : submittedState === "google" ? (
          <div className="mt-7 rounded-2xl border border-amber-300/30 bg-amber-400/10 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-amber-300" />
            <h2 className="mt-3 text-base font-semibold text-white">
              Review copied &amp; saved!
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
              Paste it on the Google Review page that just opened. Thank you so much for supporting {businessName}!
            </p>
            {googleReviewUrl && (
              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition active:scale-[0.98]"
              >
                Open Google Reviews Again <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={handleCopyOnly}
              className="mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "Copied!" : "Copy review text again"}
            </button>
          </div>
        ) : (
          <>
            {/* 5-Star Selector */}
            <div className="mt-6 flex items-center justify-center gap-2.5">
              {[1, 2, 3, 4, 5].map((n) => {
                const filled = n <= rating;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setRating(n)}
                    aria-label={`Rate ${n} star`}
                    className="cursor-pointer rounded-xl p-1.5 transition-transform duration-150 hover:scale-110 active:scale-95"
                  >
                    <Star
                      className="h-9 w-9 transition-colors"
                      fill={filled ? "#fbbf24" : "transparent"}
                      stroke={filled ? "#fbbf24" : "#64748b"}
                      strokeWidth={1.7}
                    />
                  </button>
                );
              })}
            </div>

            {rating === 0 && (
              <p className="mt-3 text-center text-[11px] text-slate-400">
                Tap a star to continue
              </p>
            )}

            {/* 1-3 Stars: Private Owner Feedback Inbox */}
            {isLow && (
              <form onSubmit={handleSendPrivateFeedback} className="mt-6 space-y-3.5">
                <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 p-3 text-center text-xs text-amber-200">
                  <MessageSquareHeart className="mx-auto mb-1 h-4 w-4" />
                  Sorry we didn&apos;t earn 5 stars today. Share privately with our owner so we can improve!
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {LOW_RATING_TAGS.map((tag) => {
                    const active = lowTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleLowTag(tag)}
                        className={`cursor-pointer rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                          active
                            ? "border-amber-300 bg-amber-300/20 text-amber-200"
                            : "border-white/15 bg-white/5 text-slate-300"
                        }`}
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
                  placeholder="Tell us what went wrong..."
                  className="w-full rounded-xl border border-white/15 bg-black/30 p-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={feedbackName}
                    onChange={(e) => setFeedbackName(e.target.value)}
                    placeholder="Your name (optional)"
                    className="h-9 rounded-xl border border-white/15 bg-black/30 px-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                  />
                  <input
                    value={feedbackPhone}
                    onChange={(e) => setFeedbackPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="h-9 rounded-xl border border-white/15 bg-black/30 px-3 text-xs text-white placeholder:text-slate-500 focus:border-amber-300 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting || (!feedbackText.trim() && lowTags.length === 0)}
                  className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-bold text-slate-950 transition active:scale-[0.98] disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {submitting ? "Sending…" : "Send Private Feedback"}
                </button>

                {/* Subtle Google link kept accessible for policy safety */}
                {googleReviewUrl && (
                  <div className="pt-1 text-center">
                    <a
                      href={googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-slate-400 underline underline-offset-4 hover:text-slate-200"
                    >
                      Prefer to post directly on Google?
                    </a>
                  </div>
                )}
              </form>
            )}

            {/* 4-5 Stars: Smart Unique Review Helper + Google + Dashboard */}
            {isHigh && (
              <div className="mt-6 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                    <Sparkles className="h-3.5 w-3.5" />
                    {aiLoading ? "Writing fresh AI review…" : aiSource === "gemini" ? "AI Crafted Review" : "Suggested Review"}
                  </span>
                  <div className="inline-flex rounded-lg border border-white/15 bg-black/30 p-0.5 text-[10px] font-semibold">
                    {(["english", "hinglish", "hindi"] as ReviewLanguage[]).map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        onClick={() => setLanguage(lang)}
                        className={`cursor-pointer rounded-md px-2 py-1 capitalize transition ${
                          language === lang
                            ? "bg-amber-400 text-slate-950"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        {lang}
                      </button>
                    ))}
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
                          className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium capitalize transition ${
                            active
                              ? "border-teal-300 bg-teal-400/20 text-teal-200"
                              : "border-white/15 bg-white/5 text-slate-300"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                )}

                <textarea
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  className="w-full rounded-xl border border-white/15 bg-black/30 p-3 text-xs leading-relaxed text-white focus:border-amber-300 focus:outline-none"
                />

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setNonce((n) => n + 1)}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/10 active:scale-95"
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> New Idea
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyAndOpenGoogle}
                    disabled={submitting}
                    className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 text-xs font-bold text-slate-950 shadow-lg transition active:scale-[0.98] disabled:opacity-60"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {submitting
                      ? "Opening…"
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
                      className="text-[11px] text-slate-400 underline underline-offset-4 hover:text-slate-200"
                    >
                      Write my own review on Google →
                    </a>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        <div className="mt-6 text-center text-[10px] font-medium text-slate-500">
          Powered by TapSync · synchAD
        </div>
      </div>
    </div>
  );
}
