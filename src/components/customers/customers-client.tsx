"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Users,
  Phone,
  Mail,
  MapPin,
  Pencil,
  Trash2,
  Download,
  ExternalLink,
} from "lucide-react";
import Papa from "papaparse";
import { toast } from "sonner";
import {
  Button,
  Card,
  Input,
  Label,
  Modal,
  Textarea,
  Badge,
} from "@/components/ui/primitives";
import { deleteCustomerAction, upsertCustomerAction } from "@/lib/actions";
import { PAYMENT_STATUS_META, getProductTypeMeta } from "@/lib/constants";
import { formatCurrency, formatNumber } from "@/lib/utils";
import type { CustomerWithStats, Product, WorkspaceSettings } from "@/types/database";

type LinkedCustomerProduct = Pick<
  Product,
  | "id"
  | "product_code"
  | "name"
  | "product_type"
  | "status"
  | "customer_id"
  | "selling_price"
  | "amount_paid"
  | "payment_status"
  | "qr_scan_count"
  | "nfc_tap_count"
>;

export function CustomersClient({
  customers,
  productsByCustomer,
  settings,
}: {
  customers: CustomerWithStats[];
  productsByCustomer: Record<string, LinkedCustomerProduct[]>;
  settings: WorkspaceSettings;
}) {
  const router = useRouter();
  const [search, setSearch] = React.useState("");
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerWithStats | null>(null);
  const [viewingCustomer, setViewingCustomer] = React.useState<CustomerWithStats | null>(null);
  const [saving, setSaving] = React.useState(false);

  function handleExportCsv() {
    const csv = Papa.unparse(
      customers.map((c) => ({
        name: c.name,
        business_name: c.business_name || "",
        phone: c.phone || "",
        email: c.email || "",
        city: c.city || "",
        units: c.product_count,
        total_billed: c.total_selling,
        total_paid: c.total_paid,
        pending_dues: Math.max(0, c.total_selling - c.total_paid),
        qr_scans: c.total_scans,
        nfc_taps: c.total_taps,
      }))
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tapsync-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${customers.length} customers to CSV`);
  }

  const [name, setName] = React.useState("");
  const [businessName, setBusinessName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [city, setCity] = React.useState("");
  const [notes, setNotes] = React.useState("");

  function openNew() {
    setEditing(null);
    setName("");
    setBusinessName("");
    setPhone("");
    setEmail("");
    setCity("");
    setNotes("");
    setModalOpen(true);
  }

  function openEdit(c: CustomerWithStats) {
    setEditing(c);
    setName(c.name);
    setBusinessName(c.business_name || "");
    setPhone(c.phone || "");
    setEmail(c.email || "");
    setCity(c.city || "");
    setNotes(c.notes || "");
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await upsertCustomerAction(
      {
        name,
        business_name: businessName,
        phone,
        email,
        city,
        notes,
      },
      editing?.id
    );
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(editing ? "Customer updated" : "Customer added");
      setModalOpen(false);
      router.refresh();
    }
  }

  async function handleDelete(c: CustomerWithStats) {
    if (
      !window.confirm(
        `Delete customer "${c.name}"? Their linked products will become unassigned (not deleted).`
      )
    ) {
      return;
    }
    const res = await deleteCustomerAction(c.id);
    if (res.error) toast.error(res.error);
    else {
      toast.success("Customer deleted");
      router.refresh();
    }
  }

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter((c) =>
      [c.name, c.business_name, c.phone, c.email, c.city]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [customers, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Customers
          </h1>
          <p className="mt-1 text-sm text-muted">
            Reusable business directory — track total products sold, scans, and pending dues per client.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="primary" onClick={openNew}>
            <Plus className="h-4 w-4" /> Add Customer
          </Button>
        </div>
      </div>

      <Card className="p-3.5">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, business, phone, city..."
            className="pl-9"
          />
        </div>
      </Card>

      {filtered.length === 0 ? (
        <Card className="p-14 text-center">
          <Users className="mx-auto mb-3 h-7 w-7 text-muted/60" />
          <p className="text-sm font-medium text-foreground">No customers yet</p>
          <p className="mt-1 text-xs text-muted">
            Add your clients to link multiple NFC cards and stands under one account.
          </p>
          <Button variant="primary" className="mt-4" onClick={openNew}>
            <Plus className="h-4 w-4" /> Add first customer
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((c) => {
            const dues = Math.max(0, c.total_selling - c.total_paid);
            return (
              <Card key={c.id} className="p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-base font-semibold text-foreground">
                        {c.business_name || c.name}
                      </h3>
                      {c.business_name && (
                        <p className="truncate text-xs text-muted">{c.name}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-muted hover:text-foreground"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(c)}
                        className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-rose-500/10 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 space-y-1.5 text-xs text-muted">
                    {c.phone && (
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0" /> {c.phone}
                      </div>
                    )}
                    {c.email && (
                      <div className="flex items-center gap-2 truncate">
                        <Mail className="h-3.5 w-3.5 shrink-0" /> {c.email}
                      </div>
                    )}
                    {c.city && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0" /> {c.city}
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => setViewingCustomer(c)}
                    className="grid w-full cursor-pointer grid-cols-3 gap-2 rounded-xl bg-surface-muted/55 p-3 text-center tabular-nums transition hover:bg-surface-muted"
                    title="View linked products"
                  >
                    <div>
                      <div className="text-[10px] uppercase text-muted">Units</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {c.product_count}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted">Scans+Taps</div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {formatNumber(c.total_scans + c.total_taps)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted">Dues</div>
                      <div
                        className={`mt-0.5 text-sm font-semibold ${
                          dues > 0
                            ? "text-amber-600 dark:text-amber-400"
                            : "text-emerald-600 dark:text-emerald-400"
                        }`}
                      >
                        {formatCurrency(dues, settings.currency_symbol, settings.currency_code)}
                      </div>
                    </div>
                  </button>
                  {c.total_selling > 0 && (
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-muted tabular-nums">
                        <span>Paid progress</span>
                        <span>
                          {Math.min(100, Math.round((c.total_paid / c.total_selling) * 100))}%
                        </span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-border/80">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                          style={{
                            width: `${Math.min(100, Math.round((c.total_paid / c.total_selling) * 100))}%`,
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? "Edit Customer" : "Add Customer"}
        description="Store client contact details once and link any number of NFC/QR products."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-name">Contact name *</Label>
              <Input
                id="c-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rahul Sharma"
              />
            </div>
            <div>
              <Label htmlFor="c-biz">Business / Shop name</Label>
              <Input
                id="c-biz"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="Cafe Mocha"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="c-phone">Phone / WhatsApp</Label>
              <Input
                id="c-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>
            <div>
              <Label htmlFor="c-city">City</Label>
              <Input
                id="c-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Jaipur"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="c-email">Email</Label>
            <Input
              id="c-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@cafemocha.com"
            />
          </div>

          <div>
            <Label htmlFor="c-notes">Notes</Label>
            <Textarea
              id="c-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Repeat buyer, preferred stand finish..."
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-border pt-4">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={saving}>
              {editing ? "Save Changes" : "Add Customer"}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(viewingCustomer)}
        onClose={() => setViewingCustomer(null)}
        title={viewingCustomer?.business_name || viewingCustomer?.name || "Customer Products"}
        description={`${viewingCustomer?.product_count ?? 0} linked smart product(s)`}
        size="lg"
      >
        {viewingCustomer && (() => {
          const linked = productsByCustomer[viewingCustomer.id] || [];
          if (linked.length === 0) {
            return (
              <div className="py-10 text-center text-xs text-muted">
                No products assigned to this customer yet. Assign products from the Products page or Bulk Batches.
              </div>
            );
          }
          return (
            <div className="divide-y divide-border">
              {linked.map((p) => {
                const tMeta = getProductTypeMeta(p.product_type);
                const pMeta = PAYMENT_STATUS_META[p.payment_status];
                return (
                  <Link
                    key={p.id}
                    href={`/products/${p.id}`}
                    className="flex items-center justify-between gap-3 py-3 transition hover:bg-surface-muted/40 -mx-2 px-2 rounded-xl"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-foreground">
                          {p.product_code}
                        </span>
                        <Badge className={tMeta.badgeClass}>{tMeta.shortLabel}</Badge>
                        <Badge className={pMeta.badgeClass}>{pMeta.label}</Badge>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted">{p.name}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-4 text-right text-xs tabular-nums">
                      <div>
                        <span className="text-qr">{p.qr_scan_count}</span>
                        {" / "}
                        <span className="text-nfc">{p.nfc_tap_count}</span>
                      </div>
                      <div className="font-medium text-foreground">
                        {formatCurrency(p.selling_price, settings.currency_symbol, settings.currency_code)}
                      </div>
                      <ExternalLink className="h-3.5 w-3.5 text-muted" />
                    </div>
                  </Link>
                );
              })}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}
