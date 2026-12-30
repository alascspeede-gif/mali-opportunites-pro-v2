-- Fonction RPC subscribe_newsletter — version de référence à versionner.
--
-- CONTEXTE (audit du 31/12/2026) : la fonction subscribe_newsletter existe et
-- fonctionne dans la base Supabase de production, mais elle n'est définie dans
-- aucun fichier SQL de ce dépôt. Ce fichier comble cet écart de versionnage.
--
-- AVANT TOUTE APPLICATION : comparer cette version de référence avec la
-- version réellement installée en base (SQL Editor de Supabase) :
--   select prosrc from pg_proc where proname = 'subscribe_newsletter';
-- Puis, si nécessaire, ajuster ce fichier pour refléter exactement la version
-- en production avant de l'exécuter. Ne pas exécuter ce fichier à l'aveugle :
-- un "create or replace" écraserait la version en place.

create or replace function public.subscribe_newsletter(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Enregistre l'adresse avec horodatage du consentement ; réactive un
  -- éventuel désabonnement antérieur (unsubscribed_at remis à null).
  insert into public.newsletter_subscribers (email, country_code, consent_at)
  values (p_email, 'ML', now())
  on conflict (email)
  do update set consent_at = now(), unsubscribed_at = null;
end;
$$;

-- Note : cette fonction est security definer pour permettre l'insertion via
-- la clé anon depuis la route serveur /api/newsletter, SANS accorder d'accès
-- direct anonyme à la table newsletter_subscribers (aucune politique RLS
-- en lecture/écriture pour anon). La route serveur ajoute la validation de
-- format et la limitation de débit.
