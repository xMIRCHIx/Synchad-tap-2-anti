-- TapSync Customer Portal, Review Helper Profiles & Feedback Inbox
-- Run once in Supabase SQL Editor

-- 1. Separate Customer / Card Portal Accounts (never touches admin_users)
create table if not exists public.portal_accounts (
  id uuid primary key default gen_random_uuid(),
  login_id text not null unique,
  password_hash text not null,
  account_type text not null check (account_type in ('card', 'customer')),
  product_id uuid references public.products (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete cascade,
  display_name text,
  is_active boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint portal_account_target_check check (
    (account_type = 'card' and product_id is not null) or
    (account_type = 'customer' and customer_id is not null)
  )
);

create index if not exists idx_portal_accounts_login_id on public.portal_accounts (login_id);
create index if not exists idx_portal_accounts_product_id on public.portal_accounts (product_id);
create index if not exists idx_portal_accounts_customer_id on public.portal_accounts (customer_id);

drop trigger if exists trg_portal_accounts_updated_at on public.portal_accounts;
create trigger trg_portal_accounts_updated_at
  before update on public.portal_accounts
  for each row execute function public.handle_updated_at();

-- 2. Business-Specific AI Review Helper Profile (1 per product)
create table if not exists public.review_profiles (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null unique references public.products (id) on delete cascade,
  enabled boolean not null default true,
  business_name text not null,
  category text not null default 'general',
  highlights text[] not null default array['great service', 'friendly staff', 'clean place', 'value for money'],
  language text not null default 'english' check (language in ('english', 'hinglish', 'hindi')),
  google_review_url text,
  gemini_api_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_review_profiles_product_id on public.review_profiles (product_id);

drop trigger if exists trg_review_profiles_updated_at on public.review_profiles;
create trigger trg_review_profiles_updated_at
  before update on public.review_profiles
  for each row execute function public.handle_updated_at();

-- 3. Captured Ratings & Feedback (1-3 stars internal inbox, 4-5 stars dashboard + Google)
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  customer_id uuid references public.customers (id) on delete set null,
  rating integer not null check (rating >= 1 and rating <= 5),
  tags text[] not null default '{}',
  review_text text,
  reviewer_name text,
  reviewer_phone text,
  routed_to text not null default 'internal' check (routed_to in ('internal', 'google')),
  status text not null default 'new' check (status in ('new', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_customer_reviews_product_time on public.customer_reviews (product_id, created_at desc);
create index if not exists idx_customer_reviews_customer_time on public.customer_reviews (customer_id, created_at desc);
create index if not exists idx_customer_reviews_rating on public.customer_reviews (rating);

-- 4. Strict RLS (admin manages all; portal/public go through scoped server actions)
alter table public.portal_accounts enable row level security;
alter table public.review_profiles enable row level security;
alter table public.customer_reviews enable row level security;

drop policy if exists "admins_all_portal_accounts" on public.portal_accounts;
create policy "admins_all_portal_accounts" on public.portal_accounts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_all_review_profiles" on public.review_profiles;
create policy "admins_all_review_profiles" on public.review_profiles
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "admins_all_customer_reviews" on public.customer_reviews;
create policy "admins_all_customer_reviews" on public.customer_reviews
  for all using (public.is_admin()) with check (public.is_admin());
