#!/usr/bin/env bash
# Exécuté à chaque démarrage du Codespace : la base est à jour et jamais vide.
set -euo pipefail
cd "$(dirname "$0")/../backend"

if [ ! -d node_modules ]; then
  echo "Dépendances absentes : lancez « npm run setup » depuis la racine."
  exit 0
fi

npx prisma migrate deploy
# Le client Prisma doit suivre le schéma (nouvelle colonne après un git pull, par exemple).
npx prisma generate
node scripts/seed-if-empty.js
