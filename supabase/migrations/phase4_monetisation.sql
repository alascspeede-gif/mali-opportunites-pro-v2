-- ═══════════════════════════════════════════════════════════════════
-- MIGRATION PHASE 4 — MONÉTISATION HYBRIDE
-- Publicités directes · Annonces sponsorisées · AdSense · Statistiques
-- + rappel idempotent des éléments de la phase 2 (jamais exécutés).
-- À coller dans Supabase > SQL Editor > Run. Réexécutable sans risque.
-- ═══════════════════════════════════════════════════════════════════

-- ── 1) Fonction de désabonnement newsletter (phase 2) ──
create or replace function public.unsubscribe_newsletter(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.newsletter_subscribers
     set unsubscribed_at = now()
   where lower(email) = lower(p_email)
     and unsubscribed_at is null;
end;
$$;

-- ── 2) Paramètres du site (AdSense, ads.txt, paiement manuel) ──
create table if not exists public.payment_settings (
  id int primary key default 1 check (id = 1),
  orange_money_number text,
  instructions text,
  updated_at timestamptz not null default now()
);

create table if not exists public.site_settings (
  key text primary key,
  value text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.site_settings (key, value) values
  ('adsense_client', ''),
  ('adsense_slot_top', ''),
  ('adsense_slot_mid', ''),
  ('ads_txt', '')
on conflict (key) do nothing;

insert into public.payment_settings (id, orange_money_number)
values (1, null)
on conflict (id) do nothing;

alter table public.payment_settings enable row level security;
alter table public.site_settings enable row level security;

drop policy if exists "payment settings are public" on public.payment_settings;
create policy "payment settings are public"
on public.payment_settings for select
using (true);

drop policy if exists "site settings are public" on public.site_settings;
create policy "site settings are public"
on public.site_settings for select
using (true);

drop policy if exists "admins manage payment settings" on public.payment_settings;
create policy "admins manage payment settings"
on public.payment_settings for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

drop policy if exists "admins manage site settings" on public.site_settings;
create policy "admins manage site settings"
on public.site_settings for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

grant select on table public.payment_settings to anon, authenticated;
grant select on table public.site_settings to anon, authenticated;
grant insert, update on table public.payment_settings to authenticated, service_role;
grant insert, update on table public.site_settings to authenticated, service_role;

-- ── 3) Campagnes publicitaires directes (entreprises, ONG, écoles) ──
create table if not exists public.ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  advertiser_name text not null,
  image_url text,
  link_url text not null,
  placement text not null default 'home_top'
    check (placement in ('home_top', 'home_mid', 'category', 'footer')),
  starts_at date not null default current_date,
  ends_at date not null,
  price_fcfa int check (price_fcfa is null or price_fcfa >= 0),
  impressions int not null default 0,
  clicks int not null default 0,
  status text not null default 'pending'
    check (status in ('pending', 'active', 'cancelled')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);

create index if not exists ad_campaigns_active_idx
  on public.ad_campaigns(placement, status, starts_at, ends_at);

-- ── 4) Sponsorisations d'annonces (mise en avant payante) ──
create table if not exists public.opportunity_promotions (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  starts_at date not null default current_date,
  ends_at date not null,
  price_fcfa int check (price_fcfa is null or price_fcfa >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'active', 'cancelled')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  check (ends_at >= starts_at)
);

create index if not exists opportunity_promotions_active_idx
  on public.opportunity_promotions(status, starts_at, ends_at);

-- ── 5) Compteur de pages vues (aucune donnée personnelle) ──
create table if not exists public.page_views (
  day date primary key default current_date,
  views int not null default 0
);

alter table public.ad_campaigns enable row level security;
alter table public.opportunity_promotions enable row level security;
alter table public.page_views enable row level security;

-- Publicité : seules les campagnes actives et non expirées sont visibles
-- du public ; l'expiration est AUTOMATIQUE par les dates ci-dessous.
drop policy if exists "active campaigns are public" on public.ad_campaigns;
create policy "active campaigns are public"
on public.ad_campaigns for select
using (
  status = 'active'
  and starts_at <= current_date
  and ends_at >= current_date
);

drop policy if exists "admins manage campaigns" on public.ad_campaigns;
create policy "admins manage campaigns"
on public.ad_campaigns for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

-- Sponsorisations : mêmes règles (actives et non expirées visibles du public)
drop policy if exists "active promotions are public" on public.opportunity_promotions;
create policy "active promotions are public"
on public.opportunity_promotions for select
using (
  status = 'active'
  and starts_at <= current_date
  and ends_at >= current_date
);

drop policy if exists "admins manage promotions" on public.opportunity_promotions;
create policy "admins manage promotions"
on public.opportunity_promotions for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

-- page_views : aucune politique publique — accès uniquement via les
-- fonctions track_page_view (écriture anonyme) et admin_stats (lecture admin).

grant select on table public.ad_campaigns to anon, authenticated;
grant select on table public.opportunity_promotions to anon, authenticated;
grant insert, update, delete on table public.ad_campaigns to authenticated, service_role;
grant insert, update, delete on table public.opportunity_promotions to authenticated, service_role;

-- La fonction d'aide utilisée par les politiques RLS doit être exécutable
-- par les rôles anon et authenticated, sinon toute lecture des tables
-- échoue avec « 42501 permission denied for function is_current_user_admin ».
grant execute on function public.is_current_user_admin() to anon, authenticated;

-- ── 6) Suivi publicitaire : impressions et clics ──
create or replace function public.track_ad_event(p_campaign_id uuid, p_type text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_type = 'impression' then
    update public.ad_campaigns
       set impressions = impressions + 1
     where id = p_campaign_id and status = 'active'
       and starts_at <= current_date and ends_at >= current_date;
  elsif p_type = 'click' then
    update public.ad_campaigns
       set clicks = clicks + 1
     where id = p_campaign_id and status = 'active'
       and starts_at <= current_date and ends_at >= current_date;
  end if;
end;
$$;

grant execute on function public.track_ad_event(uuid, text) to anon, authenticated;

-- ── 7) Compteur de visites (une ligne par jour, sans cookie ni profilage) ──
create or replace function public.track_page_view()
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.page_views (day, views) values (current_date, 1)
  on conflict (day) do update set views = public.page_views.views + 1;
$$;

grant execute on function public.track_page_view() to anon, authenticated;

-- ── 8) Abonnements : création par le membre (pending seulement, montant
--    calculé côté serveur) et gestion par les administrateurs (phase 2) ──
drop policy if exists "members create own pending subscriptions" on public.subscriptions;
create policy "members create own pending subscriptions"
on public.subscriptions for insert
with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "admins read subscriptions" on public.subscriptions;
create policy "admins read subscriptions"
on public.subscriptions for select
using (public.is_current_user_admin());

drop policy if exists "admins manage subscriptions" on public.subscriptions;
create policy "admins manage subscriptions"
on public.subscriptions for update
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

grant select, insert, update on table public.subscriptions to authenticated;
grant select, insert, update, delete on table public.subscriptions to service_role;

-- ── 9) Statistiques administrateur enrichies (revenus par source) ──
create or replace function public.admin_stats()
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  result json;
begin
  if not public.is_current_user_admin() then
    raise exception 'Accès administrateur requis';
  end if;

  select json_build_object(
    'opportunites_publiees',  (select count(*) from public.opportunities where status = 'published'),
    'opportunites_brouillons', (select count(*) from public.opportunities where status = 'draft'),
    'opportunites_archivees', (select count(*) from public.opportunities where status = 'archived'),
    'opportunites_expirees',  (select count(*) from public.opportunities where status = 'expired'),
    'profils',                (select count(*) from public.profiles),
    'newsletter_actifs',      (select count(*) from public.newsletter_subscribers where unsubscribed_at is null),
    'newsletter_total',       (select count(*) from public.newsletter_subscribers),
    'abonnements_actifs',     (select count(*) from public.subscriptions where status = 'active'),
    'abonnements_en_attente', (select count(*) from public.subscriptions where status = 'pending'),
    'campagnes_actives',      (select count(*) from public.ad_campaigns
                                where status = 'active'
                                  and starts_at <= current_date and ends_at >= current_date),
    'campagnes_en_attente',   (select count(*) from public.ad_campaigns where status = 'pending'),
    'sponsorisations_actives', (select count(*) from public.opportunity_promotions
                                 where status = 'active'
                                   and starts_at <= current_date and ends_at >= current_date),
    'revenus_abonnements_mois', (select coalesce(sum(amount_xof), 0) from public.subscriptions
                                  where status = 'active'
                                    and starts_at >= date_trunc('month', now())),
    'revenus_campagnes',     (select coalesce(sum(price_fcfa), 0) from public.ad_campaigns
                               where status = 'active'
                                 and starts_at <= current_date and ends_at >= current_date),
    'revenus_sponsorisations', (select coalesce(sum(price_fcfa), 0) from public.opportunity_promotions
                                 where status = 'active'
                                   and starts_at <= current_date and ends_at >= current_date),
    'pages_vues_jour',       (select views from public.page_views where day = current_date),
    'pages_vues_7j',         (select coalesce(sum(views), 0) from public.page_views
                               where day > current_date - 7),
    'pages_vues_total',      (select coalesce(sum(views), 0) from public.page_views)
  ) into result;

  return result;
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- Note : les revenus Google AdSense sont encaissés et consultés directement
-- dans le tableau de bord Google — ils ne transitent pas par la plateforme
-- et sont donc suivis manuellement (aucun double comptage des transactions).

-- ── 10) Automation : création de BROUILLONS par l'ingestion quotidienne ──
-- La fonction n'insère jamais une annonce publiée : les offres collectées
-- automatiquement arrivent en brouillon, l'administrateur valide en un clic.
create or replace function public.ingest_draft_opportunity(
  p_title text, p_organization text, p_category text, p_location text,
  p_description text, p_source_url text, p_deadline date
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  if p_title is null or length(p_title) < 4
     or p_source_url is null or length(p_source_url) < 8 then
    return null;
  end if;
  if p_category not in ('Emploi', 'Stage', 'Bourse', 'Formation', 'Concours') then
    return null;
  end if;

  -- Pas de doublon : une même source officielle = une seule annonce.
  select id into v_id from public.opportunities
   where source_url = p_source_url limit 1;
  if v_id is not null then return v_id; end if;

  insert into public.opportunities
    (title, organization, category, location, description, source_url,
     deadline, country_code, status, created_by)
  values
    (p_title, coalesce(nullif(p_organization, ''), '—'), p_category,
     coalesce(nullif(p_location, ''), 'Mali'), left(p_description, 4000),
     p_source_url, p_deadline, 'ML', 'draft', null)
  returning id into v_id;
  return v_id;
end;
$$;

grant execute on function public.ingest_draft_opportunity(text, text, text, text, text, text, date) to anon, authenticated;
