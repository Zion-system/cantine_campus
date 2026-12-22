# Profils étudiant et professeur

## Règles de profil

- `STUDENT` : confirmation e-mail ou connexion Google; saisie du matricule et validation manuelle dans le panneau admin. La première demande en attente garde le droit de commander; après une correction demandée, les commandes sont bloquées jusqu’à confirmation.
- `PROFESSOR` : même menu, panier, commandes et parcours de compte, mais aucun champ ni vérification de matricule. Le profil est choisi librement à l’inscription, comme demandé; toute personne pouvant créer un compte peut donc se déclarer professeur.
- Les profils professeur n’accèdent ni à la caisse ni aux fonctions d’administration.

## Connexion Google

La vérification du jeton Google se fait côté API avec `google-auth-library`. Crée un identifiant client OAuth de type **Web application** dans Google Cloud Console et ajoute les origines autorisées du site et du développement local (ex. `https://cantinecampus.vercel.app` et `http://localhost:5173`). Ne publie aucun secret client dans le navigateur; le flux GIS utilise l’identifiant client public et l’API vérifie le jeton signé, l’audience et `email_verified`.

Configure la même valeur d’identifiant client :

- API/Vercel : `GOOGLE_CLIENT_ID`
- Frontend/Vercel au moment du build : `VITE_GOOGLE_CLIENT_ID`
- Développement local : dans `server/.env` et `client/.env` (modèles fournis dans `.env.example`).

Après modification des variables Vercel, lance un nouveau déploiement. Tant que l’identifiant client n’est pas configuré, l’interface indique que Google n’est pas encore activé. L’inscription e-mail avec confirmation reste disponible.

## Migration

La migration additive `20261222130000_student_google_professor` ajoute le rôle professeur et l’identifiant Google lié. Elle ne doit être appliquée qu’après vérification de l’environnement et sauvegarde restaurable :

```powershell
npm run db:deploy --workspace cantine-campus-api
```

Vérifie d’abord avec `prisma migrate status`. Cette migration n’efface aucun compte existant et ne change pas le rôle des utilisateurs déjà inscrits.
