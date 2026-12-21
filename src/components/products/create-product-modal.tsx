"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Modal, Button, Input, Label, Select, Textarea, Switch } from "@/components/ui/primitives";
import { PRODUCT_TYPES } from "@/lib/constants";
import { createProductAction } from "@/lib/actions";
import type { Customer, PaymentStatus, ProductType, WorkspaceSettings } from "@/types/database";
import { toast } from "sonner";

export function CreateProductModal({
  open,
  onClose,
  customers,
  settings,
}: {
  open: boolean;
  onClose: () => void;
  customers: Pick<Customer, "id" | "name" | "business_name">[];
  settings: WorkspaceSettings;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);

  const [name, setName] = React.useState("");
  const [productType, setProductType] = React.useState<ProductType>("google_review");
  const [customLabel, setCustomLabel] = React.useState("");
  const [useSeparateUrls, setUseSeparateUrls] = React.useState(false);
  const [destinationUrl, setDestinationUrl] = React.useState("");
  const [qrUrl, setQrUrl] = React.useState("");
  const [nfcUrl, setNfcUrl] = React.useState("");
  const [customerId, setCustomerId] = React.useState("");
  const [sellingPrice, setSellingPrice] = React.useState<string>(
    String(settings.default_prices?.google_review?.selling ?? 499)
  );
  const [costPrice, setCostPrice] = React.useState<string>(
    String(settings.default_prices?.google_review?.cost ?? 120)
  );
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>("unpaid");
  const [amountPaid, setAmountPaid] = React.useState<string>("0");
  const [notes, setNotes] = React.useState("");

  function handleTypeChange(nextType: ProductType) {
    setProductType(nextType);
    const preset = settings.default_prices?.[nextType];
    if (preset) {
      setSellingPrice(String(preset.selling));
      setCostPrice(String(preset.cost));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await createProductAction({
        name,
        product_type: productType,
        status: "active",
        use_separate_urls: useSeparateUrls,
        destination_url: destinationUrl,
        qr_url: qrUrl,
        nfc_url: nfcUrl,
        customer_id: customerId || null,
        selling_price: Number(sellingPrice) || 0,
        cost_price: Number(costPrice) || 0,
        payment_status: paymentStatus,
        amount_paid: Number(amountPaid) || 0,
        notes:
          productType === "custom" && customLabel.trim()
            ? `[${customLabel.trim()}] ${notes}`.trim()
            : notes,
      });

      if (res.error || !res.data) {
        toast.error(res.error || "Could not create product");
        return;
      }

      toast.success(`Created ${res.data.product_code} with permanent QR & NFC links`);
      onClose();
      setName("");
      setDestinationUrl("");
      setQrUrl("");
      setNfcUrl("");
      setNotes("");
      router.push(`/products/${res.data.id}`);
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  const typeMeta = PRODUCT_TYPES.find((t) => t.value === productType);
  const profit = (Number(sellingPrice) || 0) - (Number(costPrice) || 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Create Smart Product"
      description="Auto-generates a unique ID plus two permanent links (QR & NFC) you can redirect anytime."
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-name">Product name *</Label>
            <Input
              id="p-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Chai Culture Google Stand"
            />
          </div>
          <div>
            <Label htmlFor="p-type">Product type</Label>
            <Select
              id="p-type"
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

        {productType === "custom" && (
          <div>
            <Label htmlFor="p-custom-label">Custom category label (optional)</Label>
            <Input
              id="p-custom-label"
              value={customLabel}
              onChange={(e) => setCustomLabel(e.target.value)}
              placeholder="e.g., Salon Booking, Telegram Group, App Download, PDF Brochure..."
            />
          </div>
        )}

        {/* Destination section */}
        <div className="rounded-xl border border-border bg-surface-muted/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-semibold text-foreground">Destination URL(s)</div>
              <div className="text-[11px] text-muted">
                Leave blank if creating stock now — assign anytime later.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-muted">Separate QR &amp; NFC</span>
              <Switch
                checked={useSeparateUrls}
                onCheckedChange={setUseSeparateUrls}
                label="Use separate URLs"
              />
            </div>
          </div>

          {!useSeparateUrls ? (
            <div>
              <Label htmlFor="p-dest">Shared destination URL</Label>
              <Input
                id="p-dest"
                value={destinationUrl}
                onChange={(e) => setDestinationUrl(e.target.value)}
                placeholder={typeMeta?.placeholderUrl}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="p-qr-url">QR destination URL</Label>
                <Input
                  id="p-qr-url"
                  value={qrUrl}
                  onChange={(e) => setQrUrl(e.target.value)}
                  placeholder={typeMeta?.placeholderUrl}
                />
              </div>
              <div>
                <Label htmlFor="p-nfc-url">NFC destination URL</Label>
                <Input
                  id="p-nfc-url"
                  value={nfcUrl}
                  onChange={(e) => setNfcUrl(e.target.value)}
                  placeholder={typeMeta?.placeholderUrl}
                />
              </div>
            </div>
          )}
        </div>

        {/* Customer & Pricing */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="p-customer">Assign customer (optional)</Label>
            <Select
              id="p-customer"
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
            <Label htmlFor="p-pay">Payment status</Label>
            <Select
              id="p-pay"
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
            <Label htmlFor="p-sell">Selling price ({settings.currency_symbol})</Label>
            <Input
              id="p-sell"
              type="number"
              min="0"
              step="0.01"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="p-cost">Cost price ({settings.currency_symbol})</Label>
            <Input
              id="p-cost"
              type="number"
              min="0"
              step="0.01"
              value={costPrice}
              onChange={(e) => setCostPrice(e.target.value)}
            />
          </div>
          <div>
            <Label>Estimated profit</Label>
            <div
              className={`flex h-9 items-center rounded-lg border border-border bg-surface-muted/60 px-3 text-sm font-semibold tabular-nums ${
                profit >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-500"
              }`}
            >
              {settings.currency_symbol}
              {profit.toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {paymentStatus === "partial" && (
          <div className="sm:w-1/2">
            <Label htmlFor="p-paid">Amount paid so far ({settings.currency_symbol})</Label>
            <Input
              id="p-paid"
              type="number"
              min="0"
              step="0.01"
              value={amountPaid}
              onChange={(e) => setAmountPaid(e.target.value)}
            />
          </div>
        )}

        <div>
          <Label htmlFor="p-notes">Notes (optional)</Label>
          <Textarea
            id="p-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Acrylic color, stand size, delivery address, etc."
            className="min-h-[64px]"
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={loading}>
            Create &amp; Generate Links
          </Button>
        </div>
      </form>
    </Modal>
  );
}
