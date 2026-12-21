-- Migration non destructive pour les fonctions de réinitialisation du mot de passe
CREATE TYPE "EmailTokenPurpose" AS ENUM ('VERIFY_EMAIL', 'PASSWORD_RESET');
ALTER TABLE "EmailVerificationToken"
  ADD COLUMN "purpose" "EmailTokenPurpose" NOT NULL DEFAULT 'VERIFY_EMAIL';
ALTER TABLE "User"
  ADD COLUMN "tokenVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "passwordResetRequestedAt" TIMESTAMP(3);
