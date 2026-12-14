-- Suivi des messages de contact par le bureau.
ALTER TABLE "ContactMessage" ADD COLUMN "handled" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "ContactMessage_handled_idx" ON "ContactMessage"("handled");
