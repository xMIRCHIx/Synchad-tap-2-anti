-- TapSync Smart Link Hubs (Multi-link landing pages for NFC & QR)
-- Run once in Supabase SQL Editor

create table if not exists public.smart_hubs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  subtitle text,
  badge_text text,
  logo_url text,
  theme text not null default 'ivory' check (
    theme in ('midnight', 'ivory', 'emerald', 'royal', 'sunset', 'rose')
  ),
  layout_style text not null default 'list' check (
    layout_style in ('list', 'bento')
  ),
  links jsonb not null default '[]'::jsonb,
  footer_text text default 'Powered by TapSync',
  is_active boolean not null default true,
  view_count bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_smart_hubs_slug on public.smart_hubs (slug);
create index if not exists idx_smart_hubs_created_at on public.smart_hubs (created_at desc);

drop trigger if exists trg_smart_hubs_updated_at on public.smart_hubs;
create trigger trg_smart_hubs_updated_at
  before update on public.smart_hubs
  for each row execute function public.handle_updated_at();

alter table public.smart_hubs enable row level security;

drop policy if exists "admins_all_smart_hubs" on public.smart_hubs;
create policy "admins_all_smart_hubs" on public.smart_hubs
  for all using (public.is_admin()) with check (public.is_admin());

-- Non-blocking view counter RPC (called server-side via service_role only)
create or replace function public.increment_smart_hub_view(p_slug text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Forbidden';
  end if;

  update public.smart_hubs
    set view_count = view_count + 1
    where slug = lower(trim(p_slug));
end;
$$;

revoke execute on function public.increment_smart_hub_view(text) from public, anon, authenticated;
grant execute on function public.increment_smart_hub_view(text) to service_role;
