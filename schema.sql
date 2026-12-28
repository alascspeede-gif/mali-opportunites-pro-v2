-- Mali Opportunités Pro: initial Supabase schema
-- Run in Supabase SQL Editor. Review policies before production launch.

create extension if not exists pgcrypto;

create type public.app_role as enum ('member', 'admin');
create type public.opportunity_category as enum ('Emploi', 'Stage', 'Bourse', 'Formation', 'Concours');
create type public.subscription_plan as enum ('essentiel', 'premium');
create type public.subscription_status as enum ('pending', 'active', 'expired', 'cancelled');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  country_code text not null default 'ML',
  role public.app_role not null default 'member',
  created_at timestamptz not null default now()
);

create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  organization text not null,
  category public.opportunity_category not null,
  country_code text not null default 'ML',
  location text not null,
  description text not null,
  source_url text not null,
  deadline date,
  is_featured boolean not null default false,
  status text not null default 'draft' check (status in ('draft','published','expired','archived')),
  verified_at timestamptz,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, opportunity_id)
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan public.subscription_plan not null,
  amount_xof integer not null check (amount_xof > 0),
  status public.subscription_status not null default 'pending',
  provider text,
  provider_reference text unique,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.alert_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  categories public.opportunity_category[] not null default '{}',
  regions text[] not null default '{}',
  email_alerts boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  country_code text not null default 'ML',
  consent_at timestamptz not null default now(),
  unsubscribed_at timestamptz
);

create index opportunities_status_country_deadline_idx
  on public.opportunities(status, country_code, deadline);
create index subscriptions_user_status_idx
  on public.subscriptions(user_id, status);

-- Create a profile automatically for each new account.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    nullif(new.raw_user_meta_data->>'phone', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.favorites enable row level security;
alter table public.subscriptions enable row level security;
alter table public.alert_preferences enable row level security;
alter table public.newsletter_subscribers enable row level security;

-- Public can only see published opportunities.
create policy "published opportunities are readable"
on public.opportunities for select
using (status = 'published');

-- Members manage only their own records.
create policy "profile owner reads profile" on public.profiles
for select using (auth.uid() = id);
create policy "profile owner updates profile" on public.profiles
for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "members manage own favorites" on public.favorites
for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "members read own subscriptions" on public.subscriptions
for select using (auth.uid() = user_id);
create policy "members read own alert preferences" on public.alert_preferences
for select using (auth.uid() = user_id);
create policy "members manage own alert preferences" on public.alert_preferences
for insert with check (auth.uid() = user_id);
create policy "members update own alert preferences" on public.alert_preferences
for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Newsletter signup is intended to be mediated by a server endpoint with rate limiting.
-- Do not grant anonymous direct table access to newsletter_subscribers.

-- Admin operations should be implemented through trusted server-side routes
-- after checking profiles.role = 'admin'. Never trust a role supplied by the browser.


-- Admin access is checked against the trusted profile row, never browser input.
create or replace function public.is_current_user_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

drop policy if exists "admins read all opportunities" on public.opportunities;
create policy "admins read all opportunities"
on public.opportunities for select
using (public.is_current_user_admin());

drop policy if exists "admins create opportunities" on public.opportunities;
create policy "admins create opportunities"
on public.opportunities for insert
with check (public.is_current_user_admin());

drop policy if exists "admins update opportunities" on public.opportunities;
create policy "admins update opportunities"
on public.opportunities for update
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

drop policy if exists "admins delete opportunities" on public.opportunities;
create policy "admins delete opportunities"
on public.opportunities for delete
using (public.is_current_user_admin());

drop policy if exists "admins read profiles" on public.profiles;
create policy "admins read profiles"
on public.profiles for select
using (public.is_current_user_admin());

create index if not exists newsletter_subscribers_active_email_idx
on public.newsletter_subscribers(email)
where unsubscribed_at is null;


-- Prevent members from changing their own role to admin through the profile update policy.
revoke update on table public.profiles from authenticated;
grant update (full_name, phone, country_code) on table public.profiles to authenticated;

-- Required SQL privileges for public opportunity listings.
-- RLS still restricts rows to published opportunities only.
grant usage on schema public to anon, authenticated;
grant select on table public.opportunities to anon, authenticated;
