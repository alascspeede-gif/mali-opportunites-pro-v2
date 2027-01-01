-- ═══════════════════════════════════════════════════════════════════
-- PACK CONCOURS — préparation payante aux concours (1 000 FCFA)
-- Tables + RLS + fonction d'accès + pack de démarrage (26 questions)
-- À coller dans Supabase > SQL Editor > Run. Réexécutable sans risque.
-- ═══════════════════════════════════════════════════════════════════

-- ── 1) Les packs de préparation ──
create table if not exists public.concours_packs (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  title text not null,
  concours_name text not null,
  description text not null default '',
  price_fcfa int not null default 1000 check (price_fcfa >= 0),
  question_count int not null default 0,
  duration_minutes int not null default 25,
  status text not null default 'active' check (status in ('active', 'draft')),
  created_at timestamptz not null default now()
);
alter table public.concours_packs enable row level security;

drop policy if exists "active packs are public" on public.concours_packs;
create policy "active packs are public"
on public.concours_packs for select
using (status = 'active');

drop policy if exists "admins manage packs" on public.concours_packs;
create policy "admins manage packs"
on public.concours_packs for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

grant select on table public.concours_packs to anon, authenticated;
grant insert, update, delete on table public.concours_packs to authenticated, service_role;

-- ── 2) Les questions (accessibles uniquement via la fonction d'accès) ──
create table if not exists public.quiz_questions (
  id uuid primary key default gen_random_uuid(),
  pack_id uuid not null references public.concours_packs(id) on delete cascade,
  subject text not null default 'Culture générale',
  question text not null,
  choices jsonb not null,
  correct_index int not null check (correct_index >= 0 and correct_index <= 3),
  explanation text not null default '',
  position int not null default 0
);
create index if not exists quiz_questions_pack_idx on public.quiz_questions(pack_id, position);
alter table public.quiz_questions enable row level security;
-- Aucune politique publique : lecture uniquement via get_quiz_questions().
drop policy if exists "admins manage questions" on public.quiz_questions;
create policy "admins manage questions"
on public.quiz_questions for all
using (public.is_current_user_admin())
with check (public.is_current_user_admin());
grant select, insert, update, delete on table public.quiz_questions to authenticated, service_role;

-- ── 3) Achats (paiement Orange Money validé par l'administrateur) ──
create table if not exists public.pack_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack_id uuid not null references public.concours_packs(id) on delete cascade,
  transaction_ref text not null,
  status text not null default 'pending' check (status in ('pending', 'active', 'rejected')),
  created_at timestamptz not null default now(),
  validated_at timestamptz
);
create index if not exists pack_purchases_user_idx on public.pack_purchases(user_id, status);
alter table public.pack_purchases enable row level security;

drop policy if exists "members create own pending purchases" on public.pack_purchases;
create policy "members create own pending purchases"
on public.pack_purchases for insert
with check (auth.uid() = user_id and status = 'pending'
            and length(transaction_ref) >= 4);

drop policy if exists "members read own purchases" on public.pack_purchases;
create policy "members read own purchases"
on public.pack_purchases for select
using (auth.uid() = user_id or public.is_current_user_admin());

drop policy if exists "admins manage purchases" on public.pack_purchases;
create policy "admins manage purchases"
on public.pack_purchases for update
using (public.is_current_user_admin())
with check (public.is_current_user_admin());

grant select, insert on table public.pack_purchases to authenticated;
grant select, insert, update, delete on table public.pack_purchases to service_role;

-- ── 4) Résultats d'entraînement ──
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  pack_id uuid not null references public.concours_packs(id) on delete cascade,
  score int not null check (score >= 0),
  total int not null check (total > 0),
  duration_seconds int not null check (duration_seconds > 0),
  created_at timestamptz not null default now()
);
create index if not exists quiz_attempts_user_idx on public.quiz_attempts(user_id, created_at desc);
alter table public.quiz_attempts enable row level security;

drop policy if exists "members insert own attempts" on public.quiz_attempts;
create policy "members insert own attempts"
on public.quiz_attempts for insert
with check (auth.uid() = user_id);

drop policy if exists "members read own attempts" on public.quiz_attempts;
create policy "members read own attempts"
on public.quiz_attempts for select
using (auth.uid() = user_id or public.is_current_user_admin());

grant select, insert on table public.quiz_attempts to authenticated;
grant select, insert, update, delete on table public.quiz_attempts to service_role;

-- ── 5) Accès aux questions : 3 gratuites en aperçu, tout si acheté ──
create or replace function public.get_quiz_questions(p_slug text)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  v_pack public.concours_packs%rowtype;
  v_purchased boolean := false;
  v_questions json;
begin
  select * into v_pack from public.concours_packs
   where slug = p_slug and status = 'active';
  if not found then return null; end if;

  if auth.uid() is not null then
    select exists(
      select 1 from public.pack_purchases
       where user_id = auth.uid() and pack_id = v_pack.id and status = 'active'
    ) into v_purchased;
  end if;

  if v_purchased then
    select coalesce(json_agg(row_to_json(q)), '[]'::json) into v_questions
    from (
      select id, subject, question, choices, correct_index, explanation
        from public.quiz_questions where pack_id = v_pack.id
       order by position
    ) q;
  else
    select coalesce(json_agg(row_to_json(q)), '[]'::json) into v_questions
    from (
      select id, subject, question, choices, correct_index, explanation
        from public.quiz_questions where pack_id = v_pack.id
       order by position limit 3
    ) q;
  end if;

  return json_build_object(
    'pack', json_build_object(
      'id', v_pack.id, 'slug', v_pack.slug, 'title', v_pack.title, 'concours_name', v_pack.concours_name,
      'description', v_pack.description, 'price_fcfa', v_pack.price_fcfa,
      'question_count', v_pack.question_count, 'duration_minutes', v_pack.duration_minutes),
    'purchased', v_purchased, 'questions', v_questions
  );
end;
$$;
grant execute on function public.get_quiz_questions(text) to anon, authenticated;

-- ── 6) Pack de démarrage : Culture générale du Mali (26 questions) ──
insert into public.concours_packs
  (slug, title, concours_name, description, price_fcfa, question_count, duration_minutes)
values
  ('culture-generale-mali',
   'Culture générale du Mali — Entraînement complet',
   'Concours de la fonction publique',
   '26 questions d''entraînement chronométrées conformes aux thèmes classiques des concours : histoire du Mali, géographie, institutions, économie, culture, français et logique. Chaque réponse est expliquée pour apprendre en s''entraînant.',
   1000, 26, 25)
on conflict (slug) do nothing;

-- ── 6bis) Les 26 questions ──
insert into public.quiz_questions (pack_id, subject, question, choices, correct_index, explanation, position)
select p.id, v.subject, v.question, v.choices::jsonb, v.correct_index, v.explanation, v.position
from public.concours_packs p,
(values
  ('Histoire du Mali', 'En quelle année le Mali a-t-il accédé à l''indépendance ?', '["1958","1960","1962","1964"]', 1, 'Le Mali a proclamé son indépendance le 22 septembre 1960, après l''éclatement de la Fédération du Mali avec le Sénégal.', 1),
  ('Histoire du Mali', 'Qui a été le premier président du Mali indépendant ?', '["Moussa Traoré","Modibo Keïta","Amadou Toumani Touré","Alpha Oumar Konaré"]', 1, 'Modibo Keïta a dirigé le pays de 1960 à 1968, date du coup d''État de Moussa Traoré.', 2),
  ('Histoire du Mali', 'Qui est le fondateur de l''empire du Mali ?', '["Kankan Moussa","Soundiata Keïta","Sonni Ali Ber","Askia Mohammed"]', 1, 'Soundiata Keïta a fondé l''empire du Mali vers 1235 après sa victoire de Kirina contre le roi Soumaoro Kanté.', 3),
  ('Histoire du Mali', 'Quel empereur du Mali est célèbre pour son pèlerinage à La Mecque en 1324 ?', '["Soundiata Keïta","Kankan Moussa","Mansa Soulé","Aboubakar II"]', 1, 'Kankan Moussa (Mansa Moussa) a effectué un pèlerinage resté célèbre pour sa richesse, qui a fait connaître l''empire dans tout le monde musulman.', 4),
  ('Histoire du Mali', 'La Fédération du Mali (1959-1960) regroupait le Soudan français et quel autre territoire ?', '["La Haute-Volta","Le Sénégal","La Guinée","Le Niger"]', 1, 'La Fédération du Mali unissait le Soudan français (futur Mali) et le Sénégal ; elle a éclaté en août 1960.', 5),
  ('Histoire du Mali', 'Qui a renversé le président Modibo Keïta en 1968 ?', '["Amadou Toumani Touré","Moussa Traoré","Yoro Diakitê","Ibrahim Boubacar Keïta"]', 1, 'Le lieutenant Moussa Traoré a pris le pouvoir par un coup d''État le 19 novembre 1968.', 6),
  ('Géographie', 'Quel fleuve traverse Bamako avant de rejoindre Tombouctou ?', '["Le fleuve Sénégal","Le Niger","La Volta","Le Konkouré"]', 1, 'Le fleuve Niger prend sa source en Guinée, traverse Bamako, Mopti et Tombouctou, avant de rejoindre le Nigeria.', 7),
  ('Géographie', 'Combien de pays ont une frontière commune avec le Mali ?', '["5","6","7","8"]', 2, 'Le Mali est limitrophe de sept pays : l''Algérie, le Niger, le Burkina Faso, la Côte d''Ivoire, la Guinée, le Sénégal et la Mauritanie.', 8),
  ('Géographie', 'Quel est le point le plus élevé du Mali ?', '["Le mont Hombori","La falaise de Bandiagara","Le massif de l''Adrar","Le mont Manding"]', 0, 'Le Hombori Tondo, dans la région de Mopti, culmine à environ 1 155 mètres : c''est le point culminant du Mali.', 9),
  ('Géographie', 'Quelle ville malienne est surnommée « la ville aux 333 saints » ?', '["Gao","Djenné","Tombouctou","Ségou"]', 2, 'Tombouctou, carrefour historique du commerce et du savoir, est surnommée la ville des 333 saints.', 10),
  ('Géographie', 'Où le fleuve Sénégal prend-il sa source ?', '["Dans le Fouta-Djalon","Dans l''Atlas","Dans le massif de l''Air","Au mont Cameroun"]', 0, 'Le fleuve Sénégal naît dans le massif du Fouta-Djalon, en Guinée, puis sert de frontière entre le Mali, la Mauritanie et le Sénégal.', 11),
  ('Institutions', 'Quelle est la langue officielle du Mali ?', '["Le bambara","Le français","Le peul","Le songhaï"]', 1, 'Le français est la langue officielle du Mali ; le bambara est la langue nationale la plus parlée.', 12),
  ('Institutions', 'Quelle est la durée du mandat des députés à l''Assemblée nationale du Mali ?', '["4 ans","5 ans","6 ans","7 ans"]', 1, 'Les députés de l''Assemblée nationale sont élus pour un mandat de cinq ans.', 13),
  ('Institutions', 'Quelle est la fête nationale du Mali ?', '["Le 1er janvier","Le 22 mars","Le 22 septembre","Le 25 mai"]', 2, 'La fête nationale commémore la proclamation de l''indépendance, le 22 septembre 1960.', 14),
  ('Institutions', 'Quelle est la monnaie officielle du Mali ?', '["Le franc guinéen","Le naira","Le franc CFA","Le dirham"]', 2, 'Le Mali utilise le franc CFA (XOF), émis par la BCEAO, commune à huit pays de l''UEMOA.', 15),
  ('Institutions', 'Quelle institution émet le franc CFA utilisé au Mali ?', '["La BEAC","La BCEAO","La Banque mondiale","Le FMI"]', 1, 'La BCEAO (Banque centrale des États de l''Afrique de l''Ouest), dont le siège est à Dakar, émet le franc CFA de l''UEMOA.', 16),
  ('Institutions', 'Quel est le nom de l''aéroport international de Bamako ?', '["Aéroport Mopti","Aéroport international Modibo-Keïta","Aéroport Sélingué","Aéroport Gao"]', 1, 'L''aéroport international Modibo-Keïta de Bamako porte le nom du premier président du Mali.', 17),
  ('Culture', 'Qui a écrit les paroles de l''hymne national du Mali « Pour l''Afrique et pour toi, Mali » ?', '["Banzumana Sissoko","Seydou Badian Kouyaté","Massa Makan Diabaté","Amadou Hampâté Bâ"]', 1, 'Les paroles sont de Seydou Badian Kouyaté ; la musique est de Banzumana Sissoko.', 18),
  ('Culture', 'Le kôteba, théâtre traditionnel plein d''humour et de moralité, est associé à quel peuple ?', '["Les Songhaïs","Les Bambaras","Les Touaregs","Les Bozos"]', 1, 'Le kôteba est le théâtre traditionnel bambara : il divertit tout en corrigeant les mœurs sociales.', 19),
  ('Culture', 'Qui fut le plus célèbre roi du royaume bambara de Ségou au XVIIIe siècle ?', '["Da Monzon","Biton Coulibaly","Ngolo Diarra","El Hadj Omar Tall"]', 0, 'Da Monzon Diarra a fait du royaume de Ségou une grande puissance au XVIIIe siècle, avant la conquête d''El Hadj Omar Tall.', 20),
  ('Français', 'Quelle est la forme correcte ? « Il faut que tu ______ parti avant midi. »', '["parts","partes","partira","es parti"]', 1, 'Après « il faut que », le verbe se met au subjonctif présent : « il faut que tu partes ».', 21),
  ('Français', 'Quel mot est correctement orthographié ?', '["occasionellement","ocasionnellement","occasionnellement","occassionnellement"]', 2, '« Occasionnellement » s''écrit avec deux c, deux s et deux l.', 22),
  ('Français', 'Quel est le synonyme le plus proche de « diligent » ?', '["paresseux","soigneux et actif","distrait","silencieux"]', 1, '« Diligent » signifie qui fait les choses avec soin et activité : appliqué, zélé.', 23),
  ('Logique', 'Complétez la suite : 2, 6, 12, 20, 30, ?', '["36","40","42","44"]', 2, 'Les écarts augmentent de 2 en 2 (+4, +6, +8, +10, +12) : 30 + 12 = 42. Autre lecture : n(n+1).', 24),
  ('Logique', 'Dans une course, si vous dépassez le deuxième coureur, à quelle place êtes-vous ?', '["Première","Deuxième","Troisième","Cela dépend"]', 1, 'En dépassant le deuxième, vous prenez sa place : vous êtes donc deuxième (et non premier).', 25),
  ('Logique', 'Un livre coûte 2 000 FCFA. Son prix augmente de 10 %, puis baisse de 10 %. Quel est son prix final ?', '["2 000 FCFA","1 980 FCFA","2 020 FCFA","2 100 FCFA"]', 1, 'Après +10 % : 2 200 FCFA. Après −10 % : 2 200 − 220 = 1 980 FCFA. Les pourcentages ne se compensent pas.', 26)
) as v(subject, question, choices, correct_index, explanation, position)
where p.slug = 'culture-generale-mali'
  and not exists (select 1 from public.quiz_questions q where q.pack_id = p.id);
