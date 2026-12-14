-- Bureau : équipe de chaque membre et chemin de sa photo.
ALTER TABLE "BoardMember" ADD COLUMN "team" TEXT NOT NULL DEFAULT '';
ALTER TABLE "BoardMember" ADD COLUMN "photo" TEXT NOT NULL DEFAULT '';
