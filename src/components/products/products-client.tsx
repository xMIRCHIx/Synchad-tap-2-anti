"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Plus,
  Search,
  ExternalLink,
  QrCode,
  Nfc,
  Trash2,
  Download,
  Printer,
  CheckCircle2,
  Layers,
  Filter,
  Pencil,
  SlidersHorizontal,
  PackageCheck,
  RotateCcw,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import {
  Button,
  Input,
  Select,
  Card,
  Badge,
  Switch,
  Modal,
  Label,
  Textarea,
  CopyIconButton,
} from "@/components/ui/primitives";
import { CreateProductModal } from "@/components/products/create-product-modal";
import {
  bulkResetProductStatsAction,
  bulkUpdateProductsAction,
  deleteProductsAction,
  resetProductStatsAction,
  toggleProductStatusAction,
  updateProductDestinationAction,
  updateProductDetailsAction,
} from "@/lib/actions";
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
} from "@/lib/utils";
import {
  buildQrStylingOptions,
  downloadBulkQrZip,
  downloadSingleQrPng,
  downloadSingleQrSvg,
} from "@/lib/qr-export";
import type {
  Batch,
  Customer,
  PaymentStatus,
  Product,
  ProductStatus,
  ProductType,
  WorkspaceSettings,
} from "@/types/database";

export function ProductsClient({
  initialProducts,
  customers,
  batches,
  settings,
  baseUrl,
}: {
  initialProducts: Product[];
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  batches: Pick<Batch, "id" | "name">[];
  settings: WorkspaceSettings;
  baseUrl: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = React.useState<Product[]>(initialProducts);
  React.useEffect(() => {
    setProducts(initialProducts);
  }, [initialProducts]);

  const [createOpen, setCreateOpen] = React.useState(searchParams.get("new") === "1");
  const [search, setSearch] = React.useState("");
  const [typeFilter, setTypeFilter] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [paymentFilter, setPaymentFilter] = React.useState("all");
  const [batchFilter, setBatchFilter] = React.useState(searchParams.get("batch") || "all");
  const [sortBy, setSortBy] = React.useState<"code" | "created" | "name" | "scans" | "price">("code");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const lastClickedIdxRef = React.useRef<number | null>(null);
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = React.useState(false);
  const [qrBusy, setQrBusy] = React.useState(false);

  // Quick Edit Modal
  const [editTarget, setEditTarget] = React.useState<Product | null>(null);
  // Quick QR Preview Modal
  const [qrPreviewTarget, setQrPreviewTarget] = React.useState<Product | null>(null);
  // Bulk Edit Modal
  const [bulkEditOpen, setBulkEditOpen] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (typeFilter !== "all" && p.product_type !== typeFilter) return false;
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (paymentFilter !== "all" && p.payment_status !== paymentFilter) return false;
      if (batchFilter !== "all" && p.batch_id !== batchFilter) return false;
      if (q) {
        const hay = [
          p.product_code,
          p.name,
          p.qr_short_code,
          p.nfc_short_code,
          p.destination_url,
          p.customers?.name,
          p.customers?.business_name,
          p.customers?.phone,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const extractCodeNum = (code: string) => {
      const m = code.match(/(\d+)(?!.*\d)/);
      return m ? Number(m[1]) : 0;
    };

    const sorted = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "code") {
        cmp = extractCodeNum(a.product_code) - extractCodeNum(b.product_code);
        if (cmp === 0) cmp = a.product_code.localeCompare(b.product_code);
      } else if (sortBy === "created") {
        cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (cmp === 0) cmp = extractCodeNum(a.product_code) - extractCodeNum(b.product_code);
      } else if (sortBy === "name") {
        cmp = a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
      } else if (sortBy === "scans") {
        const sa = Number(a.qr_scan_count || 0) + Number(a.nfc_tap_count || 0);
        const sb = Number(b.qr_scan_count || 0) + Number(b.nfc_tap_count || 0);
        cmp = sa - sb;
      } else if (sortBy === "price") {
        cmp = Number(a.selling_price || 0) - Number(b.selling_price || 0);
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return sorted;
  }, [products, search, typeFilter, statusFilter, paymentFilter, batchFilter, sortBy, sortDir]);

  const allSelected =
    filtered.length > 0 && filtered.every((p) => selected.has(p.id));

  function toggleAll() {
    if (allSelected) setSelected(new Set());
    else setSelected(new Set(filtered.map((p) => p.id)));
  }

  function toggleOne(id: string, visibleIdx?: number, shiftKey = false) {
    setSelected((prev) => {
      const next = new Set(prev);
      const willCheck = !prev.has(id);
      if (shiftKey && visibleIdx !== undefined && lastClickedIdxRef.current !== null) {
        const start = Math.min(lastClickedIdxRef.current, visibleIdx);
        const end = Math.max(lastClickedIdxRef.current, visibleIdx);
        for (let i = start; i <= end; i++) {
          const item = filtered[i];
          if (!item) continue;
          if (willCheck) next.add(item.id);
          else next.delete(item.id);
        }
      } else {
        if (willCheck) next.add(id);
        else next.delete(id);
      }
      return next;
    });
    if (visibleIdx !== undefined) lastClickedIdxRef.current = visibleIdx;
  }

  async function handleToggleStatus(product: Product) {
    const prev = product.status;
    const nextStatus = prev === "active" ? "inactive" : "active";
    // Optimistic 0ms UI flip
    setProducts((list) =>
      list.map((item) => (item.id === product.id ? { ...item, status: nextStatus } : item))
    );
    const res = await toggleProductStatusAction(product.id, nextStatus);
    if (res.error) {
      setProducts((list) =>
        list.map((item) => (item.id === product.id ? { ...item, status: prev } : item))
      );
      toast.error(res.error);
    } else {
      toast.success(
        nextStatus === "active"
          ? `${product.product_code} is LIVE`
          : `${product.product_code} paused (redirects stopped)`
      );
    }
  }

  async function handleInlineToggle(
    product: Product,
    field: "nfc_written" | "qr_printed" | "delivered",
    label: string
  ) {
    const nextVal = !product[field];
    // Optimistic 0ms UI flip
    setProducts((list) =>
      list.map((item) => (item.id === product.id ? { ...item, [field]: nextVal } : item))
    );
    const res = await updateProductDetailsAction(product.id, { [field]: nextVal });
    if (res.error) {
      setProducts((list) =>
        list.map((item) => (item.id === product.id ? { ...item, [field]: !nextVal } : item))
      );
      toast.error(res.error);
    } else {
      toast.success(`${product.product_code} · ${label} ${nextVal ? "done" : "pending"}`);
    }
  }

  async function handleInlinePayment(product: Product, nextStatus: PaymentStatus) {
    const prevStatus = product.payment_status;
    const prevPaid = product.amount_paid;
    const nextPaid =
      nextStatus === "paid"
        ? Number(product.selling_price)
        : nextStatus === "unpaid"
          ? 0
          : Number(product.amount_paid);
    // Optimistic 0ms UI flip
    setProducts((list) =>
      list.map((item) =>
        item.id === product.id
          ? { ...item, payment_status: nextStatus, amount_paid: nextPaid }
          : item
      )
    );
    const res = await updateProductDetailsAction(product.id, {
      payment_status: nextStatus,
      amount_paid: nextPaid,
    });
    if (res.error) {
      setProducts((list) =>
        list.map((item) =>
          item.id === product.id
            ? { ...item, payment_status: prevStatus, amount_paid: prevPaid }
            : item
        )
      );
      toast.error(res.error);
    } else {
      toast.success(`${product.product_code} payment → ${nextStatus}`);
    }
  }

  async function handleResetSingleStats(product: Product) {
    if (
      !window.confirm(
        `Reset scan & NFC tap count of ${product.product_code} (${product.qr_scan_count} QR / ${product.nfc_tap_count} NFC) back to 0?`
      )
    ) {
      return;
    }
    setBusyId(product.id);
    const res = await resetProductStatsAction(product.id);
    setBusyId(null);
    if (res.error) toast.error(res.error);
    else {
      setProducts((list) =>
        list.map((item) =>
          item.id === product.id
            ? { ...item, qr_scan_count: 0, nfc_tap_count: 0, last_scanned_at: null }
            : item
        )
      );
      toast.success(`${product.product_code} counters reset to 0 / 0`);
    }
  }

  async function handleDeleteSingle(product: Product) {
    if (
      !window.confirm(
        `Delete ${product.product_code} (${product.name}) permanently? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyId(product.id);
    const res = await deleteProductsAction([product.id]);
    setBusyId(null);
    if (res.error) toast.error(res.error);
    else {
      setProducts((list) => list.filter((item) => item.id !== product.id));
      setSelected((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
      toast.success(`Deleted ${product.product_code}`);
    }
  }

  async function handleBulkResetStats() {
    if (selected.size === 0) return;
    if (
      !window.confirm(
        `Reset QR scan & NFC tap counts to 0 for ${selected.size} selected product(s)?`
      )
    ) {
      return;
    }
    setBulkBusy(true);
    const ids = Array.from(selected);
    const res = await bulkResetProductStatsAction(ids);
    setBulkBusy(false);
    if (res.error) toast.error(res.error);
    else {
      const idSet = new Set(ids);
      setProducts((list) =>
        list.map((item) =>
          idSet.has(item.id)
            ? { ...item, qr_scan_count: 0, nfc_tap_count: 0, last_scanned_at: null }
            : item
        )
      );
      setSelected(new Set());
      toast.success(`Reset scan & tap counters for ${ids.length} product(s)`);
    }
  }

  async function handleBulkPatch(
    patch: Parameters<typeof bulkUpdateProductsAction>[1],
    msg: string
  ) {
    if (selected.size === 0) return;
    setBulkBusy(true);
    const res = await bulkUpdateProductsAction(Array.from(selected), patch);
    setBulkBusy(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(msg);
      setSelected(new Set());
      router.refresh();
    }
  }

  async function handleBulkDownloadQrs(rows: Product[], format: "png" | "svg" = "png") {
    if (rows.length === 0) return;
    setQrBusy(true);
    try {
      await downloadBulkQrZip(
        rows.map((p) => ({
          product_code: p.product_code,
          name: p.name,
          qr_link: buildQrLink(p.qr_short_code, baseUrl),
          qr_config: p.qr_config,
        })),
        `tapsync-qr-only-${rows.length}-${format}.zip`,
        settings.default_qr_config,
        format
      );
      toast.success(`Downloaded ${rows.length} QR codes (${format.toUpperCase()} ZIP)`);
    } catch {
      toast.error("Bulk QR download failed");
    } finally {
      setQrBusy(false);
    }
  }

  async function handleBulkDelete() {
    if (selected.size === 0) return;
    if (!window.confirm(`Delete ${selected.size} selected product(s)? This cannot be undone.`)) {
      return;
    }
    setBulkBusy(true);
    const res = await deleteProductsAction(Array.from(selected));
    setBulkBusy(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(`Deleted ${selected.size} product(s)`);
      setSelected(new Set());
      router.refresh();
    }
  }

  function handleExportCsv(rows: Product[]) {
    const data = rows.map((p) => ({
      product_code: p.product_code,
      name: p.name,
      type: p.product_type,
      status: p.status,
      qr_link: buildQrLink(p.qr_short_code, baseUrl),
      nfc_link: buildNfcLink(p.nfc_short_code, baseUrl),
      destination_url: p.destination_url || "",
      qr_url: p.qr_url || "",
      nfc_url: p.nfc_url || "",
      customer: p.customers?.business_name || p.customers?.name || "",
      selling_price: p.selling_price,
      cost_price: p.cost_price,
      payment_status: p.payment_status,
      nfc_written: p.nfc_written ? "Yes" : "No",
      qr_printed: p.qr_printed ? "Yes" : "No",
      delivered: p.delivered ? "Yes" : "No",
      qr_scans: p.qr_scan_count,
      nfc_taps: p.nfc_tap_count,
    }));
    const csv = Papa.unparse(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tapsync-products-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${rows.length} rows to CSV`);
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Products</h1>
          <p className="mt-1 text-sm text-muted">
            {formatNumber(initialProducts.length)} smart product
            {initialProducts.length === 1 ? "" : "s"} · Click checklist icons or payment pills to edit inline.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() =>
              handleExportCsv(
                selected.size > 0
                  ? filtered.filter((p) => selected.has(p.id))
                  : filtered
              )
            }
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Link
            href="/batches"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium text-foreground transition hover:border-border-strong hover:bg-surface-muted"
          >
            <Layers className="h-4 w-4 text-muted" />
            Bulk Create
          </Link>
          <Button variant="primary" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            New Product
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="p-3.5">
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search ID, name, customer, URL..."
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="all">All types</option>
            {PRODUCT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.shortLabel}
              </option>
            ))}
          </Select>
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <Select value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
            <option value="all">All payments</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="unpaid">Unpaid</option>
            <option value="refunded">Refunded</option>
          </Select>
          <Select value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)}>
            <option value="all">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
        </div>

        {/* Sort Order Row */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-2.5">
          <div className="text-xs text-muted tabular-nums">
            Showing <span className="font-semibold text-foreground">{filtered.length}</span> of{" "}
            <span className="font-semibold text-foreground">{products.length}</span> products
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-muted">Sort by:</span>
            <Select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "code" | "created" | "name" | "scans" | "price")
              }
              className="h-8 w-auto min-w-[140px] text-xs"
            >
              <option value="code">Serial ID (TS-0001)</option>
              <option value="created">Date Created</option>
              <option value="name">Product Name</option>
              <option value="scans">Scans &amp; Taps</option>
              <option value="price">Selling Price</option>
            </Select>
            <button
              type="button"
              onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground transition-colors hover:border-border-strong hover:bg-surface-muted active:scale-95"
              title={sortDir === "asc" ? "Currently Ascending — click for Descending" : "Currently Descending — click for Ascending"}
            >
              {sortDir === "asc" ? (
                <>
                  <ArrowUp className="h-3.5 w-3.5 text-accent" /> Asc (1→9)
                </>
              ) : (
                <>
                  <ArrowDown className="h-3.5 w-3.5 text-accent" /> Desc (9→1)
                </>
              )}
            </button>
          </div>
        </div>
      </Card>

      {/* Bulk actions bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent-soft px-4 py-2.5">
          <div className="text-xs font-semibold text-accent">
            {selected.size} product{selected.size === 1 ? "" : "s"} selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="primary" onClick={() => setBulkEditOpen(true)}>
              <SlidersHorizontal className="h-3.5 w-3.5" /> Bulk Edit
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={bulkBusy}
              onClick={() => handleBulkPatch({ nfc_written: true }, "Marked NFC written")}
            >
              <Nfc className="h-3.5 w-3.5" /> NFC Done
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={bulkBusy}
              onClick={() => handleBulkPatch({ qr_printed: true }, "Marked QR printed")}
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Printed
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={qrBusy}
              onClick={() =>
                handleBulkDownloadQrs(
                  products.filter((p) => selected.has(p.id)),
                  "png"
                )
              }
            >
              <QrCode className="h-3.5 w-3.5" /> QRs (ZIP)
            </Button>
            <Button
              size="sm"
              variant="outline"
              loading={bulkBusy}
              onClick={handleBulkResetStats}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset Scans
            </Button>
            <Link
              href={`/print-studio?ids=${Array.from(selected).join(",")}`}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
            >
              <Printer className="h-3.5 w-3.5" /> Print Studio
            </Link>
            <Button
              size="sm"
              variant="danger"
              loading={bulkBusy}
              onClick={handleBulkDelete}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </Button>
          </div>
        </div>
      )}

      {/* Mobile Card List (App-like UI on Phones) */}
      <div className="space-y-2.5 md:hidden">
        {filtered.length === 0 ? (
          <Card className="p-10 text-center">
            <Filter className="mx-auto mb-2 h-6 w-6 text-muted/60" />
            <p className="text-sm font-medium text-foreground">No matching products</p>
            <p className="mt-1 text-xs text-muted">
              Try clearing your filters or create a new smart product.
            </p>
          </Card>
        ) : (
          filtered.map((p) => {
            const typeMeta = getProductTypeMeta(p.product_type);
            const payMeta = PAYMENT_STATUS_META[p.payment_status];
            const profit = Number(p.selling_price) - Number(p.cost_price);
            const displayDest = p.use_separate_urls
              ? "Separate QR & NFC URLs"
              : p.destination_url || "";

            return (
              <Card key={p.id} className="p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={selected.has(p.id)}
                      onChange={() => {}}
                      onClick={(e) => {
                        const idx = filtered.findIndex((item) => item.id === p.id);
                        toggleOne(p.id, idx, e.shiftKey);
                      }}
                      aria-label={`Select ${p.product_code}`}
                      className="mt-1 h-4 w-4 shrink-0 cursor-pointer rounded border-border accent-accent"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-semibold text-foreground/90">
                          {p.product_code}
                        </span>
                        <Badge className={typeMeta.badgeClass}>{typeMeta.shortLabel}</Badge>
                      </div>
                      <Link
                        href={`/products/${p.id}`}
                        className="mt-0.5 block truncate text-sm font-semibold text-foreground"
                      >
                        {p.name}
                      </Link>
                      <div className="truncate text-[11px] text-muted">
                        {p.customers?.business_name || p.customers?.name || "Unassigned stock"}
                      </div>
                    </div>
                  </div>

                  <Switch
                    checked={p.status === "active"}
                    disabled={busyId === p.id}
                    onCheckedChange={() => handleToggleStatus(p)}
                    label={`Toggle ${p.product_code} active`}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setEditTarget(p)}
                  className="block w-full cursor-pointer truncate rounded-lg bg-surface-muted/60 px-2.5 py-1.5 text-left font-mono text-[11px] text-muted"
                >
                  {displayDest || "Unassigned · tap to set URL"}
                </button>

                <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                  <div className="flex items-center gap-3">
                    <div>
                      <span className="text-[10px] uppercase text-muted block">QR / NFC</span>
                      <span className="font-semibold">
                        <span className="text-qr">{p.qr_scan_count}</span>
                        <span className="mx-1 text-muted/60">/</span>
                        <span className="text-nfc">{p.nfc_tap_count}</span>
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase text-muted block">Price</span>
                      <span className="font-semibold text-foreground">
                        {formatCurrency(p.selling_price, settings.currency_symbol, settings.currency_code)}
                      </span>
                      <span
                        className={`ml-1 text-[10px] ${
                          profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
                        }`}
                      >
                        +{formatCurrency(profit, settings.currency_symbol, settings.currency_code)}
                      </span>
                    </div>
                  </div>

                  <select
                    aria-label={`Payment status for ${p.product_code}`}
                    disabled={busyId === p.id}
                    value={p.payment_status}
                    onChange={(e) => handleInlinePayment(p, e.target.value as PaymentStatus)}
                    className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium focus:outline-none ${payMeta.badgeClass}`}
                  >
                    <option value="unpaid" className="bg-surface text-foreground">Unpaid</option>
                    <option value="partial" className="bg-surface text-foreground">Partial</option>
                    <option value="paid" className="bg-surface text-foreground">Paid</option>
                    <option value="refunded" className="bg-surface text-foreground">Refunded</option>
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border pt-2.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleInlineToggle(p, "nfc_written", "NFC Written")}
                      className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border active:scale-90 ${
                        p.nfc_written
                          ? "border-blue-500/35 bg-blue-500/12 text-blue-600 dark:text-blue-400"
                          : "border-border bg-surface-muted/40 text-muted/50"
                      }`}
                    >
                      <Nfc className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleInlineToggle(p, "qr_printed", "QR Printed")}
                      className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border active:scale-90 ${
                        p.qr_printed
                          ? "border-teal-500/35 bg-teal-500/12 text-teal-600 dark:text-teal-400"
                          : "border-border bg-surface-muted/40 text-muted/50"
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleInlineToggle(p, "delivered", "Delivered")}
                      className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border active:scale-90 ${
                        p.delivered
                          ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                          : "border-border bg-surface-muted/40 text-muted/50"
                      }`}
                    >
                      <PackageCheck className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => setQrPreviewTarget(p)}
                      aria-label="QR preview"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted active:bg-qr-soft active:text-qr"
                    >
                      <QrCode className="h-4 w-4" />
                    </button>
                    <CopyIconButton
                      value={buildNfcLink(p.nfc_short_code, baseUrl)}
                      label="NFC link"
                      className="h-8 w-8"
                    />
                    <button
                      type="button"
                      onClick={() => setEditTarget(p)}
                      aria-label="Edit product"
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted active:bg-surface-muted"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <Link
                      href={`/products/${p.id}`}
                      aria-label="Open studio"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted active:bg-accent-soft active:text-accent"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleDeleteSingle(p)}
                      aria-label={`Delete ${p.product_code}`}
                      className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted active:bg-rose-500/10 active:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop Table */}
      <Card className="hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-muted/55 text-[11px] font-semibold uppercase tracking-wider text-muted">
              <tr>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleAll}
                    aria-label="Select all"
                    className="h-4 w-4 rounded border-border accent-accent"
                  />
                </th>
                <th className="px-3 py-3">Product</th>
                <th className="px-3 py-3">Destination</th>
                <th className="px-3 py-3">Customer</th>
                <th className="px-3 py-3 text-right">QR / NFC</th>
                <th className="px-3 py-3 text-right">Price / Profit</th>
                <th className="px-3 py-3">Payment</th>
                <th className="px-3 py-3">Checklist (click)</th>
                <th className="px-3 py-3 text-center">Active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-14 text-center">
                    <Filter className="mx-auto mb-2 h-6 w-6 text-muted/60" />
                    <p className="text-sm font-medium text-foreground">No matching products</p>
                    <p className="mt-1 text-xs text-muted">
                      Try clearing your filters or create a new smart product.
                    </p>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => {
                  const typeMeta = getProductTypeMeta(p.product_type);
                  const payMeta = PAYMENT_STATUS_META[p.payment_status];
                  const profit = Number(p.selling_price) - Number(p.cost_price);
                  const displayDest = p.use_separate_urls
                    ? "Separate QR & NFC URLs"
                    : p.destination_url || "";

                  return (
                    <tr
                      key={p.id}
                      className="group transition-colors hover:bg-surface-muted/40"
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selected.has(p.id)}
                          onChange={() => {}}
                          onClick={(e) => {
                            const idx = filtered.findIndex((item) => item.id === p.id);
                            toggleOne(p.id, idx, e.shiftKey);
                          }}
                          aria-label={`Select ${p.product_code}`}
                          className="h-4 w-4 cursor-pointer rounded border-border accent-accent"
                        />
                      </td>
                      <td className="px-3 py-3">
                        <Link
                          href={`/products/${p.id}`}
                          className="block transition-colors group-hover:text-accent"
                        >
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-semibold text-foreground/85">
                              {p.product_code}
                            </span>
                            <Badge className={typeMeta.badgeClass}>
                              {typeMeta.shortLabel}
                            </Badge>
                          </div>
                          <div className="mt-0.5 max-w-[200px] truncate text-xs font-medium text-foreground">
                            {p.name}
                          </div>
                        </Link>
                      </td>
                      <td className="max-w-[200px] px-3 py-3">
                        <button
                          type="button"
                          onClick={() => setEditTarget(p)}
                          title="Click to quick-edit destination"
                          className="block max-w-full cursor-pointer truncate text-left font-mono text-[11px] text-muted transition-colors hover:text-accent"
                        >
                          {displayDest || (
                            <span className="italic text-muted/70">Unassigned · click to set</span>
                          )}
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <div className="max-w-[140px] truncate text-xs text-foreground">
                          {p.customers?.business_name || p.customers?.name || (
                            <span className="text-muted">—</span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <div className="text-xs font-semibold">
                          <span className="text-qr">{p.qr_scan_count}</span>
                          <span className="mx-1 text-muted/60">/</span>
                          <span className="text-nfc">{p.nfc_tap_count}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        <button
                          type="button"
                          onClick={() => setEditTarget(p)}
                          title="Click to edit price"
                          className="cursor-pointer text-right transition hover:opacity-80"
                        >
                          <div className="text-xs font-medium text-foreground">
                            {formatCurrency(
                              p.selling_price,
                              settings.currency_symbol,
                              settings.currency_code
                            )}
                          </div>
                          <div
                            className={`text-[11px] ${
                              profit >= 0
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-rose-500"
                            }`}
                          >
                            +{formatCurrency(profit, settings.currency_symbol, settings.currency_code)}
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3">
                        <select
                          aria-label={`Payment status for ${p.product_code}`}
                          disabled={busyId === p.id}
                          value={p.payment_status}
                          onChange={(e) =>
                            handleInlinePayment(p, e.target.value as PaymentStatus)
                          }
                          className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-medium focus:outline-none focus:ring-2 focus:ring-accent/30 ${payMeta.badgeClass}`}
                        >
                          <option value="unpaid" className="bg-surface text-foreground">Unpaid</option>
                          <option value="partial" className="bg-surface text-foreground">Partial</option>
                          <option value="paid" className="bg-surface text-foreground">Paid</option>
                          <option value="refunded" className="bg-surface text-foreground">Refunded</option>
                        </select>
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleInlineToggle(p, "nfc_written", "NFC Written")}
                            title={p.nfc_written ? "NFC written (click to undo)" : "Mark NFC written"}
                            className={`inline-flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md border transition-all active:scale-90 ${
                              p.nfc_written
                                ? "border-blue-500/35 bg-blue-500/12 text-blue-600 dark:text-blue-400"
                                : "border-border bg-surface-muted/40 text-muted/45 hover:border-blue-500/30 hover:text-blue-500"
                            }`}
                          >
                            <Nfc className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleInlineToggle(p, "qr_printed", "QR Printed")}
                            title={p.qr_printed ? "QR printed (click to undo)" : "Mark QR printed"}
                            className={`inline-flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md border transition-all active:scale-90 ${
                              p.qr_printed
                                ? "border-teal-500/35 bg-teal-500/12 text-teal-600 dark:text-teal-400"
                                : "border-border bg-surface-muted/40 text-muted/45 hover:border-teal-500/30 hover:text-teal-500"
                            }`}
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleInlineToggle(p, "delivered", "Delivered")}
                            title={p.delivered ? "Delivered (click to undo)" : "Mark delivered"}
                            className={`inline-flex h-6.5 w-6.5 cursor-pointer items-center justify-center rounded-md border transition-all active:scale-90 ${
                              p.delivered
                                ? "border-emerald-500/35 bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
                                : "border-border bg-surface-muted/40 text-muted/45 hover:border-emerald-500/30 hover:text-emerald-500"
                            }`}
                          >
                            <PackageCheck className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center">
                        <div className="flex justify-center">
                          <Switch
                            checked={p.status === "active"}
                            disabled={busyId === p.id}
                            onCheckedChange={() => handleToggleStatus(p)}
                            label={`Toggle ${p.product_code} active`}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-0.5">
                          <button
                            type="button"
                            onClick={() => setQrPreviewTarget(p)}
                            title="Quick QR preview & download"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-qr-soft hover:text-qr active:scale-90"
                          >
                            <QrCode className="h-3.5 w-3.5" />
                          </button>
                          <CopyIconButton
                            value={buildNfcLink(p.nfc_short_code, baseUrl)}
                            label="NFC link"
                          />
                          <button
                            type="button"
                            onClick={() => setEditTarget(p)}
                            title="Quick edit product"
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-surface-muted hover:text-foreground active:scale-90"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {(Number(p.qr_scan_count) > 0 || Number(p.nfc_tap_count) > 0) && (
                            <button
                              type="button"
                              disabled={busyId === p.id}
                              onClick={() => handleResetSingleStats(p)}
                              title="Reset test scan & NFC counts to 0"
                              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400 active:scale-90"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <Link
                            href={`/products/${p.id}`}
                            title="Open full studio"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition hover:bg-accent-soft hover:text-accent active:scale-90"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            disabled={busyId === p.id}
                            onClick={() => handleDeleteSingle(p)}
                            title={`Delete ${p.product_code}`}
                            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <CreateProductModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        customers={customers}
        settings={settings}
      />

      <QuickEditProductModal
        product={editTarget}
        onClose={() => setEditTarget(null)}
        customers={customers}
        settings={settings}
        onSaved={() => {
          setEditTarget(null);
          router.refresh();
        }}
      />

      <QuickQrPreviewModal
        product={qrPreviewTarget}
        onClose={() => setQrPreviewTarget(null)}
        baseUrl={baseUrl}
        settings={settings}
      />

      <BulkEditModal
        open={bulkEditOpen}
        count={selected.size}
        onClose={() => setBulkEditOpen(false)}
        customers={customers}
        settings={settings}
        onApply={async (patch) => {
          await handleBulkPatch(patch, `Updated ${selected.size} selected products`);
          setBulkEditOpen(false);
        }}
      />
    </div>
  );
}

function QuickEditProductModal({
  product,
  onClose,
  customers,
  settings,
  onSaved,
}: {
  product: Product | null;
  onClose: () => void;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  settings: WorkspaceSettings;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState("");
  const [productType, setProductType] = React.useState<ProductType>("google_review");
  const [destUrl, setDestUrl] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [sellingPrice, setSellingPrice] = React.useState("0");
  const [costPrice, setCostPrice] = React.useState("0");
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>("unpaid");
  const [notes, setNotes] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!product) return;
    setName(product.name);
    setProductType(product.product_type);
    setDestUrl(product.destination_url || "");
    setCustomerId(product.customer_id || "");
    setSellingPrice(String(product.selling_price));
    setCostPrice(String(product.cost_price));
    setPaymentStatus(product.payment_status);
    setNotes(product.notes || "");
  }, [product]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!product) return;
    setSaving(true);
    try {
      const sell = Number(sellingPrice) || 0;
      const r1 = await updateProductDetailsAction(product.id, {
        name,
        product_type: productType,
        customer_id: customerId || null,
        selling_price: sell,
        cost_price: Number(costPrice) || 0,
        payment_status: paymentStatus,
        amount_paid:
          paymentStatus === "paid"
            ? sell
            : paymentStatus === "unpaid"
              ? 0
              : product.amount_paid,
        notes: notes || null,
      });
      if (r1.error) {
        toast.error(r1.error);
        return;
      }

      if (!product.use_separate_urls && destUrl !== (product.destination_url || "")) {
        const r2 = await updateProductDestinationAction(product.id, {
          use_separate_urls: false,
          destination_url: destUrl,
          qr_url: product.qr_url || "",
          nfc_url: product.nfc_url || "",
          status: product.status,
        });
        if (r2.error) {
          toast.error(r2.error);
          return;
        }
      }

      toast.success(`Saved changes to ${product.product_code}`);
      onSaved();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={`Quick Edit · ${product?.product_code || ""}`}
      description="Edit destination, customer, pricing, or notes instantly."
      size="md"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Name</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Type</Label>
            <Select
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

        {!product?.use_separate_urls && (
          <div>
            <Label>Destination URL (updates live immediately)</Label>
            <Input
              value={destUrl}
              onChange={(e) => setDestUrl(e.target.value)}
              placeholder="https://..."
              className="font-mono text-xs"
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Customer</Label>
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="">Unassigned stock</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name ? `${c.business_name} (${c.name})` : c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Payment status</Label>
            <Select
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Selling price ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
            />
          </div>
          <div>
            <Label>Cost price ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>
        </div>

        <div>
          <Label>Notes</Label>
          <Textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-[60px]"
          />
        </div>

        <div className="flex items-center justify-between border-t border-border pt-4">
          {product && (
            <Link
              href={`/products/${product.id}`}
              className="text-xs font-medium text-accent hover:underline"
            >
              Open full studio →
            </Link>
          )}
          <div className="flex gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              Save Changes
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

function QuickQrPreviewModal({
  product,
  onClose,
  baseUrl,
  settings,
}: {
  product: Product | null;
  onClose: () => void;
  baseUrl: string;
  settings: WorkspaceSettings;
}) {
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!product) return;
    let active = true;
    (async () => {
      const QRCodeStyling = (await import("qr-code-styling")).default;
      if (!active || !ref.current) return;
      const cfg = {
        ...DEFAULT_QR_CONFIG,
        ...(settings.default_qr_config ?? {}),
        ...(product.qr_config ?? {}),
      };
      const qr = new QRCodeStyling(
        buildQrStylingOptions(buildQrLink(product.qr_short_code, baseUrl), cfg, 240)
      );
      ref.current.innerHTML = "";
      qr.append(ref.current);
    })();
    return () => {
      active = false;
    };
  }, [product, baseUrl, settings.default_qr_config]);

  if (!product) return null;
  const qrLink = buildQrLink(product.qr_short_code, baseUrl);
  const nfcLink = buildNfcLink(product.nfc_short_code, baseUrl);

  return (
    <Modal
      open={Boolean(product)}
      onClose={onClose}
      title={`${product.product_code} · ${product.name}`}
      description="Unique dynamic QR code — download directly or customize in QR Studio."
      size="sm"
    >
      <div className="flex flex-col items-center space-y-4">
        <div className="rounded-2xl border border-border bg-surface-muted/40 p-4 shadow-inner">
          <div
            ref={ref}
            className="flex h-[240px] w-[240px] items-center justify-center overflow-hidden rounded-xl bg-white"
          />
        </div>

        <div className="w-full space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/40 px-3 py-2">
            <span className="truncate font-mono text-[11px] text-foreground">{qrLink}</span>
            <CopyIconButton value={qrLink} label="QR link" />
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface-muted/40 px-3 py-2">
            <span className="truncate font-mono text-[11px] text-foreground">{nfcLink}</span>
            <CopyIconButton value={nfcLink} label="NFC link" />
          </div>
        </div>

        <div className="grid w-full grid-cols-3 gap-2 pt-1">
          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              await downloadSingleQrPng(
                {
                  product_code: product.product_code,
                  name: product.name,
                  qr_link: qrLink,
                  qr_config: product.qr_config,
                },
                settings.default_qr_config
              );
              toast.success(`Downloaded ${product.product_code}-qr.png`);
            }}
          >
            <Download className="h-3.5 w-3.5" /> PNG
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await downloadSingleQrSvg(
                {
                  product_code: product.product_code,
                  name: product.name,
                  qr_link: qrLink,
                  qr_config: product.qr_config,
                },
                settings.default_qr_config
              );
              toast.success(`Downloaded ${product.product_code}-qr.svg`);
            }}
          >
            <Download className="h-3.5 w-3.5" /> SVG
          </Button>
          <Link
            href={`/products/${product.id}`}
            className="inline-flex h-8 items-center justify-center rounded-lg border border-border bg-surface text-xs font-medium text-foreground hover:bg-surface-muted"
          >
            Studio
          </Link>
        </div>
      </div>
    </Modal>
  );
}

function BulkEditModal({
  open,
  count,
  onClose,
  customers,
  settings,
  onApply,
}: {
  open: boolean;
  count: number;
  onClose: () => void;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  settings: WorkspaceSettings;
  onApply: (patch: Parameters<typeof bulkUpdateProductsAction>[1]) => Promise<void>;
}) {
  const [status, setStatus] = React.useState<"" | ProductStatus>("");
  const [paymentStatus, setPaymentStatus] = React.useState<"" | PaymentStatus>("");
  const [customerId, setCustomerId] = React.useState("__skip__");
  const [sellingPrice, setSellingPrice] = React.useState("");
  const [costPrice, setCostPrice] = React.useState("");
  const [destUrl, setDestUrl] = React.useState("");
  const [saving, setSaving] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const patch: Parameters<typeof bulkUpdateProductsAction>[1] = {};
    if (status) patch.status = status;
    if (paymentStatus) patch.payment_status = paymentStatus;
    if (customerId !== "__skip__") patch.customer_id = customerId || null;
    if (sellingPrice !== "") patch.selling_price = Math.max(0, Number(sellingPrice) || 0);
    if (costPrice !== "") patch.cost_price = Math.max(0, Number(costPrice) || 0);
    if (destUrl.trim() !== "") patch.destination_url = destUrl.trim();

    if (Object.keys(patch).length === 0) {
      toast.error("Fill at least one field to update.");
      return;
    }

    setSaving(true);
    await onApply(patch);
    setSaving(false);
    setStatus("");
    setPaymentStatus("");
    setCustomerId("__skip__");
    setSellingPrice("");
    setCostPrice("");
    setDestUrl("");
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Bulk Edit ${count} Products`}
      description="Only the fields you change will be applied to the selected items."
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label>Set shared destination URL (leave empty to keep existing)</Label>
          <Input
            value={destUrl}
            onChange={(e) => setDestUrl(e.target.value)}
            placeholder="https://..."
            className="font-mono text-xs"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Customer</Label>
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
              <option value="__skip__">— Keep unchanged —</option>
              <option value="">Unassign (stock)</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name ? `${c.business_name} (${c.name})` : c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Payment status</Label>
            <Select
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value as "" | PaymentStatus)}
            >
              <option value="">— Keep unchanged —</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="refunded">Refunded</option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <Label>Status</Label>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value as "" | ProductStatus)}
            >
              <option value="">— Keep —</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div>
            <Label>Selling ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Keep"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
            />
          </div>
          <div>
            <Label>Cost ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              placeholder="Keep"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Apply to {count} Products
          </Button>
        </div>
      </form>
    </Modal>
  );
}
