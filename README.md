# Mali Opportunités Pro

MVP de plateforme d'annonces d'opportunités, conçu d'abord pour le Mali.

## Fonctionnalités présentes dans le code
- Interface responsive avec recherche et filtres par catégorie.
- Affichage des annonces publiées dans Supabase (pays ML).
- Création de compte, connexion, déconnexion et réinitialisation du mot de passe via Supabase Auth.
- Favoris des membres connectés.
- Espace d'administration protégé par le rôle `admin` : publier, modifier et archiver des annonces.
- Inscription à la newsletter avec consentement explicite, enregistrée côté serveur.
- Schéma SQL de départ pour les profils, annonces, favoris, abonnements, préférences et abonnés newsletter.

## Limites à connaître
Ce dépôt n'est pas encore un service commercial prêt à encaisser des paiements. La configuration Supabase et l'exécution du schéma SQL sont obligatoires pour les comptes, annonces et favoris. L'envoi automatique des e-mails n'est pas encore connecté : le formulaire newsletter enregistre les adresses mais n'envoie pas de messages. Les préférences d'alertes, les paiements Mobile Money, les abonnements payants, le désabonnement newsletter, les pages légales, la limitation de débit et les tests de bout en bout restent à réaliser. Les boutons de choix de formule affichent seulement un message d'information.

Aucune annonce fictive n'est préchargée : la liste reste vide tant que des annonces vérifiées n'ont pas été publiées par un administrateur.

## Configuration technique
1. Utiliser Node.js 20 ou plus récent.
2. Exécuter `npm install`.
3. Copier `.env.example` vers `.env.local`.
4. Renseigner :
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement, jamais avec le préfixe `NEXT_PUBLIC_`)
5. Dans Supabase SQL Editor, exécuter le fichier `schema.sql` situé à la racine du dépôt.
6. Dans Supabase Auth, configurer l'authentification e-mail et les URL de redirection pour le domaine de production.
7. Créer un compte depuis le site, confirmer l'adresse e-mail, puis attribuer le rôle administrateur depuis SQL Editor en remplaçant l'adresse :
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (
     select id from auth.users
     where email = 'VOTRE_ADRESSE_EMAIL'
   );
   ```
8. Ouvrir `/admin` pour publier des annonces vérifiées avec leurs sources officielles.

## Sécurité et paiements
- Ne jamais exposer la clé `SUPABASE_SERVICE_ROLE_KEY` dans le navigateur ou dans une variable `NEXT_PUBLIC_*`.
- Ne pas encaisser avant d'avoir un compte marchand valide auprès d'un prestataire de paiement compatible au Mali, des clés API serveur et des webhooks signés testés.
- Ne pas considérer un simple retour navigateur comme une preuve de paiement.
- Examiner les politiques RLS et faire un test de sécurité avant toute ouverture publique.

## Tarifs envisagés
- Essentiel : 1 500 FCFA/mois.
- Premium : 2 500 FCFA/mois.

Ces tarifs sont des propositions d'interface, pas des offres activées. Aucun paiement ni renouvellement automatique n'est actuellement opérationnel.

## Reprise après audit (31/12/2026) — phase 1

Corrections apportées sur la branche `phase1-corrections` :

- Le client Supabase navigateur est déplacé de la racine vers `src/lib/supabase/client.ts` (imports via l'alias `@/lib/supabase/client`).
- Suppression des fichiers morts de la première structure (`globals.css` et `layout.tsx` à la racine) et de la constante `demoOpportunities`.
- Limitation de débit élémentaire sur `/api/newsletter` (5 demandes par minute et par IP, 1 par minute et par adresse ; à consolider en phase 2 côté base de données).
- Versionnage de référence de la fonction RPC `subscribe_newsletter` dans `supabase/reference_subscribe_newsletter.sql` (à comparer avec la version en base avant exécution).

## Monétisation hybride (phase 4)

Quatre sources de revenus, actives ou prêtes à l'activation (cahier des charges du 31/12/2026) :

1. **Abonnements** (phase 3) : essentiel 1 500 / premium 2 500 FCFA — paiement
   automatique CinetPay prêt, mode manuel Orange Money disponible.
2. **Publicités directes** : bannières d'entreprises, ONG, écoles — création et
   suivi (impressions, clics) dans `/admin/campagnes`, expiration automatique
   par dates, tarifs suivis en FCFA. Deux emplacements actifs : haut et milieu
   de page d'accueil (emplacements `category` et `footer` réservés en base).
3. **Google AdSense** : préparé et désactivé tant que le compte n'est pas
   validé par Google — identifiant et blocs d'annonces renseignés dans
   `/admin/parametres`, fichier `ads.txt` servi automatiquement, bandeau de
   consentement aux cookies (aucune publicité Google sans acceptation).
4. **Annonces sponsorisées** : mise en avant payante dans `/admin/sponsorisations` —
   positionnement prioritaire et badge « Sponsorisé » bien visible, durée
   configurable (1 à 90 jours), expiration automatique.

Tableau de bord `/admin` : revenus par source (abonnements du mois, campagnes,
sponsorisations — AdSense suivi dans le tableau de bord Google), pages vues
(compteur journalier sans données personnelles), comptes et abonnements.

Migration obligatoire : `supabase/migrations/phase4_monetisation.sql`
(inclut aussi les fonctions de la phase 2 — désabonnement newsletter, paiement
manuel, paramètres). Politiques RLS : seules les campagnes et sponsorisations
actives et non expirées sont publiques ; expiration automatique par dates.

À la charge du propriétaire : création du compte Google AdSense (validation
Google obligatoire avant tout affichage), création du compte marchand CinetPay,
plan Vercel Pro avant tout encaissement commercial.

## Paiement Mobile Money (phase 3, prêt à l'activation)

Intégration CinetPay complète dans le code, désactivée tant que les clés marchand
ne sont pas configurées (le même principe que le reste du projet : rien n'est
encaissé avant autorisation explicite) :

- `POST /api/subscriptions/checkout` : enregistre la commande (pending) et crée
  le paiement (essentiel 1500 FCFA, premium 2500 FCFA).
- `POST /api/subscriptions/verify` : vérifie la transaction auprès du prestataire
  au retour du membre (le retour navigateur n'est jamais une preuve).
- `POST|GET /api/subscriptions/webhook` : notification serveur CinetPay ; même
  vérification, activation uniquement sur paiement complété du montant exact.
- `src/lib/cinetpay.ts` et `src/lib/subscriptions.ts` : client prestataire et
  activation (abonnement actif 30 jours, renouvellement par nouveau paiement).

Activation : compte marchand CinetPay + variables `CINETPAY_APIKEY` et
`CINETPAY_SITE_ID` — procédure détaillée dans `docs/activation-paiement.md`.
Jusqu'à activation, les boutons de formule répondent « paiements pas encore activés ».

## Finalisation (phase 2) — même jour

Nouvelles fonctionnalités sur la même branche :

- Espace membre `/profil` : identités (nom, téléphone), changement de mot de passe, préférences d'alertes par catégorie, aperçu de l'abonnement.
- Statistiques de l'espace d'administration : vue d'ensemble (annonces, utilisateurs, newsletter, abonnements) via la fonction SQL `admin_stats`.
- Désabonnement newsletter : page `/newsletter/desabonnement` + route `/api/newsletter/unsubscribe` (fonction SQL `unsubscribe_newsletter`).
- Pages légales : `/legal/mentions-legales`, `/legal/confidentialite`, `/legal/cgv`.
- Page contact `/contact` (remplace « Contact bientôt disponible »).
- Limitation de débit factorisée dans `src/lib/rate-limit.ts` (utilisée par les routes newsletter).
- Navigation : lien « Mon profil » pour les membres connectés ; pied de page avec Contact, pages légales et désabonnement.

Migration SQL obligatoire : exécuter `supabase/migrations/phase2_finalisation.sql` dans Supabase > SQL Editor après application du patch (installe `unsubscribe_newsletter`, `admin_stats` et réaffirme les politiques des préférences d'alertes).

À compléter avant la mise en production commerciale : renseigner la raison sociale dans `/legal/mentions-legales`, remplacer l'e-mail de contact par une adresse dédiée au domaine, activer le paiement (compte marchand) et le plan Vercel Pro.

Configurations à réaliser depuis les tableaux de bord (elles ne peuvent pas être versionnées) :

1. Supabase > Authentication > Users > alascspeede@gmail.com : réinitialiser le mot de passe administrateur, puis se connecter sur le site et tester `/admin`.
2. Resend : vérifier le domaine d'envoi (SPF, DKIM), créer une clé API.
3. Supabase > Authentication > SMTP : configurer Resend (smtp.resend.com, port 465 ou 587, utilisateur `resend`, clé API comme mot de passe), définir l'expéditeur, puis vérifier le plafond `Rate limit email sent` dans Auth > Rate Limits.
4. Vercel > Project > Settings > Environment Variables : vérifier `NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY` (présentes) et ajouter si besoin `SUPABASE_SERVICE_ROLE_KEY` (serveur uniquement, jamais `NEXT_PUBLIC_`).
5. Supabase > SQL Editor : exécuter `supabase/migrations/phase2_finalisation.sql` (idempotente).
