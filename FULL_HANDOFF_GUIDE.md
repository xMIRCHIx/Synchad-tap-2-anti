# TapSync (Synchad Tap) — Complete Handoff Guide

> **For the next developer or AI agent:** Read this file first before modifying anything. It documents **everything built, deployed, and verified** up to commit `f1db607` so you can resume immediately from the zip/repo with zero lost context. **No real secrets, API keys, or passwords are stored here.**

---

## 1. Current Live Status (Everything Completed & Verified)

- **GitHub Repo:** `https://github.com/xMIRCHIx/Synchad-tap-2-anti` (`main` branch)
- **Latest Code Commit:** `f1db607`
- **Live Vercel App:** `https://synchad-tap-2-anti.vercel.app` (connected to GitHub `main` for auto-deploy)
- **Active Supabase Project:** `caszyopkqhkflbpdpmva` (`https://caszyopkqhkflbpdpmva.supabase.co`)
  - *(Note: Earlier test project `rouzljnnfjhncobfcdha` was replaced and completely removed from the codebase.)*
- **Database Migrations Applied & Live-Verified:**
  - `supabase/migrations/0001_initial_schema.sql` — applied ✅
  - `supabase/migrations/0002_product_types.sql` — applied & live-verified on both `products` and `batches` ✅
- **Storage Buckets Ready:** `qr-logos` (public read, admin write), `print-templates` (public read, admin write) ✅
- **Admin Auth:** Configured in Supabase Auth + `public.admin_users` (`owner` role). Credentials kept private by the owner — never commit them.
- **Live End-to-End Test Passed:** Real QR scan & NFC tap tracking confirmed working on Vercel (`TS-0003 · chai wala`, `menu` type, live counters updating).

### Commit History Summary
| Commit | What Was Added |
| --- | --- |
| `4884aad` | Initial full-stack Next.js 16 + TypeScript + Tailwind v4 + Supabase NFC & Dynamic QR CRM (Overview, Products, Batches, QR Studio, NFC Programmer, 300 DPI Print Studio, Customers, Analytics, Settings, `307` Redirect Engine, RLS, Setup Script) |
| `e69bda2` | Merged GitHub initial commit cleanly |
| `5e73f3c` | Added `PROJECT_BRIEF.md` initial handoff doc |
| `717506b` | Rebuilt 5-tab Settings (Live 6-color Accent Theme Picker, QR Defaults editor, Pricing Rules with Margin %, masked `.env.local` editor / Vercel `.env` copy block, Live System Diagnostics with latency ms, Change Password, Sign Out All, Full JSON Backup), Customer Linked Products modal + Paid Progress bar + CSV export, live Supabase search in `Ctrl+K` Command Palette, Print Studio center crosshair guides & H/V/Reset alignment, Quick QR Preview PNG + SVG download, `loading.tsx` shimmer skeleton |
| `1f38546` | Added row-level **Delete** button on Products table, individual & bulk **Reset Test Scans/Taps (0/0)** (keeps product & links safe), **Clear Test Data & Database Reset Danger Zone** in Settings (3 safe scopes preserving admin login & presets), **0ms optimistic UI toggles** (`Active`, `NFC`, `QR`, `Delivered`, `Payment`), sidebar `prefetch={true}`, snappier `0.14s` transitions, and Chrome password autofill fix (`autoComplete="new-password"`) on Settings secret inputs |
| `09b3919` | Added **12 built-in QR design gallery** (including **Classic Normal B&W**, Obsidian Clean, Matte Graphite, Teal Luxe, Midnight Gold, Dark Acrylic, Google Review, Instagram Pop, WhatsApp Direct, Royal Sapphire, Cafe Espresso, Rose Gold) in both QR Studio & Settings → QR Defaults (switching preserves uploaded center logo!) |
| `f1db607` | Expanded product types from 7 → **14** (added `website`, `youtube`, `facebook`, `linkedin`, `maps`, `portfolio`, `wifi`, plus optional custom category label input when picking `Custom / Other`), added `supabase/migrations/0002_product_types.sql`, and added graceful `CHECK`-constraint fallback inside `src/lib/actions.ts` |

---

## 2. How the Software Works (Core Concept)

**TapSync** manages physical NFC + dynamic QR products sold to local businesses (Google Review stands, digital visiting cards, menus, Instagram/WhatsApp/Website cards, UPI payment stands, etc.).

1. **Create 1 product or generate up to 500 in bulk** (e.g., 40 NFC stickers at once).
2. Each product receives:
   - Unique ID (`TS-0001`, `TS-0002`, … — prefix editable in Settings)
   - Permanent **QR link:** `{BASE_URL}/q/{qr_short_code}`
   - Permanent **NFC link:** `{BASE_URL}/n/{nfc_short_code}`
3. **Every product has its own separate unique QR & NFC link** (zero duplicates — guaranteed by database `UNIQUE` constraints + collision-safe generator).
4. **Never reprint or rewrite physical stock:** Edit destination URL anytime from the dashboard (Google Review today → Instagram tomorrow → Website next week). QR & NFC can share **one URL** or use **two separate URLs**.
5. **Instant HTTP `307 Temporary Redirect` (`Cache-Control: no-store`):**
   - Customers scanning QR or tapping NFC go directly to the destination URL with **zero intermediate pages, ads, or login screens**.
   - `307` prevents browser permanent caching (unlike `301`), so URL edits take effect on the **very next scan/tap**.
   - `resolve_and_log_scan` RPC executes atomically server-side (`service_role` only) to resolve the URL, increment `qr_scan_count` / `nfc_tap_count`, update `last_scanned_at`, and log device/OS/browser + privacy-safe daily-salted `visitor_hash` (no raw IPs stored).
6. **Zero hardcoded domains:** Only short codes live in the database. All links derive from `NEXT_PUBLIC_APP_URL` / `REDIRECT_BASE_URL` env vars.

### Checklist Icons vs Active Toggle (Important UX Meaning)
- **Checklist icons** (`NFC` blue, `QR` teal, `Box/Delivered` green): Internal fulfillment tracking badges only. Toggling them ON/OFF **never affects customer redirects**.
- **Active switch** (green toggle): Controls live redirects. Turning it **OFF** immediately pauses the tag (shows `/s/paused` screen); turning it **ON** restores instant redirects.

---

## 3. Tech Stack

- **Framework:** Next.js `16.5.3` (App Router, Turbopack), React 19, TypeScript (strict)
- **Styling & Motion:** Tailwind CSS v4, `next-themes` (Dark/Light mode), live 6-color Accent Theme Picker (`Teal`, `Sapphire`, `Emerald`, `Amber`, `Rose`, `Monochrome` in `localStorage`), `framer-motion`, `lucide-react`, `sonner` toasts
- **Backend / Security / Storage:** Supabase (PostgreSQL, Auth, Storage, strict RLS) via `@supabase/ssr` & `@supabase/supabase-js` with `import "server-only"` isolation for `SUPABASE_SERVICE_ROLE_KEY`
- **QR & Print Studio:** `qr-code-styling` (styled PNG/SVG/PDF + bulk ZIP), `qrcode` (canvas batch renderer for Print Studio), `pdf-lib` (single & multi-page 300 DPI PDFs with crop marks), `jszip`, `papaparse`
- **Charts & Validation:** `recharts`, `zod`, `react-hook-form`, `@hookform/resolvers`, `date-fns`

---

## 4. Complete Routes & Features Map

### Public Routes (No Auth Required)
- `GET /q/[code]` — QR scan redirect handler (`307` + `no-store`)
- `GET /n/[code]` — NFC tap redirect handler (`307` + `no-store`)
- `GET /s/[status]` — Clean fallback screen only for `paused`, `unassigned`, or `not-found`
- `GET /api/health` — JSON health endpoint
- `/login` — Split-screen login with animated virtual NFC + QR stand showcase
- `src/proxy.ts` — Next.js 16 auth middleware protecting all admin routes

### Protected Admin Workspace (`src/app/(dashboard)/`)
- `/` **Overview Dashboard:** Animated KPI cards with mini SVG sparklines (Revenue, Pending Dues, QR Scans, NFC Taps), interactive **Production Pipeline** (`Created → NFC Written → QR Printed → Assigned → Delivered`), 30-day Area Chart, Channel Split Donut (with center total), Cost vs Margin bar, Product Mix horizontal Bar Chart, Top Performing list, pulsing Live Activity feed.
- `/products` **Products Table:** Search & multi-filter (type, status, payment, batch), **0ms optimistic inline toggles** for `NFC Written`, `QR Printed`, `Delivered`, `Payment Status` dropdown, and `Active` switch. Actions per row: **Quick QR Preview (PNG + SVG + copy links)**, **Copy NFC Link** (morphs to checkmark), **Quick Edit Modal**, **Reset Test Scans (0/0)** (appears when scans/taps > 0), **Full Studio**, and **Delete (Trash)**. Bulk selection bar: **Bulk Edit Modal**, NFC Done, Printed, **QRs (ZIP)**, **Reset Scans**, Print Studio, Delete, Export CSV.
- `/products/[id]` **Product Detail Studio** (animated `layoutId` tabs):
  1. *Destinations & Links:* Shared vs Separate QR/NFC URLs + URL change history with **Revert/Undo**.
  2. *QR Studio:* **12 built-in QR designs** (incl. Classic Normal B&W), custom solid/gradient colors, dot/corner shapes, center logo upload (`qr-logos`), saved presets, **PNG / SVG / PDF** export, and **Apply Style to Entire Batch**.
  3. *NFC Programmer:* One-click copy, NTAG213/215/216 byte capacity estimator, Android Chrome **Web NFC API** direct writer, NFC Tools guide.
  4. *Customer & Pricing:* Assign customer, selling/cost/paid/profit/balance due, payment status, checklist, notes.
  5. *Analytics:* Product-level 30-day chart, channel split, OS breakdown, recent scan log, **Reset Test Counts (0/0)**.
- `/batches` **Bulk Batches:** Atomic generation of 1–500 unique units, fulfillment progress bars, financials, **Edit Batch Modal** (rename, change prices/notes, optionally push prices / destination URL / customer to all units in batch), **View Products**, **Open in Print Studio**, **QR Only (ZIP)** (pure high-res QR PNGs with zero template), **NFC Links CSV**, Delete Batch.
- `/print-studio` **300 DPI Print Studio:** Upload custom artwork (`print-templates`, PNG/JPG/WebP), set physical size (`in` / `cm` / `mm`) & DPI (`150` / `300` / `450`), drag & resize QR box with dashed center crosshair snap guides + **Center H / Center V / Reset** buttons, white backing/padding controls, optional Product ID & Customer Name overlay, reusable saved templates, export **Single PNG**, **Bulk ZIP (PNGs)**, or **Multi-page PDF with crop marks**.
- `/customers` **Customers CRM:** Reusable client cards showing unit count, scans+taps, dues, and paid progress bar. Click stats card to open **Linked Products Modal**, add/edit/delete customer, **Export Customers CSV**.
- `/analytics` **Global Analytics:** `7d / 30d / 90d` toggle, daily area chart, donut channel split, 14-day side-by-side **QR vs NFC Bar Chart**, animated OS progress bars, device badges, top products table, CSV export.
- `/settings` **5-Tab Settings Hub:**
  1. *General & Theme:* Brand name, Product ID prefix, currency code/symbol, **Live 6-Color Accent Theme Picker** (`localStorage`).
  2. *QR Defaults:* Live preview editor for global default QR style, quick picker for all **12 built-in designs**, saved presets manager.
  3. *Pricing Rules:* Default selling & cost prices per product type with live Margin %.
  4. *Environment & API:* Masked/write-only env editor (`autoComplete="new-password"` prevents Chrome autofill). Saves directly to `.env.local` on **localhost**; shows clear read-only notice + **Copy `.env` Block** on **Vercel**. Includes **Live System Diagnostics (`Test Live`)** showing DB latency ms, bucket checks, RPC check, and table row counts.
  5. *Account & Backup:* **Change Admin Password**, **Sign Out All Devices**, **1-click Full JSON Workspace Backup**, and **Danger Zone: Clear Test Data & Database Reset** (3 safe scopes gated with `RESET` / `CLEAR` confirmation — `admin_users`, `workspace_settings`, and `qr_presets` are never wiped).
- **Global `Ctrl+K` / `⌘K` Command Palette:** Debounced live Supabase search across products & customers + instant route jumps, New Product, Bulk Batch, Dark/Light toggle.

---

## 5. Product Types (14) & Built-in QR Designs (12)

**14 Product Types** (`src/lib/constants.ts`, `src/types/database.ts`, `src/lib/validators.ts`, `supabase/migrations/0002_product_types.sql`):
`google_review` · `website` · `visiting_card` · `instagram` · `menu` · `whatsapp` · `payment` · `youtube` · `facebook` · `linkedin` · `maps` · `portfolio` · `wifi` · `custom` (with optional custom label input in Create Product modal)

**12 Built-in QR Designs** (`BUILT_IN_QR_DESIGNS` in `src/lib/constants.ts`):
`Classic Normal` (plain B&W) · `Obsidian Clean` · `Matte Graphite` · `Teal Luxe` · `Midnight Gold` · `Dark Acrylic` · `Google Review` · `Instagram Pop` · `WhatsApp Direct` · `Royal Sapphire` · `Cafe Espresso` · `Rose Gold`

---

## 6. Database Schema & Server Actions Reference

### Tables (`supabase/migrations/0001_initial_schema.sql`)
- `admin_users` · `workspace_settings` (singleton `id=1`) · `customers` · `batches` · `products` · `scan_events` · `url_change_logs` · `qr_presets` (3 default rows seeded) · `print_templates`
- **RLS:** Enabled on every table. Only authenticated users listed in `public.admin_users` (`public.is_admin()`) can access data.
- **RPCs:** `is_admin()`, `next_product_code()`, `generate_product_batch(...)`, `resolve_and_log_scan(...)` (`service_role` only), `get_analytics_series(p_days, p_product_id)`

### Server Actions (`src/lib/actions.ts`)
- **Products:** `createProductAction`, `updateProductDestinationAction`, `toggleProductStatusAction`, `updateProductDetailsAction`, `updateProductQrConfigAction`, `deleteProductsAction`, `bulkUpdateProductsAction`, `resetProductStatsAction`, `bulkResetProductStatsAction`
- **Batches:** `createBatchAction`, `updateBatchAction`, `deleteBatchAction`, `applyQrConfigToBatchAction`
- **Customers:** `upsertCustomerAction`, `deleteCustomerAction`
- **Presets & Print Templates:** `saveQrPresetAction`, `deleteQrPresetAction`, `savePrintTemplateAction`, `deletePrintTemplateAction`
- **Settings, Env, Diagnostics & Safety:** `updateWorkspaceSettingsAction`, `getEnvConfigStatusAction`, `updateLocalEnvConfigAction`, `runHealthDiagnosticsAction`, `exportWorkspaceBackupAction`, `clearWorkspaceDataAction`, `searchCommandPaletteAction`

---

## 7. File Tree Summary

```text
├── .env.example                          # Env var template (copy to .env.local)
├── PROJECT_BRIEF.md                      # Earlier project brief
├── FULL_HANDOFF_GUIDE.md                 # This complete latest handoff file
├── README.md
├── scripts/setup-supabase.mjs            # Ensures storage buckets & creates/promotes admin user
├── supabase/migrations/
│   ├── 0001_initial_schema.sql           # Initial full schema, RPCs, RLS, storage, presets
│   └── 0002_product_types.sql            # Expanded 14 product_type CHECK constraints
└── src/
    ├── proxy.ts                          # Next.js 16 auth middleware
    ├── types/database.ts
    ├── lib/ (actions.ts, constants.ts, qr-export.ts, redirect-handler.ts, user-agent.ts, utils.ts, validators.ts)
    ├── lib/supabase/ (admin.ts, auth.ts, client.ts, server.ts)
    ├── components/
    │   ├── app-shell.tsx, command-palette.tsx, theme-provider.tsx
    │   ├── ui/primitives.tsx
    │   ├── dashboard/ (overview-charts.tsx, overview-kpis.tsx)
    │   ├── products/ (products-client.tsx, create-product-modal.tsx, product-detail-client.tsx, qr-studio.tsx, nfc-programmer.tsx)
    │   ├── batches/batches-client.tsx
    │   ├── print-studio/print-studio-client.tsx
    │   ├── customers/customers-client.tsx
    │   ├── analytics/analytics-client.tsx
    │   └── settings/settings-client.tsx
    └── app/
        ├── globals.css, layout.tsx, login/page.tsx
        ├── q/[code]/route.ts, n/[code]/route.ts, s/[status]/page.tsx, api/health/route.ts
        └── (dashboard)/ (loading.tsx, page.tsx, products/, batches/, print-studio/, customers/, analytics/, settings/)
```

---

## 8. Setup on the New Machine (From Zip or GitHub)

```bash
# If extracting from zip: delete old node_modules & .next only if needed, then install cleanly
npm install

# Ensure .env.local exists with all 6 env vars:
#   NEXT_PUBLIC_APP_URL=http://localhost:3000
#   REDIRECT_BASE_URL=http://localhost:3000
#   NEXT_PUBLIC_SUPABASE_URL=https://caszyopkqhkflbpdpmva.supabase.co
#   NEXT_PUBLIC_SUPABASE_ANON_KEY=<from Supabase Dashboard>
#   SUPABASE_SERVICE_ROLE_KEY=<from Supabase Dashboard>
#   ANALYTICS_HASH_SALT=<random string>

npm run dev          # Local development (http://localhost:3000)
npm run typecheck    # Strict TypeScript check
npm run build        # Production build verification
```

> You do **not** need to re-run `0001_initial_schema.sql`, `0002_product_types.sql`, or `npm run setup:admin` unless creating a brand-new Supabase project.

---

## 9. Important Notes & Next Features Roadmap

### Switching to Your Custom Domain (Before Final Printing / NFC Locking)
1. Vercel → **Settings → Domains** → add a **short subdomain** (e.g., `https://tap.synchad.in` or `https://go.synchad.in` — keeps QR clean & NTAG213 byte count small).
2. Update `NEXT_PUBLIC_APP_URL` and `REDIRECT_BASE_URL` in **Vercel → Settings → Environment Variables** and **Redeploy** (required because `NEXT_PUBLIC_*` is inlined at build time).
3. Test 1–2 real NFC tags & QR prints before printing 40+ stands or permanently locking NFC tags.
4. **Rotate `SUPABASE_SERVICE_ROLE_KEY`** in Supabase Dashboard before final production launch (update Vercel env var + redeploy).

### Suggested Next Features to Build
- **DB-backed Editable Redirect Base URL** in Settings (switch custom domain directly from Vercel UI without redeploying)
- **Optional Static Direct QR Mode** (encodes Google/Instagram URL directly without redirect tracking when a client specifically wants Google's URL in the camera preview popup)
- **Customer Portal / Login** (let clients view their own scan analytics and update their own links)
- **PDF Invoice / Receipt Generator** per customer order
- **Bio / Multi-Link Mini Landing Page mode** (for digital visiting cards with multiple social buttons)
- **Dynamic Open Graph / WhatsApp Link Preview** & custom branding for `/s/paused` and `/s/unassigned` pages
- **WhatsApp Share Button** on Customer cards & Product Detail for quick delivery/payment reminders
