-- Add an independent professor profile and verified Google identity support.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'PROFESSOR';

ALTER TABLE "User"
  ADD COLUMN "googleSub" TEXT;

CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");
