## Collecte automatique des annonces (mode mixte)

Le projet prépare une collecte en deux circuits :
- Sources autorisées et dont les conditions de réutilisation ont été vérifiées : mode automatique envisagé, après contrôles techniques (Mali, doublons, dates et URL source).
- Sources sans flux/API autorisé ou dont les conditions restent à confirmer : validation manuelle avant publication.

### Éléments développés

- Migration additive `supabase/migrations/20261227_mixed_ingestion.sql` : registre des sources (`ingestion_sources`) et file de validation (`ingestion_candidates`). Elle ne modifie ni ne supprime les annonces existantes.
- API serveur réservée aux administrateurs pour consulter, rejeter ou publier les annonces candidates.
- Page d'administration des annonces importées : `/admin/imports`.
- API et page de gestion des sources : `/api/admin/ingestion/sources` et `/admin/sources`.
- Les sources ajoutées sont inactives et en validation manuelle par défaut. Le mode automatique exige une confirmation explicite des conditions d'utilisation.
- L'approbation publie uniquement avec `country_code = 'ML'` et conserve le lien original.

### État des connecteurs

- ReliefWeb : connecteur envisageable via l'API officielle, mais l'accès/appname et les conditions d'utilisation doivent être validés avant toute récupération.
- Yabara / Mali Emploi / Malibaara : aucune API ou flux public réutilisable n'est confirmé dans ce dépôt. Les garder en validation manuelle jusqu'à autorisation ou documentation officielle.
- Connecteur de lecture ReliefWeb ajouté : il exige `RELIEFWEB_APPNAME` (nom approuvé par ReliefWeb), une source ReliefWeb active et les conditions vérifiées. Il récupère uniquement les offres explicitement associées au Mali et les place en validation manuelle.\n- Aucune publication automatique n'est activée. Le bouton d'activation automatique reste bloqué jusqu'à la mise en place et aux tests des contrôles de qualité.

### Étapes restantes

1. Développer les connecteurs serveur pour chaque API/flux autorisé, avec protection contre les URL non fiables, limites de taille/temps, déduplication et filtrage strict Mali.
2. Ajouter des tests de parsing et de classification des annonces.
3. Tester en mode validation manuelle sur des flux autorisés.
4. N'activer l'auto-publication qu'après contrôle des droits et tests de qualité.
5. Configurer l'exécution planifiée compatible avec le forfait Vercel.

Ne jamais placer une clé serveur dans une variable `NEXT_PUBLIC_*`.
