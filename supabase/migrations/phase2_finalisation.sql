-- Migration de finalisation (phase 2) — Mali Opportunités Pro
-- À exécuter une seule fois dans Supabase > SQL Editor, après application du patch.
-- Idempotente : peut être réexécutée sans risque (create or replace / drop policy if exists).

-- 1) Désabonnement newsletter (appelé par la route serveur /api/newsletter/unsubscribe
--    via la clé anon ; security definer pour écrire sans exposer la table).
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

-- 2) Statistiques de l'espace administrateur : comptes calculés en base,
--    accès réservé aux administrateurs (vérification du rôle dans la fonction).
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
    'abonnements_en_attente', (select count(*) from public.subscriptions where status = 'pending')
  ) into result;

  return result;
end;
$$;

revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- 3) Rappel des préférences d'alertes : ré-affirmation idempotente des politiques
--    utilisées par la page /profil (lecture, insertion et mise à jour par le propriétaire).
drop policy if exists "members read own alert preferences" on public.alert_preferences;
create policy "members read own alert preferences"
on public.alert_preferences for select
using (auth.uid() = user_id);

drop policy if exists "members insert own alert preferences" on public.alert_preferences;
create policy "members insert own alert preferences"
on public.alert_preferences for insert
with check (auth.uid() = user_id);

drop policy if exists "members update own alert preferences" on public.alert_preferences;
create policy "members update own alert preferences"
on public.alert_preferences for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

-- Note : le désabonnement par simple saisie d'e-mail est volontairement simple pour
-- le lancement. Dès l'activation du service e-mail (SMTP Resend), passer à des liens
-- de désabonnement à usage unique inclus dans chaque envoi (token par abonné).
