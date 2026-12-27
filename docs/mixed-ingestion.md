## Collecte automatique des annonces (mode mixte)

Le dépôt prépare une collecte en deux circuits :
- Sources autorisées et dont les conditions de réutilisation ont été vérifiées : mode `auto`, après validation technique (Mali, doublons, dates et URL source).
- Sources sans flux/API autorisé ou dont les conditions restent à confirmer : mode `review`, avec approbation manuelle avant publication.

La migration additive `supabase/migrations/20261227_mixed_ingestion.sql` crée le registre des sources (`ingestion_sources`) et la file d'examen (`ingestion_candidates`). Elle ne modifie ni ne supprime les annonces existantes. Les deux tables ont RLS activé sans accès direct navigateur.

### État des connecteurs

- ReliefWeb : connecteur envisageable via l'API officielle, mais l'accès et les conditions d'utilisation/appname doivent être validés avant activation.
- Yabara / Mali Emploi / Malibaara : aucune API ou flux public réutilisable n'est confirmé dans ce dépôt. Ils restent en validation manuelle jusqu'à accord ou documentation officielle.
- Aucune source n'est activée par défaut. Aucun contenu n'est aspiré ou publié par cette migration.

### Prochaines étapes techniques

1. Appliquer la migration additive dans Supabase SQL Editor.
2. Obtenir/valider l'accès officiel aux API ou flux des sources retenues.
3. Ajouter le collecteur serveur protégé, la déduplication et le filtre strict Mali.
4. Ajouter l'écran admin de validation des annonces candidates.
5. Configurer une exécution planifiée compatible avec le forfait Vercel et tester avant toute activation.

Ne jamais placer une clé serveur dans une variable `NEXT_PUBLIC_*`.
