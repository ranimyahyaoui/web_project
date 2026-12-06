-- AlterTable : chaque réservation confirmée occupe une place numérotée.
ALTER TABLE "Registration" ADD COLUMN "seat" INTEGER;

-- Les réservations existantes reçoivent une place, dans l'ordre d'inscription.
UPDATE "Registration"
SET "seat" = (
    SELECT "rank" FROM (
        SELECT "id", ROW_NUMBER() OVER (PARTITION BY "activityId" ORDER BY "createdAt", "id") AS "rank"
        FROM "Registration"
        WHERE "status" = 'CONFIRMED'
    ) AS "ranked"
    WHERE "ranked"."id" = "Registration"."id"
)
WHERE "status" = 'CONFIRMED';

-- CreateIndex
CREATE UNIQUE INDEX "Registration_activityId_seat_key" ON "Registration"("activityId", "seat");
