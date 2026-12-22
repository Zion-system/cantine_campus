# Administration Chez Mr Raoul

## Fonctionnalités

Le panneau admin est relié aux routes serveur et aux données persistées : synthèse et créations de comptes, demandes de vérification/correction des matricules, recherche et gestion des comptes, ventes réellement payées/remises, comptes gérant/staff et journal d’audit. Les endpoints sont protégés par authentification et rôle `ADMIN`; les contrôles et décisions sont appliqués côté serveur. Les utilisateurs ne sont pas supprimés : la désactivation invalide leurs sessions.

## Migration et création du compte admin

La migration ajoutée dans `server/prisma/migrations/20261222120000_admin_panel_foundation/` est additive. **Elle n’a pas été appliquée**. Ne l’appliquer qu’après validation et sauvegarde de la base :

```bash
npm run db:deploy --workspace cantine-campus-api
```

Pour promouvoir le compte administrateur unique après migration, configurer `ADMIN_BOOTSTRAP_EMAIL` avec l’adresse déjà enregistrée du compte autorisé, puis exécuter une seule fois :

```bash
npm run admin:bootstrap --workspace cantine-campus-api
```

Le script ne crée pas d’admin supplémentaire et ne doit être exécuté qu’avec les secrets d’environnement de confiance. Le rôle `ADMIN` n’est jamais attribuable depuis les routes de gestion d’équipe.

## Vérifications

```bash
npm test --workspace cantine-campus-api
npm test --workspace cantine-campus-web
npm run build --workspace cantine-campus-web
```

Le menu reste public; l’authentification intervient à la commande. Les professeurs conservent leur parcours sans matricule étudiant. Les commandes des étudiants restent permises avant la première décision; après demande de correction ou resoumission, elles sont bloquées jusqu’à confirmation admin.
