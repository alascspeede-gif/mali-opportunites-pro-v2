# Activation du paiement Mobile Money (CinetPay)

L'intégration technique est déjà complète dans le code (routes serveur,
vérification auprès du prestataire, activation des abonnements). Il ne reste
que le compte marchand et les clés — qui exigent votre identité légale.

## Fonctionnement déjà en place

1. Le membre connecté clique « Choisir Essentiel » ou « Choisir Premium ».
2. Le serveur enregistre la commande (`pending`) et crée le paiement chez
   CinetPay (Orange Money et solutions maliennes, montant en FCFA).
3. Le membre paie sur la page hébergée du prestataire.
4. L'activation n'a JAMAIS lieu sur le retour navigateur : le serveur
   interroge CinetPay (clé marchand) et n'active l'abonnement que sur un
   paiement « COMPLETED », du montant exact commandé.
5. Abonnement actif 30 jours ; un second paiement le renouvelle.

## Étapes d'activation (une fois le compte marchand créé)

1. Créer le compte marchand CinetPay (cinetpay.com) avec vérification
   d'identité de l'entreprise (RCCM, pièce, etc.). Noter les frais par
   transaction lors de la souscription.
2. Récupérer la clé API (apikey) et l'identifiant site (site_id) dans le
   tableau de bord CinetPay.
3. Dans Vercel > Project > Settings > Environment Variables, ajouter :
   - `CINETPAY_APIKEY`
   - `CINETPAY_SITE_ID`
   - `NEXT_PUBLIC_SITE_URL` = l'URL publique du site (utilisée pour les
     URL de notification et de retour)
4. Redéployer, puis tester un paiement d'un petit montant avec un vrai
   téléphone : le statut doit passer à « actif » dans `/profil`.
5. Passer Vercel au plan Pro avant tout encaissement réel (le plan gratuit
   est réservé à un usage non commercial).

## Points de sécurité conservés

- Clés uniquement côté serveur, jamais `NEXT_PUBLIC_`, jamais dans le dépôt.
- Activation sur preuve prestataire uniquement (double vérification : état
  ET montant).
- Notification serveur (webhook) rate-limitée ; commandes en attente
  nettoyées si le prestataire refuse.
- Les membres ne peuvent pas écrire dans `subscriptions` : tout passe par
  le serveur avec la clé service_role.

## Après l'activation

- Indiquer les frais réels par transaction dans la page tarifs si nécessaire.
- Prévoir l'affichage « expire dans X jours » sur `/profil` (données déjà
  présentes : `ends_at`).
- L'envoi d'un rappel de renouvellement exigera le service e-mail (Resend)
  actif — voir le guide de finalisation.
