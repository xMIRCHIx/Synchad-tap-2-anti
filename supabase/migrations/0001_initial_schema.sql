-- TapSync NFC + Dynamic QR Management & Business CRM
-- Initial Database Schema (Run once in Supabase SQL Editor)

create extension if not exists pgcrypto;

-- ============================================================
-- 1. TABLES
-- ============================================================

create table if not exists public.admin_users (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Admin',
  role text not null default 'owner' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.workspace_settings (
  id integer primary key default 1 check (id = 1),
  brand_name text not null default 'TapSync',
  product_prefix text not null default 'TS',
  currency_code text not null default 'INR',
  currency_symbol text not null default '₹',
  default_qr_config jsonb not null default '{
    "dotsColor": "#0f172a",
    "dotsType": "rounded",
    "backgroundColor": "#ffffff",
    "cornersSquareColor": "#0f172a",
    "cornersSquareType": "extra-rounded",
    "cornersDotColor": "#0d9488",
    "cornersDotType": "dot",
    "margin": 12,
    "errorCorrectionLevel": "H",
    "logoSize": 0.28,
    "logoMargin": 6,
    "logoUrl": null,
    "useGradient": false,
    "gradientColor1": "#0f172a",
    "gradientColor2": "#0d9488",
    "gradientType": "linear",
    "gradientRotation": 45
  }'::jsonb,
  default_prices jsonb not null default '{
    "google_review": { "selling": 499, "cost": 120 },
    "visiting_card": { "selling": 399, "cost": 90 },
    "instagram": { "selling": 449, "cost": 110 },
    "menu": { "selling": 699, "cost": 160 },
    "whatsapp": { "selling": 449, "cost": 110 },
    "payment": { "selling": 499, "cost": 120 },
    "custom": { "selling": 499, "cost": 120 }
  }'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.workspace_settings (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  business_name text,
  phone text,
  email text,
  city text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  product_type text not null default 'google_review' check (
    product_type in ('google_review', 'visiting_card', 'instagram', 'menu', 'whatsapp', 'payment', 'custom')
  ),
  quantity integer not null check (quantity > 0 and quantity <= 500),
  unit_cost numeric(12, 2) not null default 0,
  default_selling_price numeric(12, 2) not null default 0,
  notes text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create sequence if not exists public.product_code_seq start 1;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  product_code text not null unique,
  qr_short_code text not null unique,
  nfc_short_code text not null unique,
  name text not null,
  product_type text not null default 'google_review' check (
    product_type in ('google_review', 'visiting_card', 'instagram', 'menu', 'whatsapp', 'payment', 'custom')
  ),
  status text not null default 'active' check (status in ('active', 'inactive')),
  use_separate_urls boolean not null default false,
  destination_url text,
  qr_url text,
  nfc_url text,
  customer_id uuid references public.customers (id) on delete set null,
  batch_id uuid references public.batches (id) on delete set null,
  selling_price numeric(12, 2) not null default 0 check (selling_price >= 0),
  cost_price numeric(12, 2) not null default 0 check (cost_price >= 0),
  amount_paid numeric(12, 2) not null default 0 check (amount_paid >= 0),
  payment_status text not null default 'unpaid' check (
    payment_status in ('unpaid', 'partial', 'paid', 'refunded')
  ),
  nfc_written boolean not null default false,
  qr_printed boolean not null default false,
  delivered boolean not null default false,
  qr_config jsonb,
  qr_scan_count bigint not null default 0,
  nfc_tap_count bigint not null default 0,
  last_scanned_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scan_events (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  channel text not null check (channel in ('qr', 'nfc')),
  scanned_at timestamptz not null default now(),
  device_type text not null default 'unknown',
  os text not null default 'unknown',
  browser text not null default 'unknown',
  referrer text,
  visitor_hash text,
  country text
);

create table if not exists public.url_change_logs (
  id bigint generated always as identity primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  field text not null check (
    field in ('destination_url', 'qr_url', 'nfc_url', 'use_separate_urls', 'status')
  ),
  old_value text,
  new_value text,
  changed_by uuid references auth.users (id) on delete set null,
  changed_at timestamptz not null default now()
);

create table if not exists public.qr_presets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  config jsonb not null,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.print_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_path text not null,
  width_value numeric(10, 3) not null default 5,
  height_value numeric(10, 3) not null default 5,
  unit text not null default 'in' check (unit in ('in', 'mm', 'cm')),
  dpi integer not null default 300 check (dpi >= 72 and dpi <= 600),
  qr_box jsonb not null default '{
    "x": 0.30,
    "y": 0.32,
    "size": 0.40,
    "padding": 0.03,
    "borderRadius": 0.04,
    "backgroundColor": "#ffffff",
    "showBackground": true
  }'::jsonb,
  label_config jsonb not null default '{
    "showProductCode": true,
    "showCustomerName": false,
    "y": 0.78,
    "fontSize": 28,
    "color": "#0f172a"
  }'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2. INDEXES
-- ============================================================

create index if not exists idx_products_qr_short_code on public.products (qr_short_code);
create index if not exists idx_products_nfc_short_code on public.products (nfc_short_code);
create index if not exists idx_products_customer_id on public.products (customer_id);
create index if not exists idx_products_batch_id on public.products (batch_id);
create index if not exists idx_products_status on public.products (status);
create index if not exists idx_products_payment_status on public.products (payment_status);
create index if not exists idx_products_created_at on public.products (created_at desc);

create index if not exists idx_scan_events_product_time on public.scan_events (product_id, scanned_at desc);
create index if not exists idx_scan_events_scanned_at on public.scan_events (scanned_at desc);
create index if not exists idx_scan_events_channel_time on public.scan_events (channel, scanned_at desc);
create index if not exists idx_url_change_logs_product_time on public.url_change_logs (product_id, changed_at desc);

-- ============================================================
-- 3. UPDATED_AT TRIGGERS
-- ============================================================

create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_customers_updated_at on public.customers;
create trigger trg_customers_updated_at
  before update on public.customers
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_print_templates_updated_at on public.print_templates;
create trigger trg_print_templates_updated_at
  before update on public.print_templates
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_workspace_settings_updated_at on public.workspace_settings;
create trigger trg_workspace_settings_updated_at
  before update on public.workspace_settings
  for each row execute function public.handle_updated_at();

-- ============================================================
-- 4. HELPERS & ATOMIC RPC FUNCTIONS
-- ============================================================

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users where id = auth.uid()
  );
$$;

create or replace function public.generate_short_code(p_length integer default 7)
returns text
language plpgsql
set search_path = public, extensions
as $$
declare
  chars text := 'abcdefghjkmnpqrstuvwxyz23456789';
  result text := '';
  bytes bytea;
  i integer;
begin
  bytes := gen_random_bytes(p_length);
  for i in 0..(p_length - 1) loop
    result := result || substr(chars, (get_byte(bytes, i) % length(chars)) + 1, 1);
  end loop;
  return result;
end;
$$;

create or replace function public.next_unique_short_code(p_length integer default 7)
returns text
language plpgsql
as $$
declare
  candidate text;
begin
  loop
    candidate := public.generate_short_code(p_length);
    exit when not exists (
      select 1 from public.products
      where qr_short_code = candidate or nfc_short_code = candidate
    );
  end loop;
  return candidate;
end;
$$;

create or replace function public.next_product_code()
returns text
language plpgsql
as $$
declare
  prefix text;
  seq_num bigint;
  candidate text;
begin
  select coalesce(nullif(trim(product_prefix), ''), 'TS')
    into prefix
  from public.workspace_settings
  where id = 1;

  if prefix is null then
    prefix := 'TS';
  end if;

  loop
    seq_num := nextval('public.product_code_seq');
    candidate := prefix || '-' || lpad(seq_num::text, greatest(4, length(seq_num::text)), '0');
    exit when not exists (select 1 from public.products where product_code = candidate);
  end loop;

  return candidate;
end;
$$;

-- Atomic bulk generation RPC (admin only)
create or replace function public.generate_product_batch(
  p_batch_name text,
  p_product_type text,
  p_quantity integer,
  p_name_prefix text default null,
  p_unit_cost numeric default 0,
  p_selling_price numeric default 0,
  p_notes text default null,
  p_destination_url text default null
)
returns table (batch_id uuid, created_count integer)
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_batch_id uuid;
  v_i integer;
  v_code text;
  v_qr text;
  v_nfc text;
  v_label text;
  v_default_qr jsonb;
begin
  if auth.role() <> 'service_role' and not public.is_admin() then
    raise exception 'Unauthorized';
  end if;

  if p_quantity < 1 or p_quantity > 500 then
    raise exception 'Quantity must be between 1 and 500';
  end if;

  select default_qr_config into v_default_qr
  from public.workspace_settings
  where id = 1;

  insert into public.batches (
    name, product_type, quantity, unit_cost, default_selling_price, notes, created_by
  )
  values (
    trim(p_batch_name),
    p_product_type,
    p_quantity,
    greatest(coalesce(p_unit_cost, 0), 0),
    greatest(coalesce(p_selling_price, 0), 0),
    nullif(trim(coalesce(p_notes, '')), ''),
    auth.uid()
  )
  returning id into v_batch_id;

  v_label := coalesce(
    nullif(trim(coalesce(p_name_prefix, '')), ''),
    initcap(replace(p_product_type, '_', ' '))
  );

  for v_i in 1..p_quantity loop
    v_code := public.next_product_code();
    v_qr := public.next_unique_short_code(7);
    v_nfc := public.next_unique_short_code(7);

    insert into public.products (
      product_code,
      qr_short_code,
      nfc_short_code,
      name,
      product_type,
      status,
      use_separate_urls,
      destination_url,
      batch_id,
      cost_price,
      selling_price,
      amount_paid,
      payment_status,
      qr_config
    )
    values (
      v_code,
      v_qr,
      v_nfc,
      v_label || ' #' || v_i,
      p_product_type,
      'active',
      false,
      nullif(trim(coalesce(p_destination_url, '')), ''),
      v_batch_id,
      greatest(coalesce(p_unit_cost, 0), 0),
      greatest(coalesce(p_selling_price, 0), 0),
      0,
      'unpaid',
      v_default_qr
    );
  end loop;

  return query select v_batch_id, p_quantity;
end;
$$;

-- Atomic redirect resolver & scan logger (called server-side by service_role only)
create or replace function public.resolve_and_log_scan(
  p_code text,
  p_channel text,
  p_device_type text default 'unknown',
  p_os text default 'unknown',
  p_browser text default 'unknown',
  p_referrer text default null,
  p_visitor_hash text default null,
  p_country text default null
)
returns table (
  outcome text,
  target_url text,
  product_id uuid,
  product_code text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prod public.products%rowtype;
  v_target text;
begin
  if auth.role() <> 'service_role' then
    raise exception 'Forbidden';
  end if;

  if p_channel = 'qr' then
    select * into v_prod from public.products where qr_short_code = p_code limit 1;
  elsif p_channel = 'nfc' then
    select * into v_prod from public.products where nfc_short_code = p_code limit 1;
  else
    return query select 'not_found'::text, null::text, null::uuid, null::text;
    return;
  end if;

  if not found then
    return query select 'not_found'::text, null::text, null::uuid, null::text;
    return;
  end if;

  if v_prod.status <> 'active' then
    return query select 'paused'::text, null::text, v_prod.id, v_prod.product_code;
    return;
  end if;

  if v_prod.use_separate_urls then
    if p_channel = 'qr' then
      v_target := nullif(trim(coalesce(v_prod.qr_url, '')), '');
    else
      v_target := nullif(trim(coalesce(v_prod.nfc_url, '')), '');
    end if;
    -- Graceful fallback to shared destination if separate URL is empty
    if v_target is null then
      v_target := nullif(trim(coalesce(v_prod.destination_url, '')), '');
    end if;
  else
    v_target := nullif(trim(coalesce(v_prod.destination_url, '')), '');
  end if;

  if v_target is null then
    return query select 'unassigned'::text, null::text, v_prod.id, v_prod.product_code;
    return;
  end if;

  if p_channel = 'qr' then
    update public.products
      set qr_scan_count = qr_scan_count + 1,
          last_scanned_at = now()
      where id = v_prod.id;
  else
    update public.products
      set nfc_tap_count = nfc_tap_count + 1,
          last_scanned_at = now()
      where id = v_prod.id;
  end if;

  insert into public.scan_events (
    product_id, channel, device_type, os, browser, referrer, visitor_hash, country
  )
  values (
    v_prod.id, p_channel, coalesce(p_device_type, 'unknown'),
    coalesce(p_os, 'unknown'), coalesce(p_browser, 'unknown'),
    nullif(left(coalesce(p_referrer, ''), 300), ''),
    p_visitor_hash,
    nullif(left(coalesce(p_country, ''), 64), '')
  );

  return query select 'redirect'::text, v_target, v_prod.id, v_prod.product_code;
end;
$$;

-- Dashboard & Product Analytics RPC
create or replace function public.get_analytics_series(
  p_days integer default 30,
  p_product_id uuid default null
)
returns table (
  day date,
  qr_scans bigint,
  nfc_taps bigint,
  unique_visitors bigint
)
language sql
stable
security definer
set search_path = public
as $$
  with days as (
    select generate_series(
      (current_date - greatest(p_days - 1, 0))::date,
      current_date,
      interval '1 day'
    )::date as d
  ),
  agg as (
    select
      (scanned_at at time zone 'UTC')::date as d,
      count(*) filter (where channel = 'qr') as qr_scans,
      count(*) filter (where channel = 'nfc') as nfc_taps,
      count(distinct visitor_hash) filter (where visitor_hash is not null) as unique_visitors
    from public.scan_events
    where scanned_at >= (current_date - greatest(p_days - 1, 0))::timestamptz
      and (p_product_id is null or product_id = p_product_id)
    group by 1
  )
  select
    days.d as day,
    coalesce(agg.qr_scans, 0) as qr_scans,
    coalesce(agg.nfc_taps, 0) as nfc_taps,
    coalesce(agg.unique_visitors, 0) as unique_visitors
  from days
  left join agg on agg.d = days.d
  order by days.d asc;
$$;

-- ============================================================
-- 5. ROW LEVEL SECURITY (RLS)
-- ============================================================

alter table public.admin_users enable row level security;
alter table public.workspace_settings enable row level security;
alter table public.customers enable row level security;
alter table public.batches enable row level security;
alter table public.products enable row level security;
alter table public.scan_events enable row level security;
alter table public.url_change_logs enable row level security;
alter table public.qr_presets enable row level security;
alter table public.print_templates enable row level security;

-- admin_users
drop policy if exists "admins_read_self" on public.admin_users;
create policy "admins_read_self" on public.admin_users
  for select using (id = auth.uid() or public.is_admin());

-- workspace_settings
drop policy if exists "admins_all_workspace_settings" on public.workspace_settings;
create policy "admins_all_workspace_settings" on public.workspace_settings
  for all using (public.is_admin()) with check (public.is_admin());

-- customers
drop policy if exists "admins_all_customers" on public.customers;
create policy "admins_all_customers" on public.customers
  for all using (public.is_admin()) with check (public.is_admin());

-- batches
drop policy if exists "admins_all_batches" on public.batches;
create policy "admins_all_batches" on public.batches
  for all using (public.is_admin()) with check (public.is_admin());

-- products
drop policy if exists "admins_all_products" on public.products;
create policy "admins_all_products" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- scan_events
drop policy if exists "admins_read_scan_events" on public.scan_events;
create policy "admins_read_scan_events" on public.scan_events
  for select using (public.is_admin());

drop policy if exists "admins_delete_scan_events" on public.scan_events;
create policy "admins_delete_scan_events" on public.scan_events
  for delete using (public.is_admin());

-- url_change_logs
drop policy if exists "admins_all_url_change_logs" on public.url_change_logs;
create policy "admins_all_url_change_logs" on public.url_change_logs
  for all using (public.is_admin()) with check (public.is_admin());

-- qr_presets
drop policy if exists "admins_all_qr_presets" on public.qr_presets;
create policy "admins_all_qr_presets" on public.qr_presets
  for all using (public.is_admin()) with check (public.is_admin());

-- print_templates
drop policy if exists "admins_all_print_templates" on public.print_templates;
create policy "admins_all_print_templates" on public.print_templates
  for all using (public.is_admin()) with check (public.is_admin());

-- Restrict RPC execution privileges
revoke execute on function public.resolve_and_log_scan(text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.resolve_and_log_scan(text, text, text, text, text, text, text, text) to service_role;

revoke execute on function public.generate_product_batch(text, text, integer, text, numeric, numeric, text, text) from public, anon;
grant execute on function public.generate_product_batch(text, text, integer, text, numeric, numeric, text, text) to authenticated, service_role;

revoke execute on function public.get_analytics_series(integer, uuid) from public, anon;
grant execute on function public.get_analytics_series(integer, uuid) to authenticated, service_role;

-- ============================================================
-- 6. STORAGE BUCKETS
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('qr-logos', 'qr-logos', true, 5242880, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']),
  ('print-templates', 'print-templates', true, 20971520, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

-- Storage policies (admins can upload/update/delete; public read for rendered assets)
drop policy if exists "public_read_qr_logos" on storage.objects;
create policy "public_read_qr_logos" on storage.objects
  for select using (bucket_id = 'qr-logos');

drop policy if exists "admin_write_qr_logos" on storage.objects;
create policy "admin_write_qr_logos" on storage.objects
  for insert with check (bucket_id = 'qr-logos' and public.is_admin());

drop policy if exists "admin_update_qr_logos" on storage.objects;
create policy "admin_update_qr_logos" on storage.objects
  for update using (bucket_id = 'qr-logos' and public.is_admin());

drop policy if exists "admin_delete_qr_logos" on storage.objects;
create policy "admin_delete_qr_logos" on storage.objects
  for delete using (bucket_id = 'qr-logos' and public.is_admin());

drop policy if exists "public_read_print_templates" on storage.objects;
create policy "public_read_print_templates" on storage.objects
  for select using (bucket_id = 'print-templates');

drop policy if exists "admin_write_print_templates" on storage.objects;
create policy "admin_write_print_templates" on storage.objects
  for insert with check (bucket_id = 'print-templates' and public.is_admin());

drop policy if exists "admin_update_print_templates" on storage.objects;
create policy "admin_update_print_templates" on storage.objects
  for update using (bucket_id = 'print-templates' and public.is_admin());

drop policy if exists "admin_delete_print_templates" on storage.objects;
create policy "admin_delete_print_templates" on storage.objects
  for delete using (bucket_id = 'print-templates' and public.is_admin());

-- ============================================================
-- 7. DEFAULT QR PRESETS
-- ============================================================

insert into public.qr_presets (name, is_default, config)
select * from (
  values
    (
      'Obsidian Clean',
      true,
      '{
        "dotsColor": "#0f172a",
        "dotsType": "rounded",
        "backgroundColor": "#ffffff",
        "cornersSquareColor": "#0f172a",
        "cornersSquareType": "extra-rounded",
        "cornersDotColor": "#0d9488",
        "cornersDotType": "dot",
        "margin": 12,
        "errorCorrectionLevel": "H",
        "logoSize": 0.28,
        "logoMargin": 6,
        "logoUrl": null,
        "useGradient": false,
        "gradientColor1": "#0f172a",
        "gradientColor2": "#0d9488",
        "gradientType": "linear",
        "gradientRotation": 45
      }'::jsonb
    ),
    (
      'Teal Luxe',
      false,
      '{
        "dotsColor": "#0d9488",
        "dotsType": "classy-rounded",
        "backgroundColor": "#ffffff",
        "cornersSquareColor": "#0f766e",
        "cornersSquareType": "extra-rounded",
        "cornersDotColor": "#0f172a",
        "cornersDotType": "dot",
        "margin": 14,
        "errorCorrectionLevel": "H",
        "logoSize": 0.28,
        "logoMargin": 6,
        "logoUrl": null,
        "useGradient": true,
        "gradientColor1": "#0f766e",
        "gradientColor2": "#14b8a6",
        "gradientType": "linear",
        "gradientRotation": 135
      }'::jsonb
    ),
    (
      'Midnight Gold',
      false,
      '{
        "dotsColor": "#f8fafc",
        "dotsType": "dots",
        "backgroundColor": "#0b0d10",
        "cornersSquareColor": "#f59e0b",
        "cornersSquareType": "extra-rounded",
        "cornersDotColor": "#f8fafc",
        "cornersDotType": "dot",
        "margin": 14,
        "errorCorrectionLevel": "H",
        "logoSize": 0.26,
        "logoMargin": 6,
        "logoUrl": null,
        "useGradient": false,
        "gradientColor1": "#f59e0b",
        "gradientColor2": "#fbbf24",
        "gradientType": "linear",
        "gradientRotation": 45
      }'::jsonb
    )
) as seed(name, is_default, config)
where not exists (select 1 from public.qr_presets);
