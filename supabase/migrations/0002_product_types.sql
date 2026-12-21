-- Expand allowed product_type values on products & batches
-- Run once in Supabase SQL Editor to natively store Website, YouTube, Facebook, LinkedIn, Maps, Portfolio, WiFi & any future custom types.

alter table public.products drop constraint if exists products_product_type_check;
alter table public.products add constraint products_product_type_check check (
  product_type in (
    'google_review', 'website', 'visiting_card', 'instagram', 'menu',
    'whatsapp', 'payment', 'youtube', 'facebook', 'linkedin',
    'maps', 'portfolio', 'wifi', 'custom'
  )
);

alter table public.batches drop constraint if exists batches_product_type_check;
alter table public.batches add constraint batches_product_type_check check (
  product_type in (
    'google_review', 'website', 'visiting_card', 'instagram', 'menu',
    'whatsapp', 'payment', 'youtube', 'facebook', 'linkedin',
    'maps', 'portfolio', 'wifi', 'custom'
  )
);
