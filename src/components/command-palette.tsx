"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
import {
  Search,
  LayoutDashboard,
  QrCode,
  Layers,
  Printer,
  Users,
  BarChart3,
  Settings,
  Plus,
  Sun,
  Moon,
  ArrowRight,
  Loader2,
  Sparkles,
  LayoutGrid,
  Link2,
  UserCheck,
} from "lucide-react";
import { searchCommandPaletteAction } from "@/lib/actions";
import { STAND_DESIGNS } from "@/lib/stand-designs";

interface CommandItem {
  id: string;
  label: string;
  hint: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [searching, setSearching] = React.useState(false);
  const [liveResults, setLiveResults] = React.useState<{
    products: { id: string; product_code: string; name: string; product_type: string }[];
    customers: { id: string; name: string; business_name: string | null; city: string | null }[];
  }>({ products: [], customers: [] });
  const inputRef = React.useRef<HTMLInputElement>(null);

  const staticItems = React.useMemo<CommandItem[]>(() => {
    const go = (href: string) => () => {
      onClose();
      router.push(href);
    };
    return [
      {
        id: "new-product",
        label: "Create New Smart Product",
        hint: "Generate ID + QR + NFC",
        group: "Quick Actions",
        icon: Plus,
        onSelect: go("/products?new=1"),
      },
      {
        id: "bulk-batch",
        label: "Generate Bulk Batch",
        hint: "1–500 units at once",
        group: "Quick Actions",
        icon: Layers,
        onSelect: go("/batches"),
      },
      {
        id: "toggle-theme",
        label: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode",
        hint: "Appearance",
        group: "Quick Actions",
        icon: theme === "dark" ? Sun : Moon,
        onSelect: () => {
          setTheme(theme === "dark" ? "light" : "dark");
          onClose();
        },
      },
      { id: "nav-overview", label: "Overview Dashboard", hint: "Revenue, scans & pipeline", group: "Navigate", icon: LayoutDashboard, onSelect: go("/") },
      { id: "nav-products", label: "Products", hint: "Edit links, prices & QRs", group: "Navigate", icon: QrCode, onSelect: go("/products") },
      { id: "nav-batches", label: "Bulk Batches", hint: "Manage lots & ZIP downloads", group: "Navigate", icon: Layers, onSelect: go("/batches") },
      { id: "nav-designs", label: `Stand Designs (${STAND_DESIGNS.length} Ready)`, hint: "Google Review, Insta & WhatsApp PNG/JPEG/PDF", group: "Navigate", icon: Sparkles, onSelect: go("/designs") },
      { id: "nav-sheet-print", label: "Sheet Collage Print", hint: "Auto-pack 4×4 / 5×5 cards on A4 with cut gaps", group: "Navigate", icon: LayoutGrid, onSelect: go("/sheet-print") },
      { id: "nav-hubs", label: "Smart Link Hubs", hint: "Multi-link pages for NFC & QR (Google, Insta, WA, UPI)", group: "Navigate", icon: Link2, onSelect: go("/hubs") },
      { id: "nav-portal-admin", label: "Client Portal & Reviews", hint: "Create client logins & view 1–5★ feedback", group: "Navigate", icon: UserCheck, onSelect: go("/portal-admin") },
      { id: "nav-print", label: "Print Studio", hint: "300 DPI stand composer", group: "Navigate", icon: Printer, onSelect: go("/print-studio") },
      { id: "nav-customers", label: "Customers CRM", hint: "Clients & pending dues", group: "Navigate", icon: Users, onSelect: go("/customers") },
      { id: "nav-analytics", label: "Analytics", hint: "Trends & OS breakdown", group: "Navigate", icon: BarChart3, onSelect: go("/analytics") },
      { id: "nav-settings", label: "Settings & API Keys", hint: "Brand, QR, env & backup", group: "Navigate", icon: Settings, onSelect: go("/settings") },
    ];
  }, [router, onClose, theme, setTheme]);

  // Debounced live Supabase search for products & customers
  React.useEffect(() => {
    const q = query.trim();
    if (!open || q.length < 2) {
      setLiveResults({ products: [], customers: [] });
      setSearching(false);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(async () => {
      try {
        const res = await searchCommandPaletteAction(q);
        setLiveResults({
          products: res.products as typeof liveResults.products,
          customers: res.customers as typeof liveResults.customers,
        });
      } catch {
        setLiveResults({ products: [], customers: [] });
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query, open]);

  const filtered = React.useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const matchedStatic = q
      ? staticItems.filter(
          (i) => i.label.toLowerCase().includes(q) || i.hint.toLowerCase().includes(q)
        )
      : staticItems;

    const prodItems: CommandItem[] = liveResults.products.map((p) => ({
      id: `prod-${p.id}`,
      label: `${p.product_code} · ${p.name}`,
      hint: "Open Product Studio",
      group: "Matching Products",
      icon: QrCode,
      onSelect: () => {
        onClose();
        router.push(`/products/${p.id}`);
      },
    }));

    const custItems: CommandItem[] = liveResults.customers.map((c) => ({
      id: `cust-${c.id}`,
      label: c.business_name || c.name,
      hint: [c.business_name ? c.name : null, c.city].filter(Boolean).join(" · ") || "Customer",
      group: "Matching Customers",
      icon: Users,
      onSelect: () => {
        onClose();
        router.push("/customers");
      },
    }));

    return [...prodItems, ...custItems, ...matchedStatic];
  }, [staticItems, liveResults, query, onClose, router]);

  React.useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setLiveResults({ products: [], customers: [] });
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  React.useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (i + 1) % Math.max(1, filtered.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) => (i - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        filtered[activeIndex].onSelect();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, activeIndex, onClose]);

  const groups = Array.from(new Set(filtered.map((i) => i.group)));

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-start justify-center px-4 pt-[11vh]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.12 }}
            className="fixed inset-0 bg-black/60"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="relative z-10 w-full max-w-lg overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin text-accent shrink-0" />
              ) : (
                <Search className="h-4 w-4 text-muted shrink-0" />
              )}
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, customers, or jump to page..."
                className="w-full bg-transparent text-sm text-foreground placeholder:text-muted/70 focus:outline-none"
              />
              <kbd className="rounded-md border border-border bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-muted">
                ESC
              </kbd>
            </div>

            <div className="max-h-[360px] overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-xs text-muted">
                  No matching commands, products, or customers found.
                </div>
              ) : (
                groups.map((group) => (
                  <div key={group} className="mb-2 last:mb-0">
                    <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted">
                      {group}
                    </div>
                    {filtered
                      .filter((i) => i.group === group)
                      .map((item) => {
                        const globalIdx = filtered.findIndex((f) => f.id === item.id);
                        const active = globalIdx === activeIndex;
                        const Icon = item.icon;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onMouseEnter={() => setActiveIndex(globalIdx)}
                            onClick={item.onSelect}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors ${
                              active
                                ? "bg-accent-soft text-accent"
                                : "text-foreground hover:bg-surface-muted/60"
                            }`}
                          >
                            <div
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                                active
                                  ? "border-accent/25 bg-accent/15 text-accent"
                                  : "border-border bg-surface-muted/60 text-muted"
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-medium">
                                {item.label}
                              </div>
                              <div className="truncate text-[11px] text-muted">
                                {item.hint}
                              </div>
                            </div>
                            {active && <ArrowRight className="h-3.5 w-3.5 shrink-0" />}
                          </button>
                        );
                      })}
                  </div>
                ))
              )}
            </div>

            <div className="flex items-center justify-between border-t border-border bg-surface-muted/40 px-4 py-2 text-[10px] text-muted">
              <span>Live DB search · ↑ ↓ to move · Enter to open</span>
              <span className="font-mono">Ctrl + K</span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
