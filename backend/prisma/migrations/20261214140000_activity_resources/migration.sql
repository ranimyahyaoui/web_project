-- Ressources en ligne d'une activité : prérequis, supports pendant l'activité, et pour aller plus loin.
ALTER TABLE "Activity" ADD COLUMN "resources" TEXT NOT NULL DEFAULT '[]';
