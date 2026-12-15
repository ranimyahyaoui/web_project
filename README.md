# SC2 Connect

Plateforme du club SC2 (SUP'COM) : activités, réservations, adhésions, espace membre et administration.

## Démarrer avec GitHub Codespaces (recommandé)

Aucune installation n'est nécessaire sur votre ordinateur : Node.js, les dépendances,
la base de données et les outils de gestion sont configurés dans le Codespace.

1. Sur la page GitHub du dépôt, cliquez sur **Code › Codespaces › Create codespace on main**.
2. Patientez pendant la préparation (2 à 4 minutes la première fois). Le script
   `.devcontainer/post-create.sh` installe les dépendances, crée `backend/.env` avec un
   secret JWT aléatoire, applique les migrations et insère les données de démonstration.
3. À l'ouverture, la tâche **SC2 : démarrer** lance automatiquement, dans un même terminal :
   l'API (port 3000), l'interface Angular (port 4200) et Prisma Studio (port 5555).
4. Ouvrez l'onglet **Ports** de VS Code et cliquez sur l'icône globe du port voulu :

| Port | Service | Usage |
| --- | --- | --- |
| 4200 | Site SC2 Connect | Le site complet (s'ouvre automatiquement) |
| 3000 | API Express | `/api/health` pour vérifier que l'API répond |
| 5555 | Prisma Studio | Consulter et modifier les tables de la base |

Les adresses ont la forme `https://<nom-du-codespace>-4200.app.github.dev` et sont aussi
affichées dans le terminal au démarrage. Elles sont privées : seul votre compte GitHub y accède.
L'interface appelle l'API à travers le proxy Angular (`/api`), il suffit donc d'ouvrir le port 4200.

Si l'application n'a pas démarré (terminal fermé, tâche refusée), lancez depuis la racine :

```bash
npm run dev               # API + interface + Prisma Studio
npm run dev -- --no-studio
```

La commande ne relance pas un service déjà en marche ; elle peut être exécutée sans risque.

### Variables d'environnement

L'API lit `backend/.env` (ignoré par Git). Le modèle commenté est `backend/.env.example` :

| Variable | Rôle | Valeur par défaut |
| --- | --- | --- |
| `PORT` | Port de l'API | `3000` |
| `JWT_SECRET` | Secret de signature des jetons de connexion | généré dans Codespaces |
| `DATABASE_URL` | Fichier SQLite, relatif à `backend/prisma/` | `file:./dev.db` |

Ne versionnez jamais `backend/.env` ni de vrais secrets. Pour régénérer un secret :
`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### Base de données

Le projet utilise **SQLite** via **Prisma** : la base est un simple fichier,
`backend/prisma/dev.db`, sans serveur ni Docker. Comme il se trouve dans l'espace de travail,
il est conservé quand le Codespace s'arrête ou redémarre ; il n'est perdu qu'à la suppression
du Codespace.

- **Initialisation** : faite à la création du Codespace. À chaque démarrage,
  `.devcontainer/post-start.sh` applique les nouvelles migrations (`prisma migrate deploy`)
  et remplit la base uniquement si elle est vide.
- **Prisma Studio** (port 5555) : interface web pour parcourir, filtrer, créer, modifier et
  supprimer les enregistrements de chaque table. Lancement manuel : `npm run db:studio`.
- **SQLTools** (barre latérale VS Code, icône base de données) : la connexion
  « SC2 Connect (dev.db) » est préconfigurée pour exécuter des requêtes SQL. Au premier
  usage, acceptez l'installation du pilote SQLite proposée par l'extension.
- **SQLite Viewer** : cliquez sur `backend/prisma/dev.db` dans l'explorateur pour voir les tables.
- **Terminal** : `npm run db:shell` ouvre le client `sqlite3`, par exemple :

```sql
.tables
SELECT email, role, membershipStatus FROM User LIMIT 10;
SELECT title, date, capacity FROM Activity ORDER BY date;
```

Tables : `User`, `Payment`, `Activity`, `Registration`, `BoardMember`, `News`,
`ContactMessage` (voir `backend/prisma/schema.prisma`).

| Commande (racine) | Fonction |
| --- | --- |
| `npm run db:deploy` | Applique les migrations et régénère le client Prisma, sans rien effacer |
| `npm run db:migrate` | Crée une nouvelle migration après une modification du schéma |
| `npm run db:seed` | **Efface** les données puis recrée le jeu de démonstration |
| `npm run db:studio` | Lance Prisma Studio sur le port 5555 |
| `npm run db:shell` | Ouvre la base dans le client `sqlite3` |

## Démarrer en local (sans Codespaces)

Prérequis : Node.js 22.12+ et npm.

```bash
npm run setup                          # dépendances de l'API et de l'interface
cp backend/.env.example backend/.env   # sous Windows : copy backend\.env.example backend\.env
npm run db:deploy                      # crée backend/prisma/dev.db
npm run dev                            # API, interface et Prisma Studio
```

L'interface est disponible à `http://localhost:4200` et l'API à `http://localhost:3000/api`.
Le proxy Angular redirige les requêtes `/api` vers le serveur en développement.
Au premier démarrage, l'API peuple automatiquement une base vide avec les données de démonstration.

Chaque service peut aussi être lancé seul : `npm run dev:backend` et `npm run dev:frontend`.

Commandes utiles :

| Commande | Fonction |
| --- | --- |
| `npm run dev` | Lance l'API, l'interface et Prisma Studio |
| `npm test` | Exécute les tests d'API sur une base SQLite de test |
| `npm run build` | Compile l'application Angular |

Comptes de démonstration :

| Rôle | Adresse | Mot de passe |
| --- | --- | --- |
| Membre | `yasmine.trabelsi@supcom.tn` | `membre123` |
| Administrateur | `ranim.yahyaoui@supcom.tn` | `admin123` |

Les administrateurs du site sont les membres du bureau 2026-2027. Leur adresse suit le format
`prenom.nom@supcom.tn`, et le mot de passe de démonstration est `admin123` pour tous :

| Équipe | Rôle | Nom | Adresse |
| --- | --- | --- | --- |
| Direction | Président | Aziz Barhoumi | `aziz.barhoumi@supcom.tn` |
| Direction | Vice-président | Haythem Rekik | `haythem.rekik@supcom.tn` |
| Équipe technique | Chef de l’équipe technique | Hamza Chaabani | `hamza.chaabani@supcom.tn` |
| Équipe technique | Membre de l’équipe technique | Chayma Azzabou | `chayma.azzabou@supcom.tn` |
| Équipe technique | Membre de l’équipe technique | Ranim Yahyaoui | `ranim.yahyaoui@supcom.tn` |
| Équipe technique | Membre de l’équipe technique | Youssef Kobbi | `youssef.kobbi@supcom.tn` |
| Équipe communauté | Responsable design | Youssef Feki | `youssef.feki@supcom.tn` |
| Équipe communauté | Responsable médias | Rana Ben Salem | `rana.bensalem@supcom.tn` |
| Équipe communication | Responsable ressources humaines | Moslem Brahem | `moslem.brahem@supcom.tn` |
| Équipe communication | Responsable communication | Mohamed Jeljli | `mohamed.jeljli@supcom.tn` |
| Équipe gestion | Trésorier | Aziz Jalleli | `aziz.jalleli@supcom.tn` |
| Équipe gestion | Secrétaire général | Elyes Bouzid | `elyes.bouzid@supcom.tn` |

Les photos du bureau se trouvent dans `frontend/public/images/bureau/`.

## Structure

```text
.devcontainer/       Configuration GitHub Codespaces et scripts de préparation
.vscode/             Tâches (démarrage automatique) et extensions recommandées
scripts/dev.mjs      Lance l'API, l'interface et Prisma Studio ensemble

backend/
  controllers/       Logique des activités, comptes, membres, admin et contact
  lib/               Client Prisma, année universitaire et fonctions partagées
  middlewares/       Authentification, rôles et validation
  prisma/
    migrations/      Historique des changements de schéma
    schema.prisma    Modèle SQLite/Prisma
    seed.js          Données de démonstration
  routes/            Déclaration des endpoints REST
  scripts/test.js    Lance les tests sur une base SQLite temporaire
  scripts/seed-if-empty.js  Remplit une base vide sans jamais effacer de données
  tests/             Tests d'intégration de l'API
  server.js          Configuration et démarrage Express

frontend/
  public/
    images/bureau/   Photos des membres du bureau
  src/
    styles.css       Reset, jetons des thèmes sombre et clair, identité visuelle
    styles/shared.css Boutons, cartes, champs et classes utilitaires communes
    app/
      core/          Services API/authentification, gardes et modèles
      components/    Composants partagés, chacun avec son propre fichier CSS
      pages/         Pages Angular, chacune avec son propre fichier CSS
  angular.json       Configuration de compilation Angular
  proxy.conf.json    Redirige /api vers le serveur Express en développement
```

## Comment lire le code

Une requête suit ce chemin : la page Angular appelle `core/api.service.ts`, puis
une route Express appelle le middleware et le contrôleur concernés. Le contrôleur
lit ou modifie les données avec Prisma.

- `backend/routes/` relie chaque URL à son contrôleur.
- `backend/middlewares/` vérifie les droits et les données reçues.
- `backend/controllers/` contient les actions de l'API.
- `frontend/src/app/pages/` contient les écrans et leurs fonctionnalités.
- `frontend/src/app/components/` contient les éléments réutilisés par plusieurs écrans.
- `frontend/src/app/core/` contient les appels API, l'authentification et les types.
- Le CSS propre à un écran ou à un composant se trouve à côté de ses fichiers ; les styles
  partagés (boutons, cartes, champs, utilitaires) sont regroupés dans `src/styles/shared.css`.
- Les classes utilitaires avec crochets restent dans `styles.css` pour éviter les problèmes d'encapsulation Angular.

## Fonctionnalités

- Pages publiques : accueil, activités et détails, calendrier, bureau, à propos et contact.
- Quatre types d'activités : atelier, bootcamp (une journée ou deux jours consécutifs),
  formation (plusieurs séances) et événement, chacun dans les lieux autorisés pour ce type.
- Page de chaque activité : programme détaillé (créneaux par jour ou par séance, labs
  pratiques) et ressources en ligne (prérequis, pendant l'activité, pour aller plus loin).
- Recherche et filtres d'activités ; le calendrier affiche aussi les activités passées.
- Connexion, demande d'adhésion, espaces membre et administrateur.
- Réservations, liste d'attente et annulation avec promotion du prochain membre ;
  une réservation ne s'annule plus une fois l'activité commencée.
- Archives de l'espace membre : les activités passées auxquelles le membre a participé.
- Gestion des adhésions et des cotisations ; les membres du bureau ne paient pas de cotisation.
- Le bureau ajoute, modifie et supprime les activités depuis le calendrier.
- Messages du formulaire de contact dans le tableau de bord : répondre par e-mail,
  marquer comme traité, filtrer et supprimer.
- Thème sombre par défaut et thème clair au choix (bouton soleil/lune, choix mémorisé).
- Styles CSS classiques ; Tailwind n'est pas utilisé.

## API

| Méthode | Route | Fonction |
| --- | --- | --- |
| GET | `/api/health` | Vérifie que l'API répond |
| GET | `/api/home` | Données de l'accueil (activités à venir, chiffres, actualités) |
| GET | `/api/stats` | Chiffres clés |
| GET | `/api/activities` | Liste filtrable des activités à venir (`?past=1` inclut les activités passées) |
| GET | `/api/activities/:slug` | Détail et réservation de l'utilisateur |
| GET | `/api/board`, `/api/news` | Bureau et actualités |
| POST | `/api/contact` | Envoyer un message |
| POST | `/api/auth/login` | Connexion |
| POST | `/api/auth/adhesion` | Demande d'adhésion |
| GET | `/api/auth/me` | Session courante |
| POST | `/api/activities/:slug/reservations` | Réserver (membre) |
| DELETE | `/api/me/reservations/:id` | Annuler (membre) |
| GET | `/api/me/dashboard` | Espace membre |
| GET | `/api/admin/overview` | Tableau de bord admin (dont les messages de contact et les actualités) |
| PATCH | `/api/admin/adhesions/:id` | Valider/refuser une adhésion |
| PATCH | `/api/admin/payments/:userId` | Modifier une cotisation |
| POST | `/api/admin/activities` | Ajouter une activité |
| PUT | `/api/admin/activities/:id` | Modifier une activité |
| DELETE | `/api/admin/activities/:id` | Supprimer une activité |
| PATCH | `/api/admin/messages/:id` | Marquer un message de contact comme traité ou à traiter |
| DELETE | `/api/admin/messages/:id` | Supprimer un message de contact |
| POST | `/api/admin/news` | Publier une actualité sur l'accueil |
| PUT | `/api/admin/news/:id` | Modifier une actualité |
| DELETE | `/api/admin/news/:id` | Supprimer une actualité |

## Erreurs fréquentes

| Symptôme | Solution |
| --- | --- |
| Le port 4200 n'apparaît pas | La tâche n'a pas démarré : lancez `npm run dev` à la racine. |
| `Blocked request. This host is not allowed` | Le dev server doit autoriser `.app.github.dev` (option `allowedHosts` de `frontend/angular.json`, déjà configurée). |
| « Serveur injoignable. Vérifiez que l'API est lancée. » | L'API ne tourne pas : regardez les lignes `[api]` du terminal, ou lancez `npm run dev:backend`. |
| `Environment variable not found: DATABASE_URL` | `backend/.env` manque : copiez `backend/.env.example` en `backend/.env`. |
| `@prisma/client did not initialize yet` | Lancez `npm install --prefix backend` (la génération du client Prisma suit l'installation). |
| `The table ... does not exist` | Migrations non appliquées : `npm run db:deploy`. |
| `Unknown argument` ou `Unknown field` dans les journaux `[api]` | Le client Prisma date d'avant le dernier `git pull` : `npm run db:deploy` (applique les migrations et régénère le client), puis relancez `npm run dev`. |
| `EADDRINUSE: address already in use :::3000` | Un serveur tourne déjà ; `npm run dev` le détecte et ne le relance pas. Sinon, fermez l'ancien terminal. |
| Connexion refusée avec les comptes de démonstration | La base a été modifiée : `npm run db:seed` recrée les comptes (et efface les données). |
| Prisma Studio vide | Démarrez l'API une fois ou lancez `bash .devcontainer/post-start.sh` pour remplir une base vide. |
| SQLTools ne se connecte pas | Acceptez l'installation du pilote SQLite proposée par l'extension, puis rechargez la fenêtre. |
| Codespace en veille | Il s'arrête après 30 minutes d'inactivité ; à la reprise, l'application redémarre et les données sont conservées. |
