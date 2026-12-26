import { ArrowUpRight, CheckCircle2, Sparkles, Star } from "lucide-react";
import { HubLinkGlyph } from "@/components/hubs/hub-icon";
import { HubUpiCard } from "@/components/hubs/hub-upi-card";
import {
  HUB_THEMES,
  getHubLinkMeta,
  normalizeHubLinkUrl,
  type HubLayoutStyle,
  type HubLinkItem,
  type HubThemeId,
} from "@/lib/smart-hubs";

export interface HubViewData {
  title: string;
  subtitle?: string | null;
  badge_text?: string | null;
  logo_url?: string | null;
  theme: HubThemeId;
  layout_style: HubLayoutStyle;
  links: HubLinkItem[];
  footer_text?: string | null;
}

/**
 * Shared luxury mobile landing view rendered identically on `/h/[slug]` (live
 * customer page) and inside the `/hubs` admin phone preview.
 * Pure CSS GPU-composited ambient motion -> zero heavy JS, 60fps on 4G NFC tap / QR scan!
 */
export function HubView({
  hub,
  preview = false,
}: {
  hub: HubViewData;
  preview?: boolean;
}) {
  const theme = HUB_THEMES[hub.theme] ?? HUB_THEMES.ivory;
  const initials = (hub.title || "B")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  const visibleLinks = (hub.links || []).filter((l) => l.label.trim().length > 0);
  const featured = visibleLinks.filter((l) => l.highlight);
  const regular = visibleLinks.filter((l) => !l.highlight);

  const orbA = theme.isDark ? `${theme.previewAccent}33` : `${theme.previewAccent}24`;
  const orbB = theme.isDark ? "rgba(255,255,255,0.08)" : `${theme.ringColor}28`;
  const gridStroke = theme.isDark ? "rgba(255,255,255,0.045)" : "rgba(15,32,60,0.045)";

  return (
    <div
      className={
        preview
          ? "relative flex min-h-full w-full flex-col overflow-hidden"
          : "relative flex min-h-[100dvh] w-full flex-col overflow-x-clip"
      }
      style={{
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
    >
      {/* Base Ambient Theme Wash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: theme.ambientGlow }}
      />

      {/* Live Kinetic Background Decor (Aurora Silk Orbs + Architectural Orbit Rings + Soft Sparkles) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Subtle micro architectural grid */}
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: `linear-gradient(to right, ${gridStroke} 1px, transparent 1px), linear-gradient(to bottom, ${gridStroke} 1px, transparent 1px)`,
            backgroundSize: "34px 34px",
            maskImage: "radial-gradient(ellipse 85% 65% at 50% 18%, #000 35%, transparent 90%)",
            WebkitMaskImage:
              "radial-gradient(ellipse 85% 65% at 50% 18%, #000 35%, transparent 90%)",
          }}
        />

        {/* Floating Aurora Orb — Top Left */}
        <div
          className="animate-aurora-a absolute -top-20 -left-16 h-64 w-64 rounded-full"
          style={{
            background: `radial-gradient(circle, ${orbA} 0%, transparent 70%)`,
          }}
        />

        {/* Floating Aurora Orb — Mid Right */}
        <div
          className="animate-aurora-b absolute top-44 -right-20 h-72 w-72 rounded-full"
          style={{
            background: `radial-gradient(circle, ${orbB} 0%, transparent 70%)`,
          }}
        />

        {/* Rotating Fine Geometric Halo behind Avatar */}
        <div className="absolute top-6 left-1/2 -translate-x-1/2">
          <div
            className="animate-orbit-slow h-44 w-44 rounded-full border border-dashed opacity-35"
            style={{ borderColor: theme.ringColor }}
          />
        </div>
        <div className="absolute top-2 left-1/2 -translate-x-1/2">
          <div
            className="animate-orbit-reverse h-52 w-52 rounded-full border opacity-20"
            style={{ borderColor: theme.ringColor }}
          />
        </div>

        {/* Delicate floating diamond accents */}
        <svg
          className="animate-twinkle absolute top-14 left-[14%] h-3.5 w-3.5"
          viewBox="0 0 24 24"
          fill={theme.ringColor}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
        <svg
          className="animate-twinkle absolute top-24 right-[15%] h-2.5 w-2.5"
          style={{ animationDelay: "1.8s" }}
          viewBox="0 0 24 24"
          fill={theme.ringColor}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
        <svg
          className="animate-twinkle absolute bottom-24 left-[11%] h-3 w-3"
          style={{ animationDelay: "2.9s" }}
          viewBox="0 0 24 24"
          fill={theme.ringColor}
        >
          <path d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z" />
        </svg>
      </div>

      <main className="relative z-10 mx-auto flex w-full max-w-[440px] flex-1 flex-col px-5 pt-10 pb-8">
        {/* Profile Header */}
        <header className="flex flex-col items-center text-center">
          <div className="relative flex items-center justify-center">
            {/* Soft breathing aura behind emblem */}
            <span
              aria-hidden="true"
              className="animate-radar pointer-events-none absolute h-24 w-24 rounded-full border"
              style={{ borderColor: theme.ringColor }}
            />
            <div
              className="animate-float-calm relative flex h-24 w-24 items-center justify-center rounded-full p-[3px] shadow-[0_18px_40px_-14px_rgba(0,0,0,0.38)]"
              style={{
                background: `linear-gradient(135deg, ${theme.ringColor}, ${
                  theme.isDark ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.85)"
                } 65%, ${theme.ringColor})`,
              }}
            >
              <div
                className="flex h-full w-full items-center justify-center overflow-hidden rounded-full font-serif text-2xl font-semibold tracking-tight"
                style={{
                  backgroundColor: theme.isDark ? "#101520" : "#ffffff",
                  color: theme.textPrimary,
                }}
              >
                {hub.logo_url ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={hub.logo_url}
                    alt={hub.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  initials || "TS"
                )}
              </div>
            </div>
          </div>

          {hub.badge_text?.trim() && (
            <div
              className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.12em] shadow-xs backdrop-blur-md"
              style={{
                backgroundColor: theme.badgeBg,
                color: theme.badgeText,
                border: `1px solid ${theme.cardBorder}`,
              }}
            >
              <CheckCircle2 className="h-3 w-3" />
              {hub.badge_text.trim()}
            </div>
          )}

          <h1 className="mt-3.5 font-serif text-[26px] font-semibold tracking-tight leading-tight">
            {hub.title || "Your Business Name"}
          </h1>

          {hub.subtitle?.trim() && (
            <p
              className="mt-1.5 max-w-[330px] text-[13px] leading-relaxed"
              style={{ color: theme.textMuted }}
            >
              {hub.subtitle.trim()}
            </p>
          )}

          {/* Subtle luxury editorial divider */}
          <div className="mt-5 flex items-center gap-2.5 opacity-60">
            <span className="h-px w-10" style={{ backgroundColor: theme.ringColor }} />
            <span
              className="h-1.5 w-1.5 rotate-45"
              style={{ backgroundColor: theme.ringColor }}
            />
            <span className="h-px w-10" style={{ backgroundColor: theme.ringColor }} />
          </div>
        </header>

        {/* Featured Primary Action(s) */}
        {featured.length > 0 && (
          <section className="mt-6 space-y-3">
            {featured.map((item) => {
              if (item.type === "upi") {
                return (
                  <HubUpiCard
                    key={item.id}
                    item={item}
                    businessName={hub.title}
                    themeId={hub.theme}
                    layoutStyle={hub.layout_style}
                    featured
                    preview={preview}
                  />
                );
              }
              const href = normalizeHubLinkUrl(item.url, item.type, hub.title) || "#";
              const isExternal = href.startsWith("http");
              return (
                <a
                  key={item.id}
                  href={preview ? undefined : href}
                  target={!preview && isExternal ? "_blank" : undefined}
                  rel={!preview && isExternal ? "noopener noreferrer" : undefined}
                  className="group relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl p-4 shadow-[0_14px_34px_-12px_rgba(0,0,0,0.32)] transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985]"
                  style={{
                    background: theme.highlightBg,
                    color: theme.highlightText,
                    border: `1px solid ${theme.highlightBorder}`,
                  }}
                >
                  {/* Soft diagonal light sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/15 to-transparent animate-shimmer"
                  />
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 shadow-inner backdrop-blur-sm">
                    <HubLinkGlyph type={item.type} className="h-6 w-6" />
                  </div>
                  <div className="relative min-w-0 flex-1 text-left">
                    {item.type === "google_review" && (
                      <div className="mb-0.5 flex items-center gap-0.5 text-amber-300">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <Star key={n} className="h-3 w-3" fill="currentColor" />
                        ))}
                      </div>
                    )}
                    <div className="truncate text-[15px] font-bold tracking-tight">
                      {item.label}
                    </div>
                    {item.subtitle && (
                      <div className="truncate text-xs opacity-85">{item.subtitle}</div>
                    )}
                  </div>
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/12 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                    <ArrowUpRight className="h-4.5 w-4.5" />
                  </div>
                </a>
              );
            })}
          </section>
        )}

        {/* Regular Links (List or 2-col Bento Tiles) */}
        {regular.length > 0 && (
          <section
            className={
              hub.layout_style === "bento"
                ? "mt-3.5 grid grid-cols-2 gap-3"
                : "mt-3.5 space-y-2.5"
            }
          >
            {regular.map((item) => {
              if (item.type === "upi") {
                return (
                  <HubUpiCard
                    key={item.id}
                    item={item}
                    businessName={hub.title}
                    themeId={hub.theme}
                    layoutStyle={hub.layout_style}
                    preview={preview}
                  />
                );
              }
              const meta = getHubLinkMeta(item.type);
              const href = normalizeHubLinkUrl(item.url, item.type, hub.title) || "#";
              const isExternal = href.startsWith("http");

              if (hub.layout_style === "bento") {
                return (
                  <a
                    key={item.id}
                    href={preview ? undefined : href}
                    target={!preview && isExternal ? "_blank" : undefined}
                    rel={!preview && isExternal ? "noopener noreferrer" : undefined}
                    className="group flex flex-col justify-between rounded-2xl p-4 shadow-[0_6px_20px_-12px_rgba(0,0,0,0.18)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]"
                    style={{
                      backgroundColor: theme.cardBg,
                      border: `1px solid ${theme.cardBorder}`,
                      color: theme.textPrimary,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-105"
                        style={{
                          background: meta.iconBg,
                          color: meta.iconColor,
                        }}
                      >
                        <HubLinkGlyph type={item.type} className="h-5 w-5" />
                      </div>
                      <ArrowUpRight
                        className="h-4 w-4 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        style={{ color: theme.textMuted }}
                      />
                    </div>
                    <div className="mt-4 text-left">
                      <div className="text-[13.5px] font-semibold leading-snug line-clamp-2">
                        {item.label}
                      </div>
                      {item.subtitle && (
                        <div
                          className="mt-0.5 truncate text-[11px]"
                          style={{ color: theme.textMuted }}
                        >
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </a>
                );
              }

              return (
                <a
                  key={item.id}
                  href={preview ? undefined : href}
                  target={!preview && isExternal ? "_blank" : undefined}
                  rel={!preview && isExternal ? "noopener noreferrer" : undefined}
                  className="group flex w-full items-center gap-3.5 rounded-2xl p-3.5 shadow-[0_6px_20px_-12px_rgba(0,0,0,0.16)] backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.985]"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: `1px solid ${theme.cardBorder}`,
                    color: theme.textPrimary,
                  }}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs transition-transform duration-200 group-hover:scale-105"
                    style={{
                      background: meta.iconBg,
                      color: meta.iconColor,
                    }}
                  >
                    <HubLinkGlyph type={item.type} className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
                    <div className="truncate text-[14.5px] font-semibold tracking-tight">
                      {item.label}
                    </div>
                    {item.subtitle && (
                      <div
                        className="truncate text-xs"
                        style={{ color: theme.textMuted }}
                      >
                        {item.subtitle}
                      </div>
                    )}
                  </div>
                  <div
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    style={{
                      backgroundColor: theme.isDark
                        ? "rgba(255,255,255,0.06)"
                        : "rgba(15,32,60,0.045)",
                    }}
                  >
                    <ArrowUpRight
                      className="h-4 w-4 opacity-75"
                      style={{ color: theme.textMuted }}
                    />
                  </div>
                </a>
              );
            })}
          </section>
        )}

        {visibleLinks.length === 0 && (
          <div
            className="mt-8 rounded-2xl border border-dashed p-8 text-center text-xs"
            style={{ borderColor: theme.cardBorder, color: theme.textMuted }}
          >
            Links will appear here once added.
          </div>
        )}

        {/* Footer */}
        <footer className="mt-auto pt-10 text-center">
          {hub.footer_text?.trim() && (
            <div
              className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[10.5px] font-medium tracking-wide backdrop-blur-sm"
              style={{
                color: theme.footerText,
                borderColor: theme.cardBorder,
                backgroundColor: theme.isDark
                  ? "rgba(255,255,255,0.03)"
                  : "rgba(255,255,255,0.55)",
              }}
            >
              <Sparkles className="h-3 w-3 opacity-75" />
              {hub.footer_text.trim()}
            </div>
          )}
        </footer>
      </main>
    </div>
  );
}
