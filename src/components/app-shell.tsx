"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import {
  LayoutDashboard,
  QrCode,
  Layers,
  Printer,
  Users,
  BarChart3,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Nfc,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Plus,
  Download,
  MoreHorizontal,
  Sparkles,
  LayoutGrid,
  Link2,
  UserCheck,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CommandPalette } from "@/components/command-palette";
import { SessionKeepAlive, usePwaInstall } from "@/components/pwa-provider";
import { RouteWarmer } from "@/components/route-warmer";
import { cn } from "@/lib/utils";
import type { AdminUser, WorkspaceSettings } from "@/types/database";
import { toast } from "sonner";

const NAV_ITEMS: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  badge?: string;
}[] = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: QrCode },
  { href: "/batches", label: "Bulk Batches", icon: Layers },
  { href: "/designs", label: "Stand Designs", icon: Sparkles },
  { href: "/sheet-print", label: "Sheet Print", icon: LayoutGrid },
  { href: "/print-studio", label: "Print Studio", icon: Printer },
  { href: "/hubs", label: "Link Hubs", icon: Link2 },
  { href: "/portal-admin", label: "Client Portal", icon: UserCheck, badge: "NEW" },
  { href: "/customers", label: "Customers", icon: Users },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: Settings },
];

const MOBILE_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: QrCode },
  { href: "/batches", label: "Batches", icon: Layers },
  { href: "/customers", label: "Clients", icon: Users },
];

export function AppShell({
  admin,
  settings,
  children,
}: {
  admin: AdminUser;
  settings: WorkspaceSettings;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { resolvedTheme, setTheme } = useTheme();
  const { canInstall, promptInstall } = usePwaInstall();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);
  const [navLoading, setNavLoading] = React.useState(false);
  const navDelayTimerRef = React.useRef<number | null>(null);

  const isDark = mounted && resolvedTheme === "dark";
  const toggleTheme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark");

  React.useEffect(() => {
    setMounted(true);
    return () => {
      if (navDelayTimerRef.current) window.clearTimeout(navDelayTimerRef.current);
    };
  }, []);

  // Clear progress bar & pending timer immediately when route settles
  React.useEffect(() => {
    if (navDelayTimerRef.current) {
      window.clearTimeout(navDelayTimerRef.current);
      navDelayTimerRef.current = null;
    }
    setNavLoading(false);
    setMobileOpen(false);
  }, [pathname]);

  React.useEffect(() => {
    if (!navLoading) return;
    const timer = window.setTimeout(() => setNavLoading(false), 6000);
    return () => window.clearTimeout(timer);
  }, [navLoading]);

  // Lock body scroll & support Escape while mobile 3-line drawer is open
  React.useEffect(() => {
    if (!mobileOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const handleNavClick = (href: string) => {
    const cleanTarget = href.split("?")[0];
    if (cleanTarget !== pathname) {
      if (navDelayTimerRef.current) window.clearTimeout(navDelayTimerRef.current);
      // Only show top bar if a transition actually takes >160ms (cached routes switch in 0ms with zero loading flash)
      navDelayTimerRef.current = window.setTimeout(() => {
        setNavLoading(true);
      }, 160);
    }
    setMobileOpen(false);
  };

  React.useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const currentNav =
    NAV_ITEMS.find((n) => isActive(n.href))?.label ??
    (pathname.startsWith("/products/") ? "Product Studio" : "Workspace");

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    toast.success("Signed out");
    // Hard replace clears all cached dashboard pages from browser memory
    window.location.replace("/login");
  }

  const initials = (admin.full_name || admin.email || "A")
    .split(/\s+/)
    .map((s) => s[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const navContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      {/* Brand header */}
      <div
        className={cn(
          "flex h-16 items-center px-5",
          collapsed && !isMobile ? "justify-center px-2" : "justify-between"
        )}
      >
        <Link
          href="/"
          prefetch={true}
          onClick={() => handleNavClick("/")}
          className="group flex items-center gap-2.5 overflow-hidden"
        >
          <div className="bento-hero relative flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl text-white transition-transform duration-200 group-hover:scale-105">
            <Nfc className="h-4.5 w-4.5" strokeWidth={2.2} />
          </div>
          {(!collapsed || isMobile) && (
            <div className="truncate">
              <div className="text-[17px] font-bold leading-tight tracking-tight text-foreground">
                {settings.brand_name || "TapSync"}
              </div>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-muted">
                Smart Stand CRM
              </div>
            </div>
          )}
        </Link>
        {isMobile && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-muted hover:bg-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Nav links with Donezo left green accent bar */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {(!collapsed || isMobile) && (
          <div className="px-3 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted/75">
            Menu
          </div>
        )}
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onClick={() => handleNavClick(item.href)}
            title={collapsed && !isMobile ? item.label : undefined}
            className={cn(
              "group relative flex min-h-[42px] items-center gap-3 rounded-xl px-3 py-2 text-[13.5px] transition-colors duration-100 active:scale-[0.98]",
              collapsed && !isMobile && "justify-center px-0",
              active
                ? "font-semibold text-foreground bg-accent-soft/80"
                : "font-medium text-muted hover:bg-surface-muted hover:text-foreground"
            )}
          >
              {active && (!collapsed || isMobile) && (
                <span className="absolute top-2 bottom-2 -left-3 w-1.5 rounded-r-full bg-accent" />
              )}
              <Icon
                className={cn(
                  "h-4.5 w-4.5 shrink-0",
                  active ? "text-accent" : "text-muted group-hover:text-foreground"
                )}
                strokeWidth={active ? 2.25 : 1.8}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
              {item.badge && (!collapsed || isMobile) && (
                <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[9.5px] font-bold tracking-wide text-white">
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer user + theme controls */}
      <div className="border-t border-border p-3 space-y-2">
        {canInstall && (!collapsed || isMobile) && (
          <button
            type="button"
            onClick={promptInstall}
            className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-accent/30 bg-accent-soft px-3 text-xs font-semibold text-accent transition hover:opacity-90 active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            Install Android App
          </button>
        )}
        <div
          className={cn(
            "flex items-center gap-2",
            collapsed && !isMobile ? "flex-col" : "justify-between"
          )}
        >
          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle theme"
            className={cn(
              "flex h-8 cursor-pointer items-center gap-2 rounded-lg border border-border bg-surface-muted/60 px-2.5 text-xs font-medium text-muted hover:border-border-strong hover:text-foreground active:scale-95",
              collapsed && !isMobile ? "w-8 justify-center px-0" : "flex-1"
            )}
          >
            {mounted ? (
              isDark ? (
                <Sun className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Moon className="h-3.5 w-3.5 shrink-0" />
              )
            ) : (
              <Sun className="h-3.5 w-3.5 shrink-0 opacity-50" />
            )}
            {(!collapsed || isMobile) && (
              <span>{mounted ? (isDark ? "Light" : "Dark") : "Theme"}</span>
            )}
          </button>

          {!isMobile && (
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface-muted/60 text-muted transition-all hover:border-border-strong hover:text-foreground active:scale-95"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-3.5 w-3.5" />
              ) : (
                <PanelLeftClose className="h-3.5 w-3.5" />
              )}
            </button>
          )}
        </div>

        <div
          className={cn(
            "flex items-center gap-2.5 rounded-xl border border-border/60 bg-surface-muted/40 p-2",
            collapsed && !isMobile && "flex-col gap-1.5"
          )}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-xs font-semibold text-background">
            {initials}
          </div>
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-semibold text-foreground">
                {admin.full_name}
              </div>
              <div className="truncate text-[10px] text-muted">{admin.email}</div>
            </div>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            title="Sign out"
            className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted transition-colors hover:bg-rose-500/10 hover:text-rose-500 active:scale-90"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background bg-canvas-dots">
      <SessionKeepAlive />
      <RouteWarmer />
      {navLoading && (
        <div
          aria-hidden="true"
          className="fixed top-0 right-0 left-0 z-[100] h-[2.5px] overflow-hidden bg-accent/15 pointer-events-none"
        >
          <div className="h-full w-1/3 bg-accent animate-nav-bar" />
        </div>
      )}
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-surface lg:block transition-[width] duration-150 ease-out",
          collapsed ? "w-[68px]" : "w-[244px]"
        )}
      >
        {navContent(false)}
      </aside>

      {/* Smooth GPU-composited Mobile 3-line Drawer (never blocks clicks when closed) */}
      <div
        aria-hidden={!mobileOpen}
        className={cn(
          "fixed inset-0 z-50 lg:hidden",
          mobileOpen ? "pointer-events-auto" : "pointer-events-none"
        )}
      >
        <div
          onClick={() => setMobileOpen(false)}
          className={cn(
            "fixed inset-0 bg-black/55 transition-opacity duration-200 ease-out",
            mobileOpen ? "opacity-100" : "opacity-0"
          )}
        />
        <aside
          className={cn(
            "fixed top-0 bottom-0 left-0 z-10 h-full w-[272px] max-w-[82vw] border-r border-border bg-surface shadow-2xl safe-pt safe-pb transform transition-transform duration-200 ease-out will-change-transform",
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          )}
        >
          {navContent(true)}
        </aside>
      </div>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sleek Unified Topbar (safe-pt sits outside bar height so notch never squishes touch targets) */}
        <header className="sticky top-0 z-30 border-b border-border bg-surface safe-pt">
          <div className="flex h-14 sm:h-15 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open menu"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-foreground active:scale-95 active:bg-surface-muted lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <span className="hidden text-xs font-medium text-muted sm:inline">
                {settings.brand_name || "TapSync"}
              </span>
              <span className="hidden text-muted/40 sm:inline">/</span>
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                {currentNav}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Command Palette trigger — Donezo pill search bar */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden h-10 w-[250px] cursor-pointer items-center justify-between rounded-full border border-border bg-surface-muted/75 px-4 text-xs text-muted transition-all hover:border-border-strong hover:text-foreground sm:flex"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Search stand, client...
              </span>
              <kbd className="rounded-full border border-border bg-surface px-2 py-0.5 font-mono text-[10px] text-muted">
                ⌘F
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted sm:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Live Redirect Engine pill with calm breathing pulse */}
            <div
              title="HTTP 307 no-store redirect engine active"
              className="hidden items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-[11px] font-medium text-accent md:inline-flex"
            >
              <span className="relative flex h-2 w-2 items-center justify-center">
                <span className="absolute inline-flex h-full w-full rounded-full bg-accent animate-live-breath" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
              </span>
              Live
            </div>

            <Link
              href="/products?new=1"
              prefetch={true}
              className="bento-hero hidden h-9.5 items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-white transition-all hover:opacity-95 active:scale-95 md:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Product
            </Link>

            {canInstall && (
              <button
                type="button"
                onClick={promptInstall}
                title="Install TapSync app"
                aria-label="Install TapSync app"
                className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-accent/30 bg-accent-soft px-2.5 text-xs font-semibold text-accent active:scale-95 lg:hidden"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-border bg-surface text-muted active:scale-95 active:bg-surface-muted lg:hidden"
            >
              {isDark ? (
                <Sun className="h-4.5 w-4.5" />
              ) : (
                <Moon className="h-4.5 w-4.5" />
              )}
            </button>
          </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6 lg:px-8 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Native-style Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-border bg-surface safe-pb lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 items-stretch px-1">
          {MOBILE_TABS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={true}
                onClick={() => handleNavClick(item.href)}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium active:scale-95",
                  active ? "text-accent" : "text-muted"
                )}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-8 rounded-full bg-accent" />
                )}
                <Icon className="h-5 w-5" strokeWidth={active ? 2.25 : 1.75} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium text-muted active:scale-95"
          >
            <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
            <span>More</span>
          </button>
        </div>
      </nav>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}
