# TapSync — NFC & Dynamic QR Management CRM

Production-ready admin SaaS for managing physical NFC tags, dynamic QR codes, bulk batches, customer CRM, analytics, and 300 DPI print-ready stand/card designs.

## 1. Run Database Schema (One-time)

1. Open your **Supabase Dashboard → SQL Editor → New Query**.
2. Copy the contents of [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql).
3. Click **Run**. This creates all tables, indexes, Row Level Security (RLS) policies, atomic RPC functions, storage buckets (`qr-logos`, `print-templates`), and default QR presets.

## 2. Create Your First Admin Account

Run the included setup script (reads credentials from `.env.local`):

```bash
npm run setup:admin
```

You will be prompted for your admin **Email**, **Password** (min 8 chars), and **Name**.

## 3. Start Local Dev Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and sign in with the admin credentials created above.

## 4. Dynamic Redirect Links

Zero URLs are hardcoded. All permanent links come from `.env.local`:

- `NEXT_PUBLIC_APP_URL=http://localhost:3000`
- `REDIRECT_BASE_URL=http://localhost:3000`

Each product gets two short permanent routes:
- QR code URL: `{BASE_URL}/q/{qr_short_code}`
- NFC tag URL: `{BASE_URL}/n/{nfc_short_code}`

Both respond with **HTTP 307 Temporary Redirect** and `Cache-Control: no-store` so updating destinations takes effect immediately on the next scan or tap.

## 5. Moving to Your Real Domain Later

Update `NEXT_PUBLIC_APP_URL` and `REDIRECT_BASE_URL` in your hosting environment variables to `https://yourdomain.com` before printing final production QR batches or permanently locking NFC tags.

> **Security:** Never commit `.env.local` to Git. `SUPABASE_SERVICE_ROLE_KEY` is strictly isolated to server-side modules via `server-only`. If your service key was shared previously, rotate it in **Supabase Dashboard → Project Settings → API** before going live.
