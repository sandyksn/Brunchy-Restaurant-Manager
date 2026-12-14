-- Secure server-backed staff username + PIN authentication.
alter table public.staff_profiles
  add column if not exists username text,
  add column if not exists app_role text;

update public.staff_profiles
set username = 'owner', app_role = 'owner'
where role = 'owner' and username is null;

alter table public.staff_profiles
  add constraint staff_profiles_username_format
  check (username is null or username ~ '^[a-z0-9][a-z0-9._-]{2,39}$');

alter table public.staff_profiles
  add constraint staff_profiles_app_role_check
  check (app_role is null or app_role in ('owner','manager','cashier','waiter','kitchen'));

create unique index if not exists staff_profiles_username_unique
  on public.staff_profiles (lower(username))
  where username is not null;
