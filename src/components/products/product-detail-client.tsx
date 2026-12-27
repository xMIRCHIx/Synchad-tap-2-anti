"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Link2,
  QrCode,
  Nfc,
  UserCheck,
  BarChart3,
  ExternalLink,
  Save,
  Trash2,
  History,
  RotateCcw,
  Printer,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  Badge,
  Input,
  Label,
  Select,
  Textarea,
  Switch,
  CopyIconButton,
} from "@/components/ui/primitives";
import { QrStudio } from "@/components/products/qr-studio";
import { NfcProgrammer } from "@/components/products/nfc-programmer";
import {
  InteractionsChart,
  ChannelSplitChart,
} from "@/components/dashboard/overview-charts";
import {
  deleteProductsAction,
  resetProductStatsAction,
  toggleProductStatusAction,
  updateProductDestinationAction,
  updateProductDetailsAction,
} from "@/lib/actions";
import { adminSaveProductGoogleReviewUrlAction } from "@/lib/portal-actions";
import {
  DEFAULT_QR_CONFIG,
  PAYMENT_STATUS_META,
  PRODUCT_TYPES,
  getProductTypeMeta,
} from "@/lib/constants";
import {
  buildNfcLink,
  buildQrLink,
  formatCurrency,
  formatNumber,
  formatRelativeTime,
} from "@/lib/utils";
import type {
  AnalyticsSeriesPoint,
  Customer,
  PaymentStatus,
  Product,
  ProductType,
  QrPreset,
  ScanEvent,
  UrlChangeLog,
  WorkspaceSettings,
} from "@/types/database";

type TabId = "links" | "qr" | "nfc" | "crm" | "analytics";

export function ProductDetailClient({
  product,
  customers,
  presets,
  series,
  events,
  history,
  initialGoogleReviewUrl = "",
  settings,
  baseUrl,
}: {
  product: Product;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  presets: QrPreset[];
  series: AnalyticsSeriesPoint[];
  events: ScanEvent[];
  history: UrlChangeLog[];
  initialGoogleReviewUrl?: string;
  settings: WorkspaceSettings;
  baseUrl: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState<TabId>("links");
  const [status, setStatus] = React.useState(product.status);
  const [nfcWritten, setNfcWritten] = React.useState(product.nfc_written);
  const [qrPrinted, setQrPrinted] = React.useState(product.qr_printed);
  const [delivered, setDelivered] = React.useState(product.delivered);

  // Destination state
  const [useSeparate, setUseSeparate] = React.useState(product.use_separate_urls);
  const [destUrl, setDestUrl] = React.useState(product.destination_url || "");
  const [qrUrl, setQrUrl] = React.useState(product.qr_url || "");
  const [nfcUrl, setNfcUrl] = React.useState(product.nfc_url || "");
  const [savingLinks, setSavingLinks] = React.useState(false);

  // Smart Review helper link + final Google Review destination URL
  const smartReviewUrl = `${baseUrl.replace(/\/+$/, "")}/r/${product.qr_short_code}`;
  const [googleReviewUrl, setGoogleReviewUrl] = React.useState(initialGoogleReviewUrl);
  const [savedGoogleUrl, setSavedGoogleUrl] = React.useState(initialGoogleReviewUrl);
  const [showGoogleBox, setShowGoogleBox] = React.useState(
    Boolean(initialGoogleReviewUrl) || (product.destination_url || "").includes("/r/")
  );
  const [savingGoogleUrl, setSavingGoogleUrl] = React.useState(false);

  // CRM & Financials state
  const [name, setName] = React.useState(product.name);
  const [productType, setProductType] = React.useState<ProductType>(product.product_type);
  const [customerId, setCustomerId] = React.useState(product.customer_id || "");
  const [sellingPrice, setSellingPrice] = React.useState(String(product.selling_price));
  const [costPrice, setCostPrice] = React.useState(String(product.cost_price));
  const [amountPaid, setAmountPaid] = React.useState(String(product.amount_paid));
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(
    product.payment_status
  );
  const [notes, setNotes] = React.useState(product.notes || "");
  const [savingCrm, setSavingCrm] = React.useState(false);

  const qrLink = buildQrLink(product.qr_short_code, baseUrl);
  const nfcLink = buildNfcLink(product.nfc_short_code, baseUrl);
  const typeMeta = getProductTypeMeta(productType);
  const payMeta = PAYMENT_STATUS_META[paymentStatus];
  const profit = (Number(sellingPrice) || 0) - (Number(costPrice) || 0);
  const balance = Math.max(
    0,
    (Number(sellingPrice) || 0) -
      (paymentStatus === "paid" ? Number(sellingPrice) || 0 : Number(amountPaid) || 0)
  );

  async function handleToggleStatus() {
    const next = status === "active" ? "inactive" : "active";
    setStatus(next);
    const res = await toggleProductStatusAction(product.id, next);
    if (res.error) {
      setStatus(status);
      toast.error(res.error);
    } else {
      toast.success(`Product marked ${next}`);
      router.refresh();
    }
  }

  async function handleSaveGoogleUrlOnly() {
    setSavingGoogleUrl(true);
    const res = await adminSaveProductGoogleReviewUrlAction(product.id, googleReviewUrl, name);
    setSavingGoogleUrl(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      const next = res.google_review_url || "";
      setGoogleReviewUrl(next);
      setSavedGoogleUrl(next);
      toast.success(next ? "Google Review link saved for Smart Review page!" : "Google Review link cleared");
      router.refresh();
    }
  }

  async function handleSaveLinks(e: React.FormEvent) {
    e.preventDefault();
    setSavingLinks(true);
    const res = await updateProductDestinationAction(product.id, {
      use_separate_urls: useSeparate,
      destination_url: destUrl,
      qr_url: qrUrl,
      nfc_url: nfcUrl,
      status,
    });
    if (res.error) {
      setSavingLinks(false);
      toast.error(res.error);
      return;
    }

    // Also auto-sync inline Google Review URL if modified
    if (googleReviewUrl.trim() !== savedGoogleUrl.trim()) {
      const gRes = await adminSaveProductGoogleReviewUrlAction(product.id, googleReviewUrl, name);
      if (gRes.error) {
        setSavingLinks(false);
        toast.error(gRes.error);
        return;
      }
      const next = gRes.google_review_url || "";
      setGoogleReviewUrl(next);
      setSavedGoogleUrl(next);
    }

    setSavingLinks(false);
    toast.success("Destination updated — live instantly on next scan/tap!");
    router.refresh();
  }

  async function handleSaveCrm(e: React.FormEvent) {
    e.preventDefault();
    setSavingCrm(true);
    const sell = Number(sellingPrice) || 0;
    const paid =
      paymentStatus === "paid"
        ? sell
        : paymentStatus === "unpaid"
          ? 0
          : Number(amountPaid) || 0;
    const res = await updateProductDetailsAction(product.id, {
      name,
      product_type: productType,
      customer_id: customerId || null,
      selling_price: sell,
      cost_price: Number(costPrice) || 0,
      amount_paid: paid,
      payment_status: paymentStatus,
      nfc_written: nfcWritten,
      qr_printed: qrPrinted,
      delivered,
      notes: notes || null,
    });
    setSavingCrm(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Product details saved");
      router.refresh();
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Delete ${product.product_code}? This cannot be undone.`)) return;
    const res = await deleteProductsAction([product.id]);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Product deleted");
      router.push("/products");
    }
  }

  const tabs: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "links", label: "Destinations & Links", icon: Link2 },
    { id: "qr", label: "QR Studio", icon: QrCode },
    { id: "nfc", label: "NFC Programmer", icon: Nfc },
    { id: "crm", label: "Customer & Pricing", icon: UserCheck },
    { id: "analytics", label: "Analytics", icon: BarChart3 },
  ];

  // OS breakdown for analytics tab
  const osBreakdown = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of events) {
      counts[ev.os || "Other"] = (counts[ev.os || "Other"] || 0) + 1;
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [events]);

  return (
    <div className="space-y-6">
      {/* Top breadcrumb + header */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            href="/products"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Products
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-lg bg-surface-muted px-2.5 py-1 font-mono text-xs font-semibold text-foreground border border-border">
              {product.product_code}
            </span>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">
              {name}
            </h1>
            <Badge className={typeMeta.badgeClass}>{typeMeta.shortLabel}</Badge>
            <Badge className={payMeta.badgeClass}>{payMeta.label}</Badge>
          </div>
          <p className="mt-1 text-xs text-muted">
            {formatNumber(product.qr_scan_count)} QR scans ·{" "}
            {formatNumber(product.nfc_tap_count)} NFC taps · Last activity:{" "}
            {formatRelativeTime(product.last_scanned_at)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 h-9">
            <span
              className={`h-2 w-2 rounded-full ${
                status === "active" ? "bg-emerald-500" : "bg-zinc-400"
              }`}
            />
            <span className="text-xs font-medium text-foreground capitalize">{status}</span>
            <Switch
              checked={status === "active"}
              onCheckedChange={handleToggleStatus}
              label="Toggle active status"
            />
          </div>
          <Link
            href={`/designs?ids=${product.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink hover:bg-accent-hover"
          >
            <Sparkles className="h-3.5 w-3.5" /> Stand Design PNG
          </Link>
          <Link
            href={`/print-studio?ids=${product.id}`}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            <Printer className="h-3.5 w-3.5" /> Print Studio
          </Link>
          <Button variant="ghost" size="icon" onClick={handleDelete} title="Delete product">
            <Trash2 className="h-4 w-4 text-rose-500" />
          </Button>
        </div>
      </div>

      {/* Permanent links summary strip */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <Card className="flex items-center justify-between gap-3 p-4 border-teal-500/20">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-qr">
              <QrCode className="h-3.5 w-3.5" /> Permanent QR Link
            </div>
            <div className="mt-1 truncate font-mono text-xs text-foreground">{qrLink}</div>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <CopyIconButton value={qrLink} label="QR link" className="h-8 w-8 border border-border bg-surface" />
            <a
              href={qrLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted hover:text-foreground"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>

        <Card className="flex items-center justify-between gap-3 p-4 border-blue-500/20">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-nfc">
              <Nfc className="h-3.5 w-3.5" /> Permanent NFC Link
            </div>
            <div className="mt-1 truncate font-mono text-xs text-foreground">{nfcLink}</div>
          </div>
          <div className="flex shrink-0 gap-1.5">
            <CopyIconButton value={nfcLink} label="NFC link" className="h-8 w-8 border border-border bg-surface" />
            <a
              href={nfcLink}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-muted hover:text-foreground"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-border pb-px">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`relative inline-flex shrink-0 cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors ${
                active ? "text-accent" : "text-muted hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {active && (
                <motion.span
                  layoutId="product-tab-underline"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  className="absolute right-2 bottom-0 left-2 h-0.5 rounded-full bg-accent"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {tab === "links" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-7">
            <form onSubmit={handleSaveLinks} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    Dynamic Destination Control
                  </h3>
                  <p className="mt-0.5 text-xs text-muted">
                    Update anytime — customers immediately redirect via HTTP 307 with zero ads or delay.
                  </p>
                </div>
                <div className="flex items-center gap-2 rounded-full border border-border bg-surface-muted/50 px-3 py-1">
                  <span className="text-xs font-medium text-muted">Separate URLs</span>
                  <Switch
                    checked={useSeparate}
                    onCheckedChange={setUseSeparate}
                    label="Use separate URLs"
                  />
                </div>
              </div>

              {!useSeparate ? (
                <div>
                  <Label htmlFor="dest-shared">Shared Destination URL (QR + NFC)</Label>
                  <Input
                    id="dest-shared"
                    value={destUrl}
                    onChange={(e) => setDestUrl(e.target.value)}
                    placeholder={typeMeta.placeholderUrl}
                    className="font-mono text-xs"
                  />
                  <p className="mt-1.5 text-[11px] text-muted">
                    Supports <code className="font-mono">https://</code>,{" "}
                    <code className="font-mono">http://</code>,{" "}
                    <code className="font-mono">tel:</code>,{" "}
                    <code className="font-mono">mailto:</code>, and{" "}
                    <code className="font-mono">upi://</code> links.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <Label htmlFor="dest-qr" className="text-qr">
                      QR Code Destination URL
                    </Label>
                    <Input
                      id="dest-qr"
                      value={qrUrl}
                      onChange={(e) => setQrUrl(e.target.value)}
                      placeholder={typeMeta.placeholderUrl}
                      className="font-mono text-xs"
                    />
                  </div>
                  <div>
                    <Label htmlFor="dest-nfc" className="text-nfc">
                      NFC Tag Destination URL
                    </Label>
                    <Input
                      id="dest-nfc"
                      value={nfcUrl}
                      onChange={(e) => setNfcUrl(e.target.value)}
                      placeholder={typeMeta.placeholderUrl}
                      className="font-mono text-xs"
                    />
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-border bg-surface-muted/45 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-foreground">
                    1-Click Connected Modules for {product.product_code}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CopyIconButton
                      value={smartReviewUrl}
                      label="Smart Review link"
                      className="h-7 w-7 rounded-full border border-border bg-surface"
                    />
                    <a
                      href={smartReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Preview Smart Review Dashboard (/r/)"
                      className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-surface px-2.5 text-[11px] font-medium text-muted hover:text-foreground"
                    >
                      Test /r/ <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setUseSeparate(false);
                      setDestUrl(smartReviewUrl);
                      setShowGoogleBox(true);
                      toast.info("Smart Review Page URL filled — add Google Review link below & Save!");
                    }}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                      (destUrl || "").includes(`/r/${product.qr_short_code}`)
                        ? "border-accent bg-accent-soft text-accent"
                        : "border-border-strong bg-surface text-foreground hover:border-accent hover:text-accent"
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-accent" /> Use Smart Review Page (/r/{product.qr_short_code})
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowGoogleBox((v) => !v)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
                      savedGoogleUrl
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-border-strong bg-surface text-foreground hover:border-accent hover:text-accent"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {savedGoogleUrl ? "Google Review Link ✓" : "Set Google Review Link"}
                  </button>

                  <Link
                    href={`/hubs?productId=${product.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:border-accent hover:text-accent"
                  >
                    <Link2 className="h-3.5 w-3.5 text-accent" />
                    {(destUrl || "").includes("/h/") ? "Edit Linked Multi-Link Hub →" : "Attach / Build Link Hub →"}
                  </Link>

                  <Link
                    href={`/portal-admin?productId=${product.id}&tab=profiles`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-xs font-semibold text-foreground hover:border-accent hover:text-accent"
                  >
                    <UserCheck className="h-3.5 w-3.5 text-accent" /> Client Login &amp; AI Review Setup →
                  </Link>
                </div>

                {showGoogleBox && (
                  <div className="space-y-2 rounded-xl border border-accent/25 bg-accent-soft/50 p-3">
                    <label
                      htmlFor="product-google-review-url"
                      className="block text-[11px] font-semibold text-foreground"
                    >
                      Final Destination Google Review URL (opened after 4–5★ rating on /r/{product.qr_short_code}):
                    </label>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <Input
                        id="product-google-review-url"
                        value={googleReviewUrl}
                        onChange={(e) => setGoogleReviewUrl(e.target.value)}
                        placeholder="https://g.page/r/.../review  OR  https://search.google.com/local/writereview?placeid=..."
                        className="h-8.5 flex-1 bg-surface font-mono text-[11px]"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        loading={savingGoogleUrl}
                        onClick={handleSaveGoogleUrlOnly}
                        className="h-8.5 shrink-0 px-3 text-xs"
                      >
                        <Save className="h-3.5 w-3.5" /> Save Google Link
                      </Button>
                    </div>
                    <p className="text-[11px] text-muted">
                      Step 1: <code className="font-mono text-accent">/r/{product.qr_short_code}</code> (1–3★ private feedback) → Step 2: 4–5★ opens the Google Review link above.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
                <Button type="submit" variant="primary" loading={savingLinks}>
                  <Save className="h-4 w-4" /> Save &amp; Update Live Redirect
                </Button>
              </div>
            </form>
          </Card>

          {/* Change History */}
          <Card className="p-6 lg:col-span-5">
            <div className="mb-4 flex items-center gap-2">
              <History className="h-4 w-4 text-muted" />
              <h3 className="text-sm font-semibold text-foreground">Change History</h3>
            </div>
            {history.length === 0 ? (
              <p className="py-8 text-center text-xs text-muted">
                No URL or status changes recorded yet.
              </p>
            ) : (
              <div className="space-y-3 max-h-[360px] overflow-y-auto pr-1">
                {history.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-border bg-surface-muted/35 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase text-muted">
                        {log.field.replace(/_/g, " ")}
                      </span>
                      <span className="text-[10px] text-muted">
                        {formatRelativeTime(log.changed_at)}
                      </span>
                    </div>
                    <div className="mt-1.5 break-all font-mono text-[11px] text-foreground">
                      {log.new_value || <span className="italic text-muted">(empty)</span>}
                    </div>
                    {log.old_value &&
                      (log.field === "destination_url" ||
                        log.field === "qr_url" ||
                        log.field === "nfc_url") && (
                        <button
                          type="button"
                          onClick={() => {
                            if (log.field === "destination_url") {
                              setUseSeparate(false);
                              setDestUrl(log.old_value || "");
                            } else if (log.field === "qr_url") {
                              setUseSeparate(true);
                              setQrUrl(log.old_value || "");
                            } else if (log.field === "nfc_url") {
                              setUseSeparate(true);
                              setNfcUrl(log.old_value || "");
                            }
                            toast.info("Loaded previous URL — click Save to revert");
                          }}
                          className="mt-2 inline-flex cursor-pointer items-center gap-1 text-[11px] font-medium text-accent hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" /> Load previous URL
                        </button>
                      )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {tab === "qr" && (
        <QrStudio
          productId={product.id}
          productCode={product.product_code}
          qrLink={qrLink}
          initialConfig={product.qr_config || settings.default_qr_config || DEFAULT_QR_CONFIG}
          presets={presets}
          batchId={product.batch_id}
          batchName={product.batches?.name ?? null}
        />
      )}

      {tab === "nfc" && (
        <NfcProgrammer
          productId={product.id}
          productCode={product.product_code}
          nfcLink={nfcLink}
          nfcWritten={nfcWritten}
          onWrittenChange={setNfcWritten}
        />
      )}

      {tab === "crm" && (
        <form onSubmit={handleSaveCrm} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <Card className="p-6 lg:col-span-8 space-y-4">
            <h3 className="text-base font-semibold text-foreground">
              Customer Assignment &amp; Pricing
            </h3>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="crm-name">Product name</Label>
                <Input
                  id="crm-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="crm-type">Product type</Label>
                <Select
                  id="crm-type"
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as ProductType)}
                >
                  {PRODUCT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="crm-customer">Customer</Label>
                <Select
                  id="crm-customer"
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                >
                  <option value="">Unassigned stock</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.business_name ? `${c.business_name} (${c.name})` : c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="crm-pay">Payment status</Label>
                <Select
                  id="crm-pay"
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                >
                  <option value="unpaid">Unpaid</option>
                  <option value="partial">Partial</option>
                  <option value="paid">Paid</option>
                  <option value="refunded">Refunded</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <Label htmlFor="crm-sell">Selling price ({settings.currency_symbol})</Label>
                <Input
                  id="crm-sell"
                  type="number"
                  min="0"
                  step="0.01"
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="crm-cost">Cost price ({settings.currency_symbol})</Label>
                <Input
                  id="crm-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="crm-paid">Amount paid ({settings.currency_symbol})</Label>
                <Input
                  id="crm-paid"
                  type="number"
                  min="0"
                  step="0.01"
                  disabled={paymentStatus === "paid"}
                  value={paymentStatus === "paid" ? sellingPrice : amountPaid}
                  onChange={(e) => setAmountPaid(e.target.value)}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="crm-notes">Order notes</Label>
              <Textarea
                id="crm-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Acrylic finish, custom logo notes, shipping info..."
              />
            </div>

            <div className="flex justify-end border-t border-border pt-4">
              <Button type="submit" variant="primary" loading={savingCrm}>
                <Save className="h-4 w-4" /> Save Changes
              </Button>
            </div>
          </Card>

          <div className="space-y-4 lg:col-span-4">
            <Card className="p-5 space-y-3">
              <h4 className="text-sm font-semibold text-foreground">Profit Summary</h4>
              <div className="space-y-2 text-xs tabular-nums">
                <div className="flex justify-between">
                  <span className="text-muted">Selling Price</span>
                  <span className="font-medium text-foreground">
                    {formatCurrency(Number(sellingPrice) || 0, settings.currency_symbol, settings.currency_code)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Cost Price</span>
                  <span className="font-medium text-foreground">
                    {formatCurrency(Number(costPrice) || 0, settings.currency_symbol, settings.currency_code)}
                  </span>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <span className="font-medium text-foreground">Net Profit</span>
                  <span
                    className={`font-semibold ${
                      profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
                    }`}
                  >
                    {formatCurrency(profit, settings.currency_symbol, settings.currency_code)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted">Balance Due</span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {formatCurrency(balance, settings.currency_symbol, settings.currency_code)}
                  </span>
                </div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <h4 className="text-sm font-semibold text-foreground">Production Checklist</h4>
              <ChecklistRow
                label="NFC tag written"
                checked={nfcWritten}
                onChange={setNfcWritten}
              />
              <ChecklistRow
                label="QR stand/card printed"
                checked={qrPrinted}
                onChange={setQrPrinted}
              />
              <ChecklistRow
                label="Delivered to customer"
                checked={delivered}
                onChange={setDelivered}
              />
            </Card>
          </div>
        </form>
      )}

      {tab === "analytics" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <Card className="p-5 lg:col-span-2">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">
                    Daily Activity (Last 30 Days)
                  </h3>
                  <p className="text-xs text-muted">
                    Scans vs taps for {product.product_code}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    if (
                      !window.confirm(
                        `Clear all test scans & NFC taps for ${product.product_code} and reset counters to 0?`
                      )
                    ) {
                      return;
                    }
                    const res = await resetProductStatsAction(product.id);
                    if (res.error) toast.error(res.error);
                    else {
                      toast.success("Test scan & tap counters reset to 0");
                      router.refresh();
                    }
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Test Counts
                </Button>
              </div>
              <InteractionsChart data={series} />
            </Card>
            <Card className="p-5 space-y-5">
              <div>
                <h3 className="mb-3 text-sm font-semibold text-foreground">Channel Split</h3>
                <ChannelSplitChart
                  qrScans={Number(product.qr_scan_count)}
                  nfcTaps={Number(product.nfc_tap_count)}
                />
              </div>
              <div className="border-t border-border pt-4">
                <h4 className="mb-2 text-xs font-semibold text-foreground">Top Devices (OS)</h4>
                {osBreakdown.length === 0 ? (
                  <p className="text-xs text-muted">No scan events yet.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {osBreakdown.map(([os, count]) => (
                      <div key={os} className="flex justify-between tabular-nums">
                        <span className="text-muted">{os}</span>
                        <span className="font-medium text-foreground">{count}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-border px-5 py-3.5">
              <h3 className="text-sm font-semibold text-foreground">Recent Scans &amp; Taps</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-surface-muted/50 text-[11px] uppercase text-muted">
                  <tr>
                    <th className="px-5 py-2.5">Channel</th>
                    <th className="px-4 py-2.5">Time</th>
                    <th className="px-4 py-2.5">Device</th>
                    <th className="px-4 py-2.5">OS</th>
                    <th className="px-4 py-2.5">Browser</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-muted">
                        Scan the QR code or tap the NFC link to see live telemetry here.
                      </td>
                    </tr>
                  ) : (
                    events.map((ev) => (
                      <tr key={ev.id}>
                        <td className="px-5 py-2.5">
                          <Badge
                            className={
                              ev.channel === "nfc"
                                ? "border-blue-500/20 bg-nfc-soft text-nfc"
                                : "border-teal-500/20 bg-qr-soft text-qr"
                            }
                          >
                            {ev.channel.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5 text-muted">
                          {new Date(ev.scanned_at).toLocaleString("en-IN")}
                        </td>
                        <td className="px-4 py-2.5 capitalize">{ev.device_type}</td>
                        <td className="px-4 py-2.5">{ev.os}</td>
                        <td className="px-4 py-2.5">{ev.browser}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

function ChecklistRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex w-full cursor-pointer items-center justify-between rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors ${
        checked
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "border-border bg-surface-muted/40 text-muted hover:text-foreground"
      }`}
    >
      <span>{label}</span>
      <CheckCircle2
        className={`h-4 w-4 ${checked ? "opacity-100" : "opacity-30"}`}
      />
    </button>
  );
}
