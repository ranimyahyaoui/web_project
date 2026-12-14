-- Les réservations ne portent plus de numéro de place : seul le nombre de places compte.
DROP INDEX "Registration_activityId_seat_key";
ALTER TABLE "Registration" DROP COLUMN "seat";
