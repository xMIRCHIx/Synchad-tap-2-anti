-- Fix next_product_code() so codes past 9999 auto-expand to 5+ digits (no lpad truncation loop)
-- Add reset_product_code_seq() RPC so clearing products/business data restarts cleanly at TS-0001

create or replace function public.next_product_code()
returns text
language plpgsql
set search_path = public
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
    -- Expands naturally beyond 4 digits: 1 -> 0001, 1000 -> 1000, 10000 -> 10000
    candidate := prefix || '-' || lpad(seq_num::text, greatest(4, length(seq_num::text)), '0');
    exit when not exists (select 1 from public.products where product_code = candidate);
  end loop;

  return candidate;
end;
$$;

create or replace function public.reset_product_code_seq()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') <> 'service_role' and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'Forbidden';
  end if;

  -- Only restart at 1 when the products table is completely empty
  if not exists (select 1 from public.products) then
    perform setval('public.product_code_seq', 1, false);
  end if;
end;
$$;

revoke execute on function public.reset_product_code_seq() from public, anon, authenticated;
grant execute on function public.reset_product_code_seq() to service_role;

-- If no products exist right now, restart sequence at TS-0001 immediately
do $$
begin
  if not exists (select 1 from public.products) then
    perform setval('public.product_code_seq', 1, false);
  end if;
end $$;
