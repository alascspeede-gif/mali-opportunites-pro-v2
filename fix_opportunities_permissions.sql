-- À exécuter une seule fois dans Supabase > SQL Editor.
-- Les visiteurs peuvent lire les annonces publiées ; RLS continue de filtrer les lignes.
grant usage on schema public to anon, authenticated;
grant select on table public.opportunities to anon, authenticated;
