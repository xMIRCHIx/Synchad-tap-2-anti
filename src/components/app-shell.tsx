"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { AnimatePresence, motion } from "framer-motion";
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
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { CommandPalette } from "@/components/command-palette";
import { SessionKeepAlive, usePwaInstall } from "@/components/pwa-provider";
import { cn } from "@/lib/utils";
import type { AdminUser, WorkspaceSettings } from "@/types/database";
import { toast } from "sonner";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/products", label: "Products", icon: QrCode },
  { href: "/batches", label: "Bulk Batches", icon: Layers },
  { href: "/print-studio", label: "Print Studio", icon: Printer },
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
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();
  const { canInstall, promptInstall } = usePwaInstall();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [mounted, setMounted] = React.useState(false);

  const isDark = mounted && resolvedTheme === "dark";
  const toggleTheme = () => setTheme(resolvedTheme === "dark" ? "light" : "dark");

  React.useEffect(() => {
    setMounted(true);
  }, []);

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
    router.push("/login");
    router.refresh();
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
          "flex h-15 items-center border-b border-border px-4",
          collapsed && !isMobile ? "justify-center px-2" : "justify-between"
        )}
      >
        <Link
          href="/"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-2.5 overflow-hidden"
        >
          <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-foreground text-background shadow-sm transition-transform duration-200 group-hover:scale-105">
            <Nfc className="h-4.5 w-4.5" strokeWidth={2} />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-surface bg-emerald-500" />
          </div>
          {(!collapsed || isMobile) && (
            <div className="truncate">
              <div className="text-sm font-semibold tracking-tight text-foreground">
                {settings.brand_name || "TapSync"}
              </div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-muted">
                NFC · QR Studio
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

      {/* Nav links with shared-layout active pill */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
        {NAV_ITEMS.map((item) => {
          const active = isActive(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              onClick={() => setMobileOpen(false)}
              title={collapsed && !isMobile ? item.label : undefined}
              className={cn(
                "group relative flex items-center gap-3 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors duration-150",
                collapsed && !isMobile && "justify-center px-0",
                active ? "text-accent" : "text-muted hover:text-foreground"
              )}
            >
              {active && (
                <motion.span
                  layoutId={isMobile ? "nav-active-mobile" : "nav-active-desktop"}
                  transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-accent-soft border border-accent/15"
                />
              )}
              {!active && (
                <span className="absolute inset-0 rounded-xl bg-transparent transition-colors group-hover:bg-surface-muted/80" />
              )}
              <Icon
                className={cn(
                  "relative z-10 h-4.5 w-4.5 shrink-0 transition-transform duration-150 group-hover:scale-105",
                  active ? "text-accent" : "text-muted group-hover:text-foreground"
                )}
                strokeWidth={active ? 2.15 : 1.75}
              />
              {(!collapsed || isMobile) && (
                <span className="relative z-10 truncate">{item.label}</span>
              )}
              {active && (!collapsed || isMobile) && (
                <span className="relative z-10 ml-auto h-1.5 w-1.5 rounded-full bg-accent shadow-[0_0_8px_var(--accent)]" />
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
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 border-r border-border bg-surface lg:block transition-[width] duration-150 ease-out",
          collapsed ? "w-[68px]" : "w-[244px]"
        )}
      >
        {navContent(false)}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="fixed inset-0 bg-black/55"
              onClick={() => setMobileOpen(false)}
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 380 }}
              className="relative z-10 h-full w-[264px] border-r border-border bg-surface shadow-2xl safe-pt safe-pb"
            >
              {navContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sleek Unified Topbar */}
        <header className="sticky top-0 z-30 flex h-14 sm:h-15 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6 lg:bg-surface/90 lg:px-8 lg:backdrop-blur-sm safe-pt">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-foreground lg:hidden"
            >
              <Menu className="h-4.5 w-4.5" />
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
            {/* Command Palette trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden h-8.5 w-[210px] cursor-pointer items-center justify-between rounded-lg border border-border bg-surface-muted/60 px-3 text-xs text-muted transition-all hover:border-border-strong hover:text-foreground sm:flex"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                Jump or run...
              </span>
              <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted sm:hidden"
            >
              <Search className="h-4 w-4" />
            </button>

            {/* Live Redirect Engine pill */}
            <div
              title="HTTP 307 no-store redirect engine active"
              className="hidden items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 md:inline-flex"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              307 Live
            </div>

            <Link
              href="/products?new=1"
              className="hidden h-8.5 items-center gap-1.5 rounded-lg bg-foreground px-3 text-xs font-medium text-background transition-all hover:opacity-90 active:scale-95 md:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              New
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
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg border border-border bg-surface text-muted active:scale-95 lg:hidden"
            >
              {isDark ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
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
                className={cn(
                  "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium active:scale-95",
                  active ? "text-accent" : "text-muted"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-bottom-active"
                    transition={{ type: "spring", stiffness: 500, damping: 36 }}
                    className="absolute top-0 h-0.5 w-8 rounded-full bg-accent"
                  />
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
