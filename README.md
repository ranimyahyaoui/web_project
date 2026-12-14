# SC2 Connect

Plateforme du club SC2 (SUP'COM) : activités, réservations, adhésions, espace membre et administration.

## Démarrage

Prérequis : Node.js 22.12+ et npm.

Dans le premier terminal, depuis la racine du projet :

```bash
cd backend
npm install
```

Copier `backend/.env.example` vers `backend/.env`, puis initialiser la base et démarrer l'API :

```bash
npx prisma migrate dev --name init
npx prisma generate
node server.js
```

Dans un second terminal, depuis la racine du projet :

```bash
cd frontend
npm install
npx ng serve
```

L'interface est disponible à `http://localhost:4200` et l'API à `http://localhost:3000/api`.
Le proxy Angular redirige les requêtes `/api` vers le serveur en développement.
Au premier démarrage, l'API peuple automatiquement une base vide avec les données de démonstration.

Les mêmes opérations sont aussi disponibles depuis la racine : `npm run setup` (installation),
puis, après avoir créé `backend/.env`, `npm run db:migrate`, `npm run dev:backend` et
`npm run dev:frontend`.

Commandes utiles :

| Commande | Fonction |
| --- | --- |
| `npm run db:migrate` | Applique les migrations Prisma |
| `npm run db:seed` | Réinitialise les données de démonstration |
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
backend/
  controllers/       Logique des activités, comptes, membres, admin et contact
  lib/               Client Prisma et fonctions partagées
  middlewares/       Authentification, rôles et validation
  prisma/
    migrations/      Historique des changements de schéma
    schema.prisma    Modèle SQLite/Prisma
    seed.js          Données de démonstration
  routes/            Déclaration des endpoints REST
  scripts/test.js    Lance les tests sur une base SQLite temporaire
  tests/             Tests d'intégration de l'API
  server.js          Configuration et démarrage Express

frontend/
  public/
    images/bureau/   Photos des membres du bureau
  src/
    styles.css       Reset, thème et utilitaires à valeurs entre crochets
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
- Le CSS d'un écran ou d'un composant se trouve à côté de ses fichiers.
- Les classes utilitaires avec crochets restent dans `styles.css` pour éviter les problèmes d'encapsulation Angular.

## Fonctionnalités

- Pages publiques : accueil, activités et détails, calendrier, bureau, à propos et contact.
- Quatre types d'activités : workshop, bootcamp (une journée ou deux jours consécutifs),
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
| GET | `/api/admin/overview` | Tableau de bord admin |
| PATCH | `/api/admin/adhesions/:id` | Valider/refuser une adhésion |
| PATCH | `/api/admin/payments/:userId` | Modifier une cotisation |
| POST | `/api/admin/activities` | Ajouter une activité |
| PUT | `/api/admin/activities/:id` | Modifier une activité |
| DELETE | `/api/admin/activities/:id` | Supprimer une activité |
