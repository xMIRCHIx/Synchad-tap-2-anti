-- Optional business website URL & short "about business" context for hyper-relevant unique AI reviews
-- Safe to run multiple times (idempotent)

alter table public.review_profiles
  add column if not exists website_url text,
  add column if not exists about_business text;
