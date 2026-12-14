#!/usr/bin/env bash
# Préparation du Codespace, exécutée une seule fois à sa création.
set -euo pipefail
cd "$(dirname "$0")/.."

echo "▶ Client SQLite en ligne de commande"
if ! command -v sqlite3 >/dev/null 2>&1; then
  sudo apt-get update -qq && sudo apt-get install -y -qq sqlite3 >/dev/null \
    || echo "  sqlite3 n'a pas pu être installé (facultatif, Prisma Studio reste disponible)."
fi

echo "▶ Dépendances de l'API"
npm ci --prefix backend --no-audit --no-fund

echo "▶ Dépendances de l'interface"
npm ci --prefix frontend --no-audit --no-fund

if [ ! -f backend/.env ]; then
  echo "▶ Création de backend/.env avec un secret JWT aléatoire"
  cp backend/.env.example backend/.env
  secret="$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")"
  sed -i "s|^JWT_SECRET=.*|JWT_SECRET=\"${secret}\"|" backend/.env
fi

echo "▶ Base de données : migrations et données de démonstration"
bash .devcontainer/post-start.sh

echo "✔ Environnement prêt. L'application démarre automatiquement ; sinon : npm run dev"
