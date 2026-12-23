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
 * Zero heavy JS dependencies -> instant load on 4G NFC tap / QR scan!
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

  return (
    <div
      className={preview ? "relative flex min-h-full w-full flex-col overflow-hidden" : "relative flex min-h-[100dvh] w-full flex-col overflow-x-clip"}
      style={{
        backgroundColor: theme.pageBg,
        color: theme.textPrimary,
      }}
    >
      {/* Ambient Theme Wash */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{ backgroundImage: theme.ambientGlow }}
      />

      <main className="relative z-10 mx-auto flex w-full max-w-[440px] flex-1 flex-col px-5 pt-10 pb-8">
        {/* Profile Header */}
        <header className="flex flex-col items-center text-center">
          <div
            className="relative flex h-24 w-24 items-center justify-center rounded-full p-1 shadow-xl"
            style={{
              background: `linear-gradient(135deg, ${theme.ringColor}, transparent 75%)`,
            }}
          >
            <div
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-full text-2xl font-bold tracking-tight"
              style={{
                backgroundColor: theme.isDark ? "#111827" : "#ffffff",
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

          {hub.badge_text?.trim() && (
            <div
              className="mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold tracking-wide"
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

          <h1 className="mt-3.5 text-2xl font-bold tracking-tight leading-snug">
            {hub.title || "Your Business Name"}
          </h1>

          {hub.subtitle?.trim() && (
            <p
              className="mt-1.5 max-w-[330px] text-sm leading-relaxed"
              style={{ color: theme.textMuted }}
            >
              {hub.subtitle.trim()}
            </p>
          )}
        </header>

        {/* Featured Primary Action(s) */}
        {featured.length > 0 && (
          <section className="mt-7 space-y-3">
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
                  className="group relative flex w-full items-center gap-3.5 overflow-hidden rounded-2xl p-4 shadow-lg transition-transform duration-150 active:scale-[0.985]"
                  style={{
                    background: theme.highlightBg,
                    color: theme.highlightText,
                    border: `1px solid ${theme.highlightBorder}`,
                  }}
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
                    <HubLinkGlyph type={item.type} className="h-6 w-6" />
                  </div>
                  <div className="min-w-0 flex-1 text-left">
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
                      <div className="truncate text-xs opacity-80">{item.subtitle}</div>
                    )}
                  </div>
                  <ArrowUpRight className="h-5 w-5 shrink-0 opacity-80 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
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
                    className="group flex flex-col justify-between rounded-2xl p-4 shadow-sm backdrop-blur-md transition-transform duration-150 active:scale-[0.98]"
                    style={{
                      backgroundColor: theme.cardBg,
                      border: `1px solid ${theme.cardBorder}`,
                      color: theme.textPrimary,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className="flex h-10 w-10 items-center justify-center rounded-xl shadow-sm"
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
                  className="group flex w-full items-center gap-3.5 rounded-2xl p-3.5 shadow-sm backdrop-blur-md transition-transform duration-150 active:scale-[0.985]"
                  style={{
                    backgroundColor: theme.cardBg,
                    border: `1px solid ${theme.cardBorder}`,
                    color: theme.textPrimary,
                  }}
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm"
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
                  <ArrowUpRight
                    className="h-4.5 w-4.5 shrink-0 opacity-60 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    style={{ color: theme.textMuted }}
                  />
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
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium"
              style={{ color: theme.footerText }}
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
