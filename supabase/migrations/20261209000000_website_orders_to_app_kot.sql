alter table public.orders drop constraint if exists orders_order_source_check;
alter table public.orders add constraint orders_order_source_check
  check (order_source in ('pos', 'qr_table', 'website'));

create index if not exists orders_website_created_idx
  on public.orders(order_source, created_at desc)
  where order_source = 'website';

create unique index if not exists orders_client_order_id_unique
  on public.orders(client_order_id)
  where client_order_id is not null;

insert into public.menu_items(name, category, price, is_available)
select v.name, v.category, v.price, true
from (values
  ('Starter Pizza', 'Pizza', 99::numeric),
  ('Fully Loaded Burger', 'Burgers', 40::numeric),
  ('Chilli Paneer', 'Starters', 100::numeric),
  ('Veg Manchurian Half', 'Manchurian', 60::numeric),
  ('Veg Manchurian Full', 'Manchurian', 120::numeric),
  ('Burger Date & Momo Combo', 'Combos', 189::numeric),
  ('Schezwan Noodles Half', 'Noodles', 80::numeric),
  ('Schezwan Noodles Full', 'Noodles', 160::numeric)
) as v(name, category, price)
where not exists (
  select 1 from public.menu_items m where lower(m.name) = lower(v.name)
);
