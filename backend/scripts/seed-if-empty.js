// Insère les données de démonstration seulement si la base ne contient aucun compte.
// Contrairement à `npm run seed`, ne supprime jamais de données existantes.
import { prisma } from '../lib/prisma.js';
import { seed } from '../prisma/seed.js';

try {
  if ((await prisma.user.count()) === 0) {
    await seed();
    console.log('Base vide : données de démonstration insérées.');
  } else {
    console.log('Base déjà remplie : aucune donnée modifiée.');
  }
} finally {
  await prisma.$disconnect();
}
