# Cantine Campus — prototype

Prototype web responsive/PWA de gestion de cantine : espaces Étudiant, Personnel et Gérant. Le style suit le guide de reproduction (thème DaisyUI `cantine`, Fraunces, Plus Jakarta Sans, JetBrains Mono, teintes bordeaux/ivoire et bordures nettes).

## Installation Windows / VS Code

À la racine du projet (dossier contenant le `package.json` principal), dans PowerShell :

```powershell
npm install
npm run dev
```

Le navigateur ouvre l’adresse Vite (généralement `http://localhost:5173`). Le dépôt utilise maintenant des **npm workspaces** : la commande `npm install` à la racine installe aussi les dépendances du client et du serveur, dont `autoprefixer`. Si un ancien `node_modules` est resté après une première installation, relancer `npm install` à la racine. En dépannage, `npm install --workspace cantine-campus-web` installe uniquement le frontend.

## Backend (lorsque PostgreSQL est prêt)

1. Créer `server/.env` en copiant `server/.env.example` et renseigner `DATABASE_URL`, `JWT_SECRET` (long secret aléatoire) et les clés VAPID.
2. Préparer PostgreSQL, puis exécuter à la racine :

```powershell
npm run db:generate
npx prisma migrate dev --schema server/prisma/schema.prisma --name init
```

3. Pour lancer l’API en parallèle du client, après avoir configuré la base :

```powershell
npm run dev:full
```

Ne jamais committer ou partager `server/.env`.

## État fonctionnel et limites

- Les trois profils ont des interfaces responsive de démonstration : panier/détail/commandes/alertes, file de préparation et caisse, tableau de bord/ventes/gestion des plats.
- Les interactions UI utilisent encore `localStorage`. Elles ne sont pas encore raccordées à l’API ni partagées entre appareils.
- L’API Express/Prisma contient des routes de base, règles de rôle, calcul serveur des prix, transitions de statut, ventes, Push et cron d’expiration. Elle nécessite une base réelle et des secrets configurés pour les tests d’intégration.
- Les notifications affichées dans l’espace étudiant sont une démonstration de permission navigateur ; le flux Web Push réel doit encore être raccordé à l’interface et vérifié en HTTPS.
- Les chiffres des ventes et l’historique sont calculés avec les commandes locales de démo. Le filtre de date est présenté dans l’interface, mais les enregistrements de démonstration ne disposent pas d’un historique daté complet.

## Architecture

`client/` : React + Vite, Tailwind CSS, DaisyUI, Vite PWA Plugin. `server/` : Express, Prisma, PostgreSQL, Web Push et node-cron. Pour la production : front Vercel/Netlify, API et PostgreSQL sur hébergement Node compatible, HTTPS, secrets d’environnement, sauvegardes, migrations supervisées et surveillance.

## Images des plats (Supabase Storage)

Les images sont téléversées directement depuis le navigateur vers le bucket public `dish-images`; l’API émet une URL de téléversement signée et vérifie le fichier avant de l’associer au plat. Configure le bucket avec une limite de 5 Mo et les seuls types MIME `image/jpeg`, `image/png` et `image/webp`.

L’API nécessite `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` dans son environnement serveur. La clé de service ne doit jamais être exposée au client. La migration Prisma ajoute `Dish.imagePath` de façon nullable afin de conserver les plats et leurs images existants; elle doit être appliquée séparément avant d’utiliser la nouvelle version.
