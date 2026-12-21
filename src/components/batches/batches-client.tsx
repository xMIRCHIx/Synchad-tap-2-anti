"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Layers,
  Plus,
  Printer,
  Download,
  ExternalLink,
  Trash2,
  Nfc,
  QrCode,
  Users,
  Pencil,
  Sparkles,
} from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import {
  Button,
  Card,
  Badge,
  Modal,
  Input,
  Label,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { createBatchAction, deleteBatchAction, updateBatchAction } from "@/lib/actions";
import { PRODUCT_TYPES, getProductTypeMeta } from "@/lib/constants";
import { buildNfcLink, buildQrLink, formatCurrency } from "@/lib/utils";
import { downloadBulkQrZip } from "@/lib/qr-export";
import type {
  BatchWithStats,
  Customer,
  Product,
  ProductType,
  WorkspaceSettings,
} from "@/types/database";

export function BatchesClient({
  batches,
  productsByBatch,
  customers,
  settings,
  baseUrl,
}: {
  batches: BatchWithStats[];
  productsByBatch: Record<
    string,
    Pick<Product, "id" | "product_code" | "name" | "qr_short_code" | "nfc_short_code" | "qr_config">[]
  >;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  settings: WorkspaceSettings;
  baseUrl: string;
}) {
  const router = useRouter();
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editBatch, setEditBatch] = React.useState<BatchWithStats | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [qrZipBatchId, setQrZipBatchId] = React.useState<string | null>(null);

  async function handleDownloadBatchQrs(batch: BatchWithStats, format: "png" | "svg" = "png") {
    const items = productsByBatch[batch.id] || [];
    if (items.length === 0) {
      toast.error("No products in this batch");
      return;
    }
    setQrZipBatchId(batch.id);
    try {
      await downloadBulkQrZip(
        items.map((p) => ({
          product_code: p.product_code,
          name: p.name,
          qr_link: buildQrLink(p.qr_short_code, baseUrl),
          qr_config: p.qr_config,
        })),
        `${batch.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-qrs-${format}.zip`,
        settings.default_qr_config,
        format
      );
      toast.success(`Downloaded ${items.length} unique QR codes (${format.toUpperCase()} ZIP)`);
    } catch {
      toast.error("Failed to generate QR ZIP");
    } finally {
      setQrZipBatchId(null);
    }
  }

  const [batchName, setBatchName] = React.useState("");
  const [productType, setProductType] = React.useState<ProductType>("google_review");
  const [quantity, setQuantity] = React.useState("40");
  const [namePrefix, setNamePrefix] = React.useState("Google Review Stand");
  const [unitCost, setUnitCost] = React.useState(
    String(settings.default_prices?.google_review?.cost ?? 120)
  );
  const [sellingPrice, setSellingPrice] = React.useState(
    String(settings.default_prices?.google_review?.selling ?? 499)
  );
  const [destinationUrl, setDestinationUrl] = React.useState("");
  const [notes, setNotes] = React.useState("");

  function handleTypeChange(nextType: ProductType) {
    setProductType(nextType);
    const meta = getProductTypeMeta(nextType);
    setNamePrefix(meta.label);
    const preset = settings.default_prices?.[nextType];
    if (preset) {
      setUnitCost(String(preset.cost));
      setSellingPrice(String(preset.selling));
    }
  }

  async function handleCreateBatch(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await createBatchAction({
        batch_name: batchName,
        product_type: productType,
        quantity: Number(quantity),
        name_prefix: namePrefix,
        unit_cost: Number(unitCost) || 0,
        selling_price: Number(sellingPrice) || 0,
        destination_url: destinationUrl,
        notes,
      });
      if (res.error || !res.data) {
        toast.error(res.error || "Failed to generate batch");
        return;
      }
      toast.success(`Generated ${res.data.created_count} unique smart products!`);
      setCreateOpen(false);
      setBatchName("");
      setDestinationUrl("");
      setNotes("");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  function handleExportNfcCsv(batch: BatchWithStats) {
    const items = productsByBatch[batch.id] || [];
    if (items.length === 0) {
      toast.error("No products in this batch");
      return;
    }
    const rows = items.map((p) => ({
      product_code: p.product_code,
      name: p.name,
      nfc_link: buildNfcLink(p.nfc_short_code, baseUrl),
      qr_link: buildQrLink(p.qr_short_code, baseUrl),
    }));
    const csv = Papa.unparse(rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${batch.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-nfc-links.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${items.length} NFC & QR links`);
  }

  async function handleDelete(batch: BatchWithStats) {
    const deleteAll = window.confirm(
      `Delete batch "${batch.name}" AND all its products? Press Cancel to abort.`
    );
    if (!deleteAll) return;
    const res = await deleteBatchAction(batch.id, true);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Batch deleted");
      router.refresh();
    }
  }

  const totalCostPreview = (Number(quantity) || 0) * (Number(unitCost) || 0);
  const totalRevPreview = (Number(quantity) || 0) * (Number(sellingPrice) || 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Bulk Batches
          </h1>
          <p className="mt-1 text-sm text-muted">
            Generate 40+ unique NFC stickers &amp; QR stands in one click, then assign customers individually.
          </p>
        </div>
        <Button variant="primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" />
          Generate Batch
        </Button>
      </div>

      {batches.length === 0 ? (
        <Card className="p-14 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <Layers className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-foreground">No batches generated yet</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            Have 40 blank NFC stickers ready? Generate a batch to create 40 unique permanent QR &amp; NFC links instantly, export CSV for NFC Tools, or open directly in Print Studio.
          </p>
          <Button variant="primary" className="mt-5" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> Generate your first batch
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {batches.map((b) => {
            const meta = getProductTypeMeta(b.product_type);
            const count = Math.max(1, (productsByBatch[b.id] || []).length || b.quantity);
            const nfcPct = Math.round((b.nfc_written_count / count) * 100);
            const qrPct = Math.round((b.qr_printed_count / count) * 100);
            const assignedPct = Math.round((b.assigned_count / count) * 100);
            const profit = b.total_revenue - b.total_cost;

            return (
              <Card key={b.id} className="p-5 flex flex-col justify-between gap-5">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-foreground">{b.name}</h3>
                        <Badge className={meta.badgeClass}>{meta.shortLabel}</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {b.quantity} units · Created{" "}
                        {new Date(b.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setEditBatch(b)}
                        title="Edit batch & bulk assign"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-surface-muted hover:text-foreground active:scale-90"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(b)}
                        title="Delete batch"
                        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted transition hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress bars */}
                  <div className="mt-4 space-y-2.5 text-xs">
                    <ProgressRow
                      icon={<Nfc className="h-3.5 w-3.5 text-nfc" />}
                      label="NFC Written"
                      value={`${b.nfc_written_count}/${count}`}
                      pct={nfcPct}
                      colorClass="bg-blue-500"
                    />
                    <ProgressRow
                      icon={<QrCode className="h-3.5 w-3.5 text-qr" />}
                      label="QR Printed"
                      value={`${b.qr_printed_count}/${count}`}
                      pct={qrPct}
                      colorClass="bg-teal-500"
                    />
                    <ProgressRow
                      icon={<Users className="h-3.5 w-3.5 text-muted" />}
                      label="Assigned to Customer"
                      value={`${b.assigned_count}/${count}`}
                      pct={assignedPct}
                      colorClass="bg-slate-600 dark:bg-slate-400"
                    />
                  </div>

                  {/* Financials */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-surface-muted/50 p-3 text-center tabular-nums">
                    <div>
                      <div className="text-[10px] font-medium uppercase text-muted">Cost</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {formatCurrency(b.total_cost, settings.currency_symbol, settings.currency_code)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase text-muted">Potential Rev</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {formatCurrency(b.total_revenue, settings.currency_symbol, settings.currency_code)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] font-medium uppercase text-muted">Est. Profit</div>
                      <div className="mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(profit, settings.currency_symbol, settings.currency_code)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
                  <Link
                    href={`/products?batch=${b.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    <ExternalLink className="h-3.5 w-3.5" /> View Products
                  </Link>
                  <Link
                    href={`/designs?batch=${b.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-accent px-3 text-xs font-medium text-accent-ink hover:bg-accent-hover"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> Stand Designs
                  </Link>
                  <Link
                    href={`/print-studio?batch=${b.id}`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-foreground hover:bg-surface-muted"
                  >
                    <Printer className="h-3.5 w-3.5" /> Print Studio
                  </Link>
                  <Button
                    size="sm"
                    variant="outline"
                    loading={qrZipBatchId === b.id}
                    onClick={() => handleDownloadBatchQrs(b, "png")}
                  >
                    <QrCode className="h-3.5 w-3.5 text-qr" /> QR Only (ZIP)
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleExportNfcCsv(b)}
                  >
                    <Download className="h-3.5 w-3.5" /> NFC Links CSV
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Bulk Generate Smart Products"
        description="Atomically generate up to 500 unique products with collision-free QR & NFC short links."
        size="lg"
      >
        <form onSubmit={handleCreateBatch} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-name">Batch name *</Label>
              <Input
                id="b-name"
                required
                value={batchName}
                onChange={(e) => setBatchName(e.target.value)}
                placeholder="e.g., Dec 2026 - 40 Acrylic Stands"
              />
            </div>
            <div>
              <Label htmlFor="b-type">Product type</Label>
              <Select
                id="b-type"
                value={productType}
                onChange={(e) => handleTypeChange(e.target.value as ProductType)}
              >
                {PRODUCT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <Label htmlFor="b-qty">Quantity (1–500) *</Label>
              <Input
                id="b-qty"
                type="number"
                min="1"
                max="500"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-prefix">Unit name prefix</Label>
              <Input
                id="b-prefix"
                value={namePrefix}
                onChange={(e) => setNamePrefix(e.target.value)}
                placeholder="Review Stand"
              />
            </div>
            <div>
              <Label htmlFor="b-dest">Default URL (optional)</Label>
              <Input
                id="b-dest"
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                placeholder="Leave blank for stock"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="b-cost">Unit cost price ({settings.currency_symbol})</Label>
              <Input
                id="b-cost"
                type="number"
                min="0"
                step="0.01"
                value={unitCost}
                onChange={(e) => setUnitCost(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="b-sell">Unit selling price ({settings.currency_symbol})</Label>
              <Input
                id="b-sell"
                type="number"
                min="0"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-muted/40 p-3.5 text-xs flex flex-wrap justify-between gap-2 tabular-nums">
            <span className="text-muted">
              Batch Investment:{" "}
              <strong className="text-foreground">
                {formatCurrency(totalCostPreview, settings.currency_symbol, settings.currency_code)}
              </strong>
            </span>
            <span className="text-muted">
              Expected Revenue:{" "}
              <strong className="text-foreground">
                {formatCurrency(totalRevPreview, settings.currency_symbol, settings.currency_code)}
              </strong>
            </span>
            <span className="text-muted">
              Est. Profit:{" "}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(
                  totalRevPreview - totalCostPreview,
                  settings.currency_symbol,
                  settings.currency_code
                )}
              </strong>
            </span>
          </div>

          <div>
            <Label htmlFor="b-notes">Notes</Label>
            <Textarea
              id="b-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Sticker supplier, acrylic thickness, print specs..."
              className="min-h-[60px]"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={loading}>
              Generate {Number(quantity) || 0} Products
            </Button>
          </div>
        </form>
      </Modal>

      <EditBatchModal
        batch={editBatch}
        customers={customers}
        settings={settings}
        onClose={() => setEditBatch(null)}
        onSaved={() => {
          setEditBatch(null);
          router.refresh();
        }}
      />
    </div>
  );
}

function EditBatchModal({
  batch,
  customers,
  settings,
  onClose,
  onSaved,
}: {
  batch: BatchWithStats | null;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  settings: WorkspaceSettings;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = React.useState("");
  const [productType, setProductType] = React.useState<ProductType>("google_review");
  const [unitCost, setUnitCost] = React.useState("0");
  const [sellingPrice, setSellingPrice] = React.useState("0");
  const [notes, setNotes] = React.useState("");
  const [applyPrices, setApplyPrices] = React.useState(false);
  const [applyUrl, setApplyUrl] = React.useState("");
  const [applyCustomer, setApplyCustomer] = React.useState("__skip__");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    if (!batch) return;
    setName(batch.name);
    setProductType(batch.product_type);
    setUnitCost(String(batch.unit_cost));
    setSellingPrice(String(batch.default_selling_price));
    setNotes(batch.notes || "");
    setApplyPrices(false);
    setApplyUrl("");
    setApplyCustomer("__skip__");
  }, [batch]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!batch) return;
    setSaving(true);
    const res = await updateBatchAction(batch.id, {
      name,
      product_type: productType,
      unit_cost: Number(unitCost) || 0,
      default_selling_price: Number(sellingPrice) || 0,
      notes: notes || null,
      apply_prices_to_units: applyPrices,
      apply_destination_url: applyUrl,
      apply_customer_id: applyCustomer,
    });
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Batch updated");
      onSaved();
    }
  }

  return (
    <Modal
      open={Boolean(batch)}
      onClose={onClose}
      title={`Edit Batch · ${batch?.name || ""}`}
      description="Update batch info and optionally push pricing, destination URL, or customer to all units."
      size="md"
    >
      <form onSubmit={handleSave} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <Label>Batch name *</Label>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <Label>Product type</Label>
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

        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Unit cost ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={unitCost}
              onChange={(e) => setUnitCost(e.target.value)}
            />
          </div>
          <div>
            <Label>Unit selling price ({settings.currency_symbol})</Label>
            <Input
              type="number"
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-muted/40 px-3 py-2 text-xs text-foreground">
          <input
            type="checkbox"
            checked={applyPrices}
            onChange={(e) => setApplyPrices(e.target.checked)}
            className="h-4 w-4 rounded accent-accent"
          />
          Push updated cost &amp; selling price to all units in this batch
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 border-t border-border pt-3">
          <div>
            <Label>Bulk assign customer (optional)</Label>
            <Select value={applyCustomer} onChange={(e) => setApplyCustomer(e.target.value)}>
              <option value="__skip__">— Keep unchanged —</option>
              <option value="">Unassign all</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name ? `${c.business_name} (${c.name})` : c.name}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label>Bulk set destination URL (optional)</Label>
            <Input
              value={applyUrl}
              onChange={(e) => setApplyUrl(e.target.value)}
              placeholder="Leave blank to keep"
              className="font-mono text-xs"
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

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={saving}>
            Save Batch
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ProgressRow({
  icon,
  label,
  value,
  pct,
  colorClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  pct: number;
  colorClass: string;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-muted">
          {icon} {label}
        </span>
        <span className="font-mono text-[11px] font-medium text-foreground">
          {value} ({pct}%)
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/80">
        <div
          className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
        />
      </div>
    </div>
  );
}
