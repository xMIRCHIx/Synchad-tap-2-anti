# TapSync (Synchad Tap) — Project Brief & System Handoff

> Read this file first when resuming development on a new machine or with a new AI agent. It captures the business goal, complete architecture, database schema, routes, setup steps, and roadmap. **Never store real secrets or passwords in this file.**

---

## 1. What This Software Does

**TapSync** is a custom, admin-only B2B SaaS CRM built for selling and managing **physical NFC + dynamic QR code products** — such as:
- Google Review stands (e.g., 5×5 inch acrylic stands)
- Digital visiting cards
- Instagram / WhatsApp direct cards
- Restaurant menus
- UPI / payment stands
- Custom smart products

### Core Business Flow
1. Admin creates **1 product** or **bulk-generates up to 500 units** (e.g., 40 NFC stickers at once).
2. Each product gets:
   - A unique human-readable ID (`TS-0001`, `TS-0002`, … — prefix editable in Settings)
   - A permanent **QR link**: `{BASE_URL}/q/{qr_short_code}`
   - A permanent **NFC link**: `{BASE_URL}/n/{nfc_short_code}`
3. The QR code is printed once (standalone PNG/SVG/PDF or placed onto custom 300 DPI stand designs via Print Studio). The NFC link is written once onto the physical sticker/card (via NFC Tools or direct browser **Web NFC API** on Android Chrome).
4. **Never reprint or rewrite again:** From the dashboard, the admin can change the destination URL anytime (e.g., Google Review today → Instagram tomorrow). QR and NFC can share one destination URL **or** point to **two separate URLs**.
5. When a customer scans or taps, they are redirected directly to the destination via **HTTP `307 Temporary Redirect`** with `Cache-Control: no-store` — zero intermediate pages, zero ads, zero login screens.

---

## 2. Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript (strict)
- **Styling & UI:** Tailwind CSS v4, `next-themes` (Dark/Light mode), `framer-motion`, `lucide-react`, `sonner` toasts
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL + RLS + Supabase Auth + Storage Buckets) via `@supabase/ssr` & `@supabase/supabase-js` (`server-only` isolation for admin client)
- **Validation:** `zod`, `react-hook-form`, `@hookform/resolvers`
- **QR & Print Engine:**
  - `qr-code-styling` (styled live QR with solid/gradient colors, dot & corner shapes, center logo; PNG/SVG/PDF & bulk ZIP export)
  - `qrcode` (high-res canvas QR rendering for Print Studio batch composer)
  - `pdf-lib` (single QR PDF & multi-page 300 DPI print-ready PDF with crop marks)
  - `jszip` (bulk pure QR ZIP & bulk Print Studio PNG ZIP downloads)
  - `papaparse` (CSV export for products, NFC links, and analytics)
- **Charts:** `recharts` (area, donut, horizontal bar, side-by-side daily comparison bar charts)

---

## 3. Repository & Environment Reference

- **GitHub Repo:** `https://github.com/xMIRCHIx/Synchad-tap-2-anti` (`main` branch)
- **Supabase Project ID:** `caszyopkqhkflbpdpmva`
  - Supabase URL: `https://caszyopkqhkflbpdpmva.supabase.co`
  - *(Deprecated earlier project `rouzljnnfjhncobfcdha` is completely removed — do not use it.)*
- **Vercel Project Name:** `synchad-tap-2-anti`
- **Admin Login:** Created via `npm run setup:admin` and stored in Supabase Auth + `public.admin_users`. (Get credentials from owner / `.env.local` — never commit passwords.)

### Required Environment Variables (`.env.local` / Vercel)
See `.env.example` for the template:
- `NEXT_PUBLIC_APP_URL` — Base URL used by UI/QR generation (no hardcoded domains anywhere!). Use `http://localhost:3000` locally, `https://synchad-tap-2-anti.vercel.app` for testing, and your **short custom domain** (e.g., `https://tap.yourdomain.com`) before printing final production stands or locking NFC tags.
- `REDIRECT_BASE_URL` — Same base URL used by server-side redirect fallback handling.
- `NEXT_PUBLIC_SUPABASE_URL` — Supabase project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase anon public key.
- `SUPABASE_SERVICE_ROLE_KEY` — **Server-only secret** (never sent to client, protected with `import "server-only"`).
- `ANALYTICS_HASH_SALT` — Random string for daily-rotating privacy-safe visitor hash (no raw IPs stored).

> **Important:** Because `NEXT_PUBLIC_APP_URL` is embedded at build time for client components, always **redeploy on Vercel** after changing it.

---

## 4. Application Routes & Features Built

### Public Redirect Engine (No Auth)
| Route | File | Purpose |
| --- | --- | --- |
| `GET /q/[code]` | `src/app/q/[code]/route.ts` | Logs QR scan atomically via RPC → `307` redirect (`no-store`) |
| `GET /n/[code]` | `src/app/n/[code]/route.ts` | Logs NFC tap atomically via RPC → `307` redirect (`no-store`) |
| `/s/[status]` | `src/app/s/[status]/page.tsx` | Branded fallback page only for `paused`, `unassigned`, or `not-found` |
| `GET /api/health` | `src/app/api/health/route.ts` | Health check endpoint |

### Auth & Middleware
- `src/proxy.ts` — Next.js 16 proxy middleware protecting all admin routes while leaving `/q/`, `/n/`, `/s/`, `/login`, `/api/health` public.
- `/login` (`src/app/login/page.tsx`) — Architectural split-screen login with animated virtual NFC + QR stand showcase.

### Protected Admin Workspace (`src/app/(dashboard)/`)
| Route | Key Features |
| --- | --- |
| `/` (`page.tsx`) | **Overview Dashboard:** Animated KPI cards with mini SVG sparklines (Revenue, Pending Dues, QR Scans, NFC Taps), interactive Production Pipeline (`Created → NFC Written → QR Printed → Assigned → Delivered`), 30-day Area Chart, Channel Split Donut (with center total), Cost vs Margin visual bar, Product Mix horizontal Bar Chart, Top Performing list, pulsing Live Activity feed. |
| `/products` (`products/page.tsx`) | **Products Table:** Search & multi-filter (type, status, payment, batch). Inline 1-click toggles for **Active status**, **NFC Written**, **QR Printed**, **Delivered**, and **Payment Status dropdown**. Quick Edit modal (pencil / click price or URL), Quick QR Preview modal (live preview + copy + PNG download), Bulk Edit modal (URL, customer, status, payment, selling/cost price), Bulk QR ZIP download, CSV export, Send to Print Studio. |
| `/products/[id]` (`products/[id]/page.tsx`) | **Product Detail Studio:** Animated tabs (`layoutId`): (1) **Destinations & Links** (Shared vs Separate QR/NFC URLs + URL change history with Revert/Undo), (2) **QR Studio** (colors, gradients, dot/corner shapes, logo upload, presets, PNG/SVG/PDF export, **Apply Style to Entire Batch**), (3) **NFC Programmer** (copy, NTAG213/215/216 byte-size calculator, Android Chrome **Web NFC API** writer, NFC Tools guide), (4) **Customer & Pricing** (customer link, selling/cost/paid/profit/due, fulfillment checklist), (5) **Analytics** (30-day chart, channel split, OS breakdown, recent scan log). |
| `/batches` (`batches/page.tsx`) | **Bulk Batches:** Atomic generation of 1–500 unique products in one click. Progress bars (`NFC Written`, `QR Printed`, `Assigned`), financials, **QR Only (ZIP)** button, **NFC Links CSV** export, **Open in Print Studio**, and **Edit Batch** modal (rename, change prices/notes, optionally push prices / destination URL / customer to all units in the batch). |
| `/print-studio` (`print-studio/page.tsx`) | **300 DPI Print Studio:** Upload custom artwork (PNG/JPG/WebP), set physical size (`in` / `cm` / `mm`) & DPI (`150` / `300` / `450`), drag & resize QR box live, toggle white backing/padding/color, optional Product ID & Customer Name overlay, save reusable templates, preview every unit, export **Single PNG**, **Bulk ZIP (PNGs)**, or **Multi-page PDF with crop marks**. |
| `/customers` (`customers/page.tsx`) | **Customers CRM:** Reusable client directory showing linked product count, total scans+taps, pending dues & paid-progress bar per customer. Click stats to view **Linked Products Modal**, export **Customers CSV**, and add/edit/delete customers. |
| `/analytics` (`analytics/page.tsx`) | **Global Analytics:** `7d / 30d / 90d` toggle, daily area chart, donut channel split, 14-day side-by-side **QR vs NFC Bar Chart**, animated OS breakdown progress bars, device badges, top products table, CSV export. |
| `/settings` (`settings/page.tsx`) | **5-Tab Settings Hub:** (1) **General & Theme** (brand, ID prefix, currency, live **6-color Accent Theme Picker**), (2) **QR Defaults** (live preview editor for default QR shape/colors/gradient + preset manager), (3) **Pricing Rules** (defaults with live Margin % badge), (4) **Environment & API** (masked write-only `.env.local` editor on localhost / copy `.env` block on Vercel + random salt generator + **Live System Diagnostics** with latency ms), (5) **Account & Backup** (change admin password, sign out all devices, **1-click Full JSON Backup**). |

### Global UX & Micro-Interactions
- **Command Palette (`Ctrl + K` / `⌘K`):** `src/components/command-palette.tsx` — debounced **live Supabase search** for products & customers, jump to any route, trigger New Product / Bulk Batch, toggle Dark/Light mode.
- **Route Loading Skeleton:** `src/app/(dashboard)/loading.tsx` — instant smooth shimmer transitions.
- **Shared Motion Shell:** `src/components/app-shell.tsx` — collapsible sidebar with `layoutId` floating active pill, mobile slide-over drawer, unified topbar with `307 Live` pulse badge.
- **Reusable UI Primitives:** `src/components/ui/primitives.tsx` — spring `Modal` (`AnimatePresence`), `Switch`, `CopyIconButton` (morphs into green checkmark for 1.5s), `AnimatedNumber` (count-up KPIs).

---

## 5. Database Schema (Supabase PostgreSQL)

Migration file: `supabase/migrations/0001_initial_schema.sql` (already applied on project `caszyopkqhkflbpdpmva`).

- **Tables:**
  - `admin_users` (allowlist referencing `auth.users`)
  - `workspace_settings` (singleton row `id=1`)
  - `customers`
  - `batches`
  - `products` (unique `product_code`, `qr_short_code`, `nfc_short_code`, destination fields, pricing, fulfillment booleans, `qr_config jsonb`, counters)
  - `scan_events` (channel, timestamp, device_type, os, browser, referrer, daily salted `visitor_hash`, country)
  - `url_change_logs` (history for undo/revert)
  - `qr_presets` (3 defaults seeded: `Obsidian Clean`, `Teal Luxe`, `Midnight Gold`)
  - `print_templates`
- **Storage Buckets:** `qr-logos` (public read, admin write), `print-templates` (public read, admin write)
- **RPC Functions:**
  - `is_admin()` — RLS helper checking `admin_users`
  - `next_product_code()` — collision-safe sequential ID generator
  - `generate_product_batch(...)` — atomic bulk creation (1–500 units)
  - `resolve_and_log_scan(...)` — `service_role`-only atomic lookup + counter increment + event insert
  - `get_analytics_series(p_days, p_product_id)` — daily QR/NFC/unique-visitor time-series
- **Security:** RLS is enabled on **every** table. Anonymous users cannot read or write business data. `SUPABASE_SERVICE_ROLE_KEY` is strictly isolated via `import "server-only"`.

---

## 6. Key File Map

```text
src/
├── proxy.ts                              # Next.js 16 auth middleware
├── types/database.ts                     # Shared TypeScript interfaces
├── lib/
│   ├── actions.ts                        # All Server Actions (CRUD, bulk edit, batch sync, presets, settings)
│   ├── constants.ts                      # Product types, payment meta, default QR config
│   ├── qr-export.ts                      # Pure QR-only PNG/SVG/ZIP exporter (shared)
│   ├── redirect-handler.ts               # Core HTTP 307 no-store redirect handler
│   ├── user-agent.ts                     # Device/OS/browser parser + daily visitor hash
│   ├── utils.ts                          # Env base URL, link builders, NDEF byte estimator, formatting
│   ├── validators.ts                     # Zod schemas & safe URL validator
│   └── supabase/
│       ├── admin.ts                      # server-only service_role client
│       ├── auth.ts                       # getAuthenticatedAdmin, requireAdmin, getWorkspaceSettings
│       ├── client.ts                     # Browser Supabase client
│       └── server.ts                     # SSR cookie Supabase client
├── components/
│   ├── app-shell.tsx
│   ├── command-palette.tsx
│   ├── theme-provider.tsx
│   ├── ui/primitives.tsx
│   ├── dashboard/ (overview-charts.tsx, overview-kpis.tsx)
│   ├── products/ (products-client.tsx, create-product-modal.tsx, product-detail-client.tsx, qr-studio.tsx, nfc-programmer.tsx)
│   ├── batches/batches-client.tsx
│   ├── print-studio/print-studio-client.tsx
│   ├── customers/customers-client.tsx
│   ├── analytics/analytics-client.tsx
│   └── settings/settings-client.tsx
└── app/
    ├── globals.css
    ├── layout.tsx
    ├── login/page.tsx
    ├── q/[code]/route.ts
    ├── n/[code]/route.ts
    ├── s/[status]/page.tsx
    ├── api/health/route.ts
    └── (dashboard)/ (page.tsx, products/, batches/, print-studio/, customers/, analytics/, settings/)
scripts/
└── setup-supabase.mjs                    # Ensures buckets & creates/promotes admin user
supabase/
└── migrations/0001_initial_schema.sql    # Full schema, RPCs, RLS, storage policies, seed presets
```

---

## 7. Quick Setup on a New System

```bash
# 1. Clone repo
git clone https://github.com/xMIRCHIx/Synchad-tap-2-anti.git
cd Synchad-tap-2-anti

# 2. Install packages
npm install

# 3. Create .env.local from .env.example and fill in Supabase keys
# (Windows PowerShell)
Copy-Item .env.example .env.local

# 4. Run locally
npm run dev

# 5. Typecheck & Production build verification
npm run typecheck
npm run build
```

*(You do **not** need to re-run `0001_initial_schema.sql` or `npm run setup:admin` unless creating a brand-new Supabase project or adding another admin account.)*

---

## 8. Important Reminders & Roadmap for Next Steps

### Before Final Physical Production
1. Connect a **short custom domain** (e.g., `go.synchad.in` or `tap.synchad.in`) in Vercel → Domains, update `NEXT_PUBLIC_APP_URL` and `REDIRECT_BASE_URL`, and **redeploy**.
2. Rotate `SUPABASE_SERVICE_ROLE_KEY` in Supabase Dashboard before final production launch (update Vercel env var + redeploy).
3. Test 1–2 real NFC stickers and QR prints end-to-end on iPhone & Android before printing 40+ stands or permanently locking tags.

### Ideas for Future Features
- **Static Direct QR toggle** (optional per product, encodes destination directly without redirect/tracking when a client specifically wants Google's URL in the camera preview).
- **Customer Portal / Login** (let clients log in to view their own scan counts & edit their own Google/Instagram link).
- **Invoice / Payment Receipt PDF generator** per customer/order.
- **Multi-link Bio / Mini Landing Page mode** (optional mode for visiting cards showing Instagram + WhatsApp + Google Review + Phone on one card).
- **Live WhatsApp notification / low-stock alerts** & global search inside `Ctrl+K` querying live products/customers from Supabase.
- **Custom fallback page branding** editable from Settings (logo + contact button when a tag is paused or unassigned).
