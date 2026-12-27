"use client";

import * as React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  KeyRound,
  Link2,
  MessageSquareWarning,
  Plus,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input, Label, Select, Switch, Textarea } from "@/components/ui/primitives";
import {
  adminActivateReviewHelperOnCardAction,
  adminCreatePortalAccountAction,
  adminDeletePortalAccountAction,
  adminDeleteReviewAction,
  adminResetPortalPasswordAction,
  adminSaveReviewProfileAction,
  adminTogglePortalAccountAction,
  adminToggleReviewStatusAction,
  analyzeWebsiteForReviewAction,
} from "@/lib/portal-actions";
import { BUSINESS_CATEGORIES, type ReviewLanguage } from "@/lib/review-generator";
import { cn } from "@/lib/utils";

interface AccountRow {
  id: string;
  login_id: string;
  account_type: "card" | "customer";
  product_id: string | null;
  customer_id: string | null;
  display_name: string | null;
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

interface MiniProduct {
  id: string;
  product_code: string;
  name: string;
  qr_short_code: string;
  nfc_short_code: string;
  destination_url: string | null;
  customer_id: string | null;
}

interface MiniCustomer {
  id: string;
  name: string;
  business_name: string | null;
  phone: string | null;
}

interface ReviewProfileRow {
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

interface ReviewRow {
  id: string;
  product_id: string;
  customer_id: string | null;
  rating: number;
  tags: string[];
  review_text: string | null;
  reviewer_name: string | null;
  reviewer_phone: string | null;
  routed_to: "internal" | "google";
  status: "new" | "resolved";
  created_at: string;
}

export function PortalAdminClient({
  initialAccounts,
  products,
  customers,
  initialProfiles,
  initialReviews,
  baseUrl,
  tableMissing,
}: {
  initialAccounts: AccountRow[];
  products: MiniProduct[];
  customers: MiniCustomer[];
  initialProfiles: ReviewProfileRow[];
  initialReviews: ReviewRow[];
  baseUrl: string;
  tableMissing: boolean;
}) {
  const searchParams = useSearchParams();
  const [tab, setTab] = React.useState<"logins" | "reviews" | "profiles">("logins");
  const [accounts, setAccounts] = React.useState<AccountRow[]>(initialAccounts);
  const [reviews, setReviews] = React.useState<ReviewRow[]>(initialReviews);
  const [profiles, setProfiles] = React.useState<ReviewProfileRow[]>(initialProfiles);

  // Create Login Form
  const [accountType, setAccountType] = React.useState<"card" | "customer">("card");
  const [productId, setProductId] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [loginId, setLoginId] = React.useState("");
  const [customPass, setCustomPass] = React.useState("");
  const [displayName, setDisplayName] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  // Last created / reset credentials banner (plaintext shown ONCE for easy WhatsApp copy)
  const [lastCreds, setLastCreds] = React.useState<{
    loginId: string;
    password: string;
    name: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = React.useState(false);

  // Reviews filter
  const [ratingFilter, setRatingFilter] = React.useState<"all" | "low" | "high">("all");

  // Review Profile Editor
  const [editProdId, setEditProdId] = React.useState<string>(products[0]?.id ?? "");
  const selectedProd = products.find((p) => p.id === editProdId) ?? null;
  const [profBusinessName, setProfBusinessName] = React.useState("");
  const [profCategory, setProfCategory] = React.useState("cafe_restaurant");
  const [profHighlights, setProfHighlights] = React.useState(
    BUSINESS_CATEGORIES[0].defaultHighlights.join(", ")
  );
  const [profLanguage, setProfLanguage] = React.useState<ReviewLanguage>("english");
  const [profGoogleUrl, setProfGoogleUrl] = React.useState("");
  const [profWebsiteUrl, setProfWebsiteUrl] = React.useState("");
  const [profAbout, setProfAbout] = React.useState("");
  const [profGeminiKey, setProfGeminiKey] = React.useState("");
  const [profSaving, setProfSaving] = React.useState(false);
  const [autofilling, setAutofilling] = React.useState(false);

  const activeProfile = profiles.find((pr) => pr.product_id === editProdId) ?? null;

  // Support deep-linking from Link Hubs or Products (?productId=...&tab=profiles)
  React.useEffect(() => {
    const qp = searchParams.get("productId");
    const qt = searchParams.get("tab");
    if (qp && products.some((p) => p.id === qp)) {
      setEditProdId(qp);
      setProductId(qp);
      const prod = products.find((p) => p.id === qp);
      if (prod) {
        setLoginId(prod.product_code.toLowerCase());
        setDisplayName(prod.name);
      }
      if (qt === "profiles" || qt === "logins" || qt === "reviews") {
        setTab(qt);
      } else {
        setTab("profiles");
      }
    }
  }, [searchParams, products]);

  React.useEffect(() => {
    if (!selectedProd) return;
    const existing = profiles.find((pr) => pr.product_id === selectedProd.id);
    if (existing) {
      setProfBusinessName(existing.business_name);
      setProfCategory(existing.category);
      setProfHighlights((existing.highlights || []).join(", "));
      setProfLanguage(existing.language);
      setProfGoogleUrl(existing.google_review_url || "");
      setProfWebsiteUrl(existing.website_url || "");
      setProfAbout(existing.about_business || "");
      setProfGeminiKey("");
    } else {
      const cust = customers.find((c) => c.id === selectedProd.customer_id);
      setProfBusinessName(cust?.business_name || cust?.name || selectedProd.name);
      setProfCategory("general");
      setProfHighlights("great service, friendly staff, clean place, value for money");
      setProfLanguage("english");
      setProfGoogleUrl(
        selectedProd.destination_url && !selectedProd.destination_url.includes("/r/")
          ? selectedProd.destination_url
          : ""
      );
      setProfWebsiteUrl("");
      setProfAbout("");
      setProfGeminiKey("");
    }
  }, [editProdId, selectedProd, profiles, customers]);

  const portalUrl = `${baseUrl.replace(/\/+$/, "")}/portal/login`;
  const lowCount = reviews.filter((r) => r.rating <= 3).length;
  const filteredReviews = reviews.filter((r) =>
    ratingFilter === "low" ? r.rating <= 3 : ratingFilter === "high" ? r.rating >= 4 : true
  );

  async function handleCreateAccount(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await adminCreatePortalAccountAction({
        accountType,
        productId: accountType === "card" ? productId : null,
        customerId: accountType === "customer" ? customerId : null,
        loginId,
        password: customPass || undefined,
        displayName,
      });
      if (res.error || !res.account || !res.plainPassword) {
        toast.error(res.error || "Could not create login.");
        return;
      }
      setAccounts((prev) => [res.account as AccountRow, ...prev]);
      setLastCreds({
        loginId: res.account.login_id,
        password: res.plainPassword,
        name: res.account.display_name || res.account.login_id,
      });
      setLoginId("");
      setCustomPass("");
      setDisplayName("");
      toast.success(`Portal login "${res.account.login_id}" created!`);
    } finally {
      setCreating(false);
    }
  }

  async function handleResetPassword(acc: AccountRow) {
    const res = await adminResetPortalPasswordAction(acc.id);
    if (res.error || !res.plainPassword) {
      toast.error(res.error || "Reset failed.");
      return;
    }
    setLastCreds({
      loginId: acc.login_id,
      password: res.plainPassword,
      name: acc.display_name || acc.login_id,
    });
    toast.success("New password generated!");
  }

  async function handleToggleActive(acc: AccountRow) {
    const next = !acc.is_active;
    const res = await adminTogglePortalAccountAction(acc.id, next);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setAccounts((prev) => prev.map((a) => (a.id === acc.id ? { ...a, is_active: next } : a)));
  }

  async function handleDeleteAccount(acc: AccountRow) {
    if (!window.confirm(`Delete portal login "${acc.login_id}"?`)) return;
    const res = await adminDeletePortalAccountAction(acc.id);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
    setLastCreds((prev) => (prev && prev.loginId === acc.login_id ? null : prev));
    toast.success("Portal login deleted");
  }

  async function copyWhatsAppCredentials() {
    if (!lastCreds) return;
    const msg = `Hi ${lastCreds.name}!\nYour Smart Card Client Portal is live:\n\nPortal Link: ${portalUrl}\nLogin ID: ${lastCreds.loginId}\nPassword: ${lastCreds.password}\n\nYou can update your card link & check customer reviews anytime.`;
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedCreds(true);
      toast.success("WhatsApp login message copied!");
      window.setTimeout(() => setCopiedCreds(false), 1800);
    } catch {
      toast.error("Copy failed");
    }
  }

  async function handleSaveProfile(activateOnCard: boolean, clearKey = false) {
    if (!selectedProd) return;
    setProfSaving(true);
    try {
      const res = await adminSaveReviewProfileAction(selectedProd.id, {
        enabled: true,
        business_name: profBusinessName,
        category: profCategory,
        highlights: profHighlights.split(",").map((s) => s.trim()).filter(Boolean),
        language: profLanguage,
        google_review_url: profGoogleUrl,
        website_url: profWebsiteUrl,
        about_business: profAbout,
        gemini_api_key: profGeminiKey || undefined,
        clear_gemini_key: clearKey,
      });
      if (res.error || !res.profile) {
        toast.error(res.error || "Failed to save profile.");
        return;
      }
      setProfGeminiKey("");
      setProfiles((prev) => {
        const idx = prev.findIndex((p) => p.product_id === selectedProd.id);
        if (idx >= 0) return prev.map((p) => (p.product_id === selectedProd.id ? res.profile : p));
        return [...prev, res.profile];
      });
      if (clearKey) {
        toast.success("Client Gemini API key removed.");
        return;
      }
      if (activateOnCard) {
        const isCurrentlyOnHub = (selectedProd.destination_url || "").includes("/h/");
        if (isCurrentlyOnHub) {
          toast.success(
            `Saved! ${selectedProd.product_code} is linked to a Smart Link Hub — its Google Review button already opens /r/${selectedProd.qr_short_code} first!`
          );
        } else {
          const helperUrl = `${baseUrl.replace(/\/+$/, "")}/r/${selectedProd.qr_short_code}`;
          const urlRes = await adminActivateReviewHelperOnCardAction(selectedProd.id, helperUrl);
          if (urlRes.error) {
            toast.error(urlRes.error);
            return;
          }
          toast.success(`Review Helper activated on ${selectedProd.product_code}!`);
        }
      } else {
        toast.success("Review Helper profile saved!");
      }
    } finally {
      setProfSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-serif text-[28px] font-medium leading-tight tracking-tight text-foreground">
              Client Portal &amp; Reviews
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
              <Sparkles className="h-3 w-3" /> Self-Service + AI Reviews
            </span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Give clients their own card/account login (`/portal`), configure business-specific smart review pages (`/r/[code]`), and monitor all 1–5★ feedback.
          </p>
        </div>

        <a
          href="/portal/login"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3.5 text-xs font-semibold text-foreground hover:bg-surface-muted"
        >
          <ExternalLink className="h-3.5 w-3.5" /> Open Client Portal
        </a>
      </div>

      {tableMissing && (
        <Card className="border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-800 dark:text-amber-300">
          <strong>One-time setup needed:</strong> Run{" "}
          <code className="rounded bg-black/10 px-1.5 py-0.5 font-mono">
            supabase/migrations/0006_portal_and_reviews.sql
          </code>{" "}
          in Supabase SQL Editor to activate Client Portal &amp; Smart Reviews.
        </Card>
      )}

      {/* Generated Credentials Banner */}
      {lastCreds && (
        <Card className="border-emerald-500/40 bg-emerald-500/10 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1 text-xs">
              <div className="font-semibold text-emerald-700 dark:text-emerald-300">
                Save / Send these login details now (password is hashed after closing):
              </div>
              <div className="font-mono text-foreground">
                URL: <strong>{portalUrl}</strong> · ID: <strong>{lastCreds.loginId}</strong> · Pass:{" "}
                <strong>{lastCreds.password}</strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="primary" onClick={copyWhatsAppCredentials}>
                {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedCreds ? "Copied!" : "Copy WhatsApp Msg"}
              </Button>
              <Button size="sm" variant="outline" onClick={() => setLastCreds(null)}>
                Dismiss
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "logins", label: `Portal Logins (${accounts.length})`, icon: KeyRound },
          { id: "reviews", label: `Reviews Inbox (${reviews.length})`, icon: MessageSquareWarning, badge: lowCount > 0 ? lowCount : undefined },
          { id: "profiles", label: "Review Helper Setup", icon: Sparkles },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as "logins" | "reviews" | "profiles")}
              className={cn(
                "inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border px-3.5 text-xs font-semibold transition-colors",
                active
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-border bg-surface text-muted hover:text-foreground"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
              {t.badge ? (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {t.badge} low
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* TAB 1: PORTAL LOGINS */}
      {tab === "logins" && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <Card className="p-4 space-y-3.5 xl:col-span-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Plus className="h-4 w-4 text-accent" /> Create Portal Login
            </h2>
            <form onSubmit={handleCreateAccount} className="space-y-3">
              <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface-muted/40 p-1">
                <button
                  type="button"
                  onClick={() => setAccountType("card")}
                  className={cn(
                    "cursor-pointer rounded-md py-1.5 text-xs font-semibold transition",
                    accountType === "card" ? "bg-foreground text-background" : "text-muted"
                  )}
                >
                  Per-Card Login
                </button>
                <button
                  type="button"
                  onClick={() => setAccountType("customer")}
                  className={cn(
                    "cursor-pointer rounded-md py-1.5 text-xs font-semibold transition",
                    accountType === "customer" ? "bg-foreground text-background" : "text-muted"
                  )}
                >
                  Per-Customer (All Cards)
                </button>
              </div>

              {accountType === "card" ? (
                <div>
                  <Label>Select Card *</Label>
                  <Select
                    required
                    value={productId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setProductId(id);
                      const prod = products.find((p) => p.id === id);
                      if (prod) {
                        setLoginId(prod.product_code.toLowerCase());
                        setDisplayName(prod.name);
                      }
                    }}
                  >
                    <option value="">Choose product (TS-0001…)</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.product_code} · {p.name}
                      </option>
                    ))}
                  </Select>
                </div>
              ) : (
                <div>
                  <Label>Select Customer *</Label>
                  <Select
                    required
                    value={customerId}
                    onChange={(e) => {
                      const id = e.target.value;
                      setCustomerId(id);
                      const cust = customers.find((c) => c.id === id);
                      if (cust) {
                        const slug = (cust.business_name || cust.name)
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .slice(0, 24);
                        setLoginId(slug);
                        setDisplayName(cust.business_name || cust.name);
                      }
                    }}
                  >
                    <option value="">Choose customer…</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.business_name || c.name} ({c.name})
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label>Login ID / Username / Email *</Label>
                  <Input
                    required
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    placeholder="ts-0002, royal_chai, or name@synchad.com"
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <Label>Password (blank = auto)</Label>
                  <Input
                    value={customPass}
                    onChange={(e) => setCustomPass(e.target.value)}
                    placeholder="Auto-generate 8 chars"
                    className="font-mono text-xs"
                  />
                </div>
              </div>

              <div>
                <Label>Display Name</Label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Royal Chai Cafe"
                />
              </div>

              <Button type="submit" variant="primary" loading={creating} disabled={tableMissing} className="w-full">
                <UserCheck className="h-4 w-4" /> Create Login &amp; Get Password
              </Button>
            </form>
          </Card>

          <Card className="p-4 space-y-3 xl:col-span-7">
            <h2 className="text-sm font-semibold text-foreground">
              Active Portal Accounts ({accounts.length})
            </h2>

            {accounts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border py-10 text-center text-xs text-muted">
                No portal accounts yet. Create one on the left to share with your first client!
              </div>
            ) : (
              <div className="space-y-2">
                {accounts.map((acc) => {
                  const prod = products.find((p) => p.id === acc.product_id);
                  const cust = customers.find((c) => c.id === acc.customer_id);
                  return (
                    <div
                      key={acc.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-muted/30 p-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {acc.login_id}
                          </span>
                          <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-semibold uppercase text-muted border border-border">
                            {acc.account_type === "card" ? prod?.product_code || "Card" : "Customer"}
                          </span>
                          {!acc.is_active && (
                            <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                              Paused
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-muted">
                          {acc.display_name || cust?.business_name || prod?.name || "—"}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Switch
                          checked={acc.is_active}
                          onCheckedChange={() => handleToggleActive(acc)}
                          label={`Toggle ${acc.login_id}`}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleResetPassword(acc)}
                          title="Reset password"
                        >
                          <RefreshCw className="h-3.5 w-3.5" /> Reset Pass
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDeleteAccount(acc)}
                          title="Delete account"
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* TAB 2: ALL REVIEWS & FEEDBACK */}
      {tab === "reviews" && (
        <Card className="p-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all", label: `All (${reviews.length})` },
              { id: "low", label: `1–3★ Private (${lowCount})` },
              { id: "high", label: `4–5★ Happy (${reviews.length - lowCount})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setRatingFilter(f.id as "all" | "low" | "high")}
                className={cn(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium",
                  ratingFilter === f.id
                    ? "border-foreground bg-foreground text-background"
                    : "border-border bg-surface text-muted"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredReviews.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border py-12 text-center text-xs text-muted">
              No reviews submitted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredReviews.map((r) => {
                const prod = products.find((p) => p.id === r.product_id);
                return (
                  <div
                    key={r.id}
                    className={cn(
                      "rounded-xl border p-3.5 space-y-2",
                      r.rating <= 3
                        ? "border-amber-500/35 bg-amber-500/5"
                        : "border-border bg-surface-muted/25"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {prod?.product_code || "Card"}
                        </span>
                        <span className="text-xs text-muted">{prod?.name}</span>
                        <span className="inline-flex items-center gap-0.5 text-amber-500">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Star
                              key={n}
                              className="h-3.5 w-3.5"
                              fill={n <= r.rating ? "currentColor" : "transparent"}
                            />
                          ))}
                        </span>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                            r.routed_to === "google"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-amber-500/15 text-amber-700 dark:text-amber-300"
                          )}
                        >
                          {r.routed_to === "google" ? "Dashboard + Google" : "Private Only"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const next = r.status === "resolved" ? "new" : "resolved";
                            await adminToggleReviewStatusAction(r.id, next);
                            setReviews((prev) =>
                              prev.map((item) => (item.id === r.id ? { ...item, status: next } : item))
                            );
                          }}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {r.status === "resolved" ? "Resolved" : "Resolve"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            await adminDeleteReviewAction(r.id);
                            setReviews((prev) => prev.filter((item) => item.id !== r.id));
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                    {r.review_text && (
                      <p className="text-xs leading-relaxed text-foreground">{r.review_text}</p>
                    )}
                    <div className="flex flex-wrap gap-3 text-[11px] text-muted">
                      {r.tags?.length > 0 && <span>Tags: {r.tags.join(", ")}</span>}
                      {r.reviewer_name && <span>By: {r.reviewer_name}</span>}
                      {r.reviewer_phone && <span>Phone: {r.reviewer_phone}</span>}
                      <span>{new Date(r.created_at).toLocaleString("en-IN")}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: REVIEW HELPER PROFILES */}
      {tab === "profiles" && (
        <Card className="p-4 sm:p-5 space-y-4 max-w-2xl">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Configure Business-Specific Review Helper (`/r/[code]`)
            </h2>
            <p className="text-xs text-muted">
              Zero API key needed — generates unique, natural English / Hinglish / Hindi reviews tailored to each business!
            </p>
          </div>

          <div>
            <Label>Select Product Card</Label>
            <Select value={editProdId} onChange={(e) => setEditProdId(e.target.value)}>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.product_code} · {p.name}
                </option>
              ))}
            </Select>
          </div>

          {selectedProd && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/45 px-3.5 py-2.5 text-xs">
                <span className="text-muted">
                  Current card target:{" "}
                  <strong className="font-mono text-foreground">
                    {selectedProd.destination_url || "Not set"}
                  </strong>
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/hubs?productId=${selectedProd.id}`}
                    className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
                  >
                    <Link2 className="h-3.5 w-3.5" />
                    {(selectedProd.destination_url || "").includes("/h/")
                      ? "Edit Linked Smart Hub →"
                      : "Create / Link Multi-Link Hub →"}
                  </Link>
                  <span className="text-muted">·</span>
                  <Link
                    href={`/products/${selectedProd.id}`}
                    className="font-semibold text-muted hover:text-foreground hover:underline"
                  >
                    Card Studio →
                  </Link>
                </div>
              </div>

              <div className="rounded-xl border border-accent/25 bg-accent-soft/40 p-3.5 space-y-2">
                <Label className="mb-0 flex items-center gap-1.5">
                  <Globe className="h-3.5 w-3.5 text-accent" />
                  Business Website URL (Optional · Auto-Fill Profile)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    value={profWebsiteUrl}
                    onChange={(e) => setProfWebsiteUrl(e.target.value)}
                    placeholder="https://clientkashop.com"
                    className="font-mono text-xs flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    loading={autofilling}
                    disabled={!profWebsiteUrl.trim()}
                    onClick={async () => {
                      setAutofilling(true);
                      try {
                        const res = await analyzeWebsiteForReviewAction({
                          url: profWebsiteUrl,
                          productId: selectedProd.id,
                          draftGeminiKey: profGeminiKey || undefined,
                          asAdmin: true,
                        });
                        if (res.error || !res.result) {
                          toast.error(res.error || "Could not read website.");
                          return;
                        }
                        setProfWebsiteUrl(res.result.website_url);
                        if (res.result.business_name) setProfBusinessName(res.result.business_name);
                        setProfCategory(res.result.category);
                        setProfHighlights(res.result.highlights.join(", "));
                        if (res.result.about_business) setProfAbout(res.result.about_business);
                        toast.success(
                          res.result.source === "gemini"
                            ? "Auto-filled using AI from website!"
                            : "Auto-filled from website metadata!"
                        );
                      } finally {
                        setAutofilling(false);
                      }
                    }}
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Auto-Fill from Website
                  </Button>
                </div>
                <p className="text-[11px] text-muted">
                  Reads the shop&apos;s normal website to auto-detect category, keywords &amp; short description. (Google Maps/Review links block scraping — paste them below instead.)
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label>Business Name</Label>
                  <Input
                    value={profBusinessName}
                    onChange={(e) => setProfBusinessName(e.target.value)}
                    placeholder="Royal Chai Cafe"
                  />
                </div>
                <div>
                  <Label>Category</Label>
                  <Select
                    value={profCategory}
                    onChange={(e) => {
                      const id = e.target.value;
                      setProfCategory(id);
                      const cat = BUSINESS_CATEGORIES.find((c) => c.id === id);
                      if (cat) setProfHighlights(cat.defaultHighlights.join(", "));
                    }}
                  >
                    {BUSINESS_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <Label>Google Review URL (for 4–5★ button)</Label>
                  <Input
                    value={profGoogleUrl}
                    onChange={(e) => setProfGoogleUrl(e.target.value)}
                    placeholder="https://g.page/r/.../review"
                    className="font-mono text-xs"
                  />
                </div>
                <div>
                  <Label>Default Language</Label>
                  <Select
                    value={profLanguage}
                    onChange={(e) => setProfLanguage(e.target.value as ReviewLanguage)}
                  >
                    <option value="english">English</option>
                    <option value="hinglish">Hinglish</option>
                    <option value="hindi">Hindi</option>
                  </Select>
                </div>
              </div>

              <div>
                <Label>Business Highlights / Keywords (comma-separated)</Label>
                <Input
                  value={profHighlights}
                  onChange={(e) => setProfHighlights(e.target.value)}
                  placeholder="e.g. bridal lehenga, fabric quality OR wedding shoot, photo editing"
                />
                <p className="mt-1 text-[11px] text-muted">
                  Picking a category auto-fills matching keywords. Add exact products/services so reviews stay strictly around this business only!
                </p>
              </div>

              <div>
                <Label>About This Business (1–2 lines · makes AI reviews super genuine)</Label>
                <Textarea
                  rows={2}
                  value={profAbout}
                  onChange={(e) => setProfAbout(e.target.value)}
                  placeholder="e.g. Men's & bridal clothing showroom in Raipur known for pure cotton shirts, custom sherwani fitting & fair prices."
                  maxLength={500}
                />
              </div>

              <div className="rounded-xl border border-border bg-surface-muted/35 p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Label className="mb-0">Client&apos;s Own Gemini API Key (Optional · BYOK)</Label>
                  {activeProfile?.has_gemini_key && (
                    <span className="inline-flex items-center gap-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                      Saved {activeProfile.gemini_key_hint || "key"}
                      <button
                        type="button"
                        onClick={() => handleSaveProfile(false, true)}
                        className="cursor-pointer text-rose-500 underline"
                      >
                        Remove
                      </button>
                    </span>
                  )}
                </div>
                <Input
                  type="password"
                  name="gemini-api-key"
                  autoComplete="new-password"
                  value={profGeminiKey}
                  onChange={(e) => setProfGeminiKey(e.target.value)}
                  placeholder={
                    activeProfile?.has_gemini_key
                      ? "Paste new key to replace existing…"
                      : "AIzaSy… (get free key at aistudio.google.com/apikey)"
                  }
                  className="font-mono text-xs"
                />
                <p className="text-[11px] text-muted">
                  Uses ONLY this client&apos;s free Gemini 2.5 Flash key server-side (never exposed to browser). Leave blank to use built-in free generator!
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <Button variant="outline" loading={profSaving} onClick={() => handleSaveProfile(false)}>
                  Save Profile
                </Button>
                <Button variant="primary" loading={profSaving} onClick={() => handleSaveProfile(true)}>
                  <Sparkles className="h-4 w-4" /> Save &amp; Activate on {selectedProd.product_code}
                </Button>
                <a
                  href={`/r/${selectedProd.qr_short_code}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                >
                  <ExternalLink className="h-3.5 w-3.5" /> Preview `/r/{selectedProd.qr_short_code}`
                </a>
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  );
}
