alter table public.menu_items add column if not exists is_combo boolean not null default false;
update public.menu_items set is_combo=true where lower(coalesce(category,'')) in ('combo','combos') or lower(coalesce(name,'')) like '% combo%';
alter table public.campaign_subscriptions
 add column if not exists customer_user_id uuid references auth.users(id) on delete set null,
 add column if not exists customer_dob date,
 add column if not exists phone_verified_at timestamptz,
 add column if not exists terms_version text,
 add column if not exists terms_accepted_at timestamptz,
 add column if not exists marketing_consent boolean not null default false,
 add column if not exists marketing_consent_at timestamptz;
create index if not exists campaign_subscriptions_phone_idx on public.campaign_subscriptions(customer_phone);
create index if not exists campaign_subscriptions_user_idx on public.campaign_subscriptions(customer_user_id);
create table if not exists public.customer_profiles (
 user_id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null check(length(trim(full_name)) between 2 and 120),
 phone text not null unique check(phone ~ '^[0-9]{10}$'),
 date_of_birth date, marketing_consent boolean not null default false,
 marketing_consent_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.customer_profiles enable row level security;
create table if not exists public.membership_benefit_cycles (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.campaign_subscriptions(id),
 cycle_number integer not null check(cycle_number>=0),
 starts_at timestamptz not null, ends_at timestamptz not null,
 cap_paise bigint not null check(cap_paise>=0), used_paise bigint not null default 0 check(used_paise>=0),
 created_at timestamptz not null default now(), unique(subscription_id,cycle_number),
 check(ends_at>starts_at), check(used_paise<=cap_paise)
);
alter table public.membership_benefit_cycles enable row level security;
create table if not exists public.membership_discount_redemptions (
 id uuid primary key default gen_random_uuid(),
 subscription_id uuid not null references public.campaign_subscriptions(id),
 cycle_id uuid not null references public.membership_benefit_cycles(id),
 order_id uuid not null unique references public.orders(id), request_id uuid not null unique,
 customer_phone text not null, eligible_subtotal_paise bigint not null check(eligible_subtotal_paise>=0),
 discount_paise bigint not null check(discount_paise>0),
 discount_percent numeric(5,2) not null check(discount_percent>0 and discount_percent<=100),
 actor_user_id uuid references auth.users(id), created_at timestamptz not null default now(),
 reversal_of uuid references public.membership_discount_redemptions(id),
 status text not null default 'successful' check(status in ('successful','reversed'))
);
alter table public.membership_discount_redemptions enable row level security;
create index if not exists membership_discount_redemptions_subscription_idx on public.membership_discount_redemptions(subscription_id,created_at desc);
