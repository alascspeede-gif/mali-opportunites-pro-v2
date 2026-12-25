# Mali Opportunités Pro

Première base de produit SaaS pour le lancement au Mali, avec une architecture extensible à d'autres pays.

## Ce qui est inclus
- Interface responsive (mobile et ordinateur).
- Page d'accueil, recherche et filtres par catégorie.
- Présentation des formules Essentiel et Premium.
- Parcours de démonstration pour connexion et inscription newsletter.
- Schéma Supabase : profils, annonces, favoris, abonnements, préférences d'alertes.
- Politiques RLS de départ.
- Variables d'environnement d'exemple.

## État honnête de cette livraison
Cette livraison est un **MVP de départ / prototype fonctionnel d'interface**, pas encore un service commercial en production. Les annonces affichées sont explicitement des exemples. La connexion, l'administration réelle, les e-mails automatiques, le paiement Mobile Money, le nom de domaine et l'hébergement doivent être configurés et testés avec les comptes du propriétaire.

Aucun compte marchand, clé secrète, domaine ou compte bancaire n'est créé par ce dépôt.

## Démarrage local
1. Installer Node.js 20 ou plus récent.
2. Décompresser le projet et ouvrir un terminal dans ce dossier.
3. Exécuter `npm install`.
4. Copier `.env.example` vers `.env.local`.
5. Créer un projet Supabase et renseigner l'URL et la clé anon.
6. Dans Supabase SQL Editor, exécuter `supabase/schema.sql`.
7. Exécuter `npm run dev`, puis ouvrir http://localhost:3000.

L'interface de démonstration peut être consultée sans Supabase. Les données affichées restent alors locales et ne sont pas sauvegardées.

## Configuration Supabase recommandée
- Activer l'authentification par e-mail (magic link ou mot de passe).
- Configurer les URL de redirection et le domaine de production.
- Créer le premier administrateur depuis une session SQL de confiance en attribuant `role = 'admin'` à son profil.
- Vérifier les politiques RLS avant toute ouverture publique.
- Ne jamais placer `SUPABASE_SERVICE_ROLE_KEY` dans une variable `NEXT_PUBLIC_*`.

## Paiements au Mali
Ne pas collecter de paiement avant d'avoir ouvert et vérifié un compte marchand auprès d'un prestataire compatible (par exemple CinetPay ou autre opérateur agréé), obtenu les clés API et testé les notifications serveur. Les paiements doivent être confirmés par webhook signé côté serveur, jamais par une simple redirection navigateur. Le choix du prestataire dépend de l'éligibilité du compte et des conditions en vigueur.

## Avant le lancement public
- Remplacer toutes les annonces de démonstration par des opportunités vérifiées, avec source officielle et date limite.
- Construire les routes sécurisées d'administration (création, modification, archivage).
- Activer authentification et gestion des profils.
- Développer le moteur de favoris et préférences d'alertes.
- Connecter un fournisseur d'e-mails transactionnels et gérer le désabonnement.
- Intégrer et tester un prestataire Mobile Money.
- Ajouter pages légales : confidentialité, conditions d'utilisation, politique de cookies et contact.
- Mettre en place sauvegardes, journalisation, limitation de débit et surveillance.
- Déployer sur un hébergeur, connecter le domaine et tester sur Android à faible débit.

## Décisions produit initiales
- Marché initial : Mali (code pays ML).
- Expansion future : autres pays africains via `country_code`.
- Langue : français.
- Prix proposés : Essentiel 1 500 FCFA/mois ; Premium 2 500 FCFA/mois. À valider commercialement avant encaissement.
