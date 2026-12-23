# Vérification ESGAE en lot — déploiement

Cette évolution ajoute un échange CSV entre l’assistant local BlueStacks/ADB et le panneau Admin de Chez Mr Raoul. Elle n’intègre pas ESGAE au site et ne déclenche aucune vérification externe depuis le serveur.

## Flux prévu

1. Dans **Admin → Matricules à vérifier**, exporter la file CSV des demandes `PENDING` et `RESUBMITTED`.
2. Charger ce CSV dans l’assistant local Windows; il traite les matricules un par un dans BlueStacks.
3. Il exporte `user_id`, `matricule`, `new_status` et les indicateurs de différence nom/année.
4. Dans le panneau Admin, choisir **Importer les résultats CSV**, vérifier l’aperçu, puis confirmer.
5. L’API vérifie à nouveau que l’identifiant appartient à un étudiant et que le matricule est toujours celui exporté. Elle ignore les lignes sans statut ou périmées et journalise chaque modification.

## Statuts et accès

- Profil étudiant détecté : `VERIFIED`.
- Message ESGAE explicite « matricule non reconnu » : `CORRECTION_REQUIRED`.
- Résultat ambigu / erreur : aucun `new_status`, donc aucune modification.
- Différence de nom ou d’année : indicateur Admin uniquement. Le statut peut rester `VERIFIED`; aucune règle de commande ne bloque l’étudiant pour cette différence.

La différence d’année n’est calculée que si l’assistant reçoit une année attendue (champ facultatif dans le CSV ou réglage local dans l’assistant).

## Migration requise avant déploiement

La migration locale `server/prisma/migrations/20261223110000_esgae_batch_review/migration.sql` ajoute trois colonnes non destructives à `User` : indicateur de différence de nom, indicateur de différence d’année et année ESGAE affichée.

**Avant de pousser le code / déclencher Vercel**, sauvegarder la base, puis appliquer exactement cette nouvelle migration une seule fois dans l’environnement cible. Ne pas relancer les migrations précédentes. Le code Admin sélectionne ces colonnes et ne doit pas être déployé avant leur présence.

Après migration : régénérer Prisma si nécessaire, déployer API et frontend, vérifier l’import sur un CSV de test synthétique, puis faire une seule vérification réelle autorisée sous surveillance. L’agent n’a appliqué aucune migration distante ni aucun déploiement.
