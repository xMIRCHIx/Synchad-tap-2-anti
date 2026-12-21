-- Fix: Supabase installs pgcrypto in the `extensions` schema, not `public`.
-- Without `extensions` in search_path, `generate_product_batch()` fails with:
--   "function gen_random_bytes(integer) does not exist"

create extension if not exists pgcrypto with schema extensions;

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

alter function public.generate_product_batch(
  text, text, integer, text, numeric, numeric, text, text
) set search_path = public, extensions;
