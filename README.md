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
