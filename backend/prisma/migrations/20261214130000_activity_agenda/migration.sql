-- Programme détaillé de chaque activité (créneaux horaires, par jour ou par séance).
ALTER TABLE "Activity" ADD COLUMN "agenda" TEXT NOT NULL DEFAULT '[]';
