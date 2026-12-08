create table if not exists public.qr_table_tokens (
  id uuid primary key default gen_random_uuid(),
  table_number text not null unique check (length(trim(table_number)) between 1 and 20),
  token_hash text not null unique,
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.qr_table_tokens enable row level security;
revoke all on public.qr_table_tokens from anon, authenticated;
grant all on public.qr_table_tokens to service_role;

alter table public.orders
  add column if not exists order_source text not null default 'pos';
alter table public.orders
  drop constraint if exists orders_order_source_check;
alter table public.orders
  add constraint orders_order_source_check
  check (order_source in ('pos','qr_table'));
create unique index if not exists orders_client_order_id_unique
  on public.orders(client_order_id)
  where client_order_id is not null;
create index if not exists orders_qr_table_created_idx
  on public.orders(order_source, table_number, created_at desc);
