-- Migration non destructive et idempotente pour la réinitialisation du mot de passe.
-- Remplace 202612160001_password_reset (horodatage antérieur à 20261217113719_init)
-- afin de s'exécuter après la migration initiale (20261217113719_init) et après
-- la création de EmailVerificationToken (20261218180000_email_verification_availability_idempotency).

-- 1) Crée le type uniquement s'il n'existe pas déjà dans le schéma courant.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type t
    JOIN pg_namespace n ON n.oid = t.typnamespace
    WHERE t.typname = 'EmailTokenPurpose'
      AND n.nspname = current_schema()
  ) THEN
    CREATE TYPE "EmailTokenPurpose" AS ENUM ('VERIFY_EMAIL', 'PASSWORD_RESET');
  END IF;
END
$$;

-- 2) Si le type existait déjà sans 'PASSWORD_RESET', ajoute la valeur manquante.
--    Sûr en transaction sur PostgreSQL 12+ (dont Supabase PG 15/17) car la valeur
--    par défaut utilisée ci-dessous est 'VERIFY_EMAIL', déjà présente.
ALTER TYPE "EmailTokenPurpose" ADD VALUE IF NOT EXISTS 'PASSWORD_RESET';

-- 3) Ajoute les colonnes manquantes (EmailVerificationToken est créée par 20261218180000).
ALTER TABLE "EmailVerificationToken"
  ADD COLUMN IF NOT EXISTS "purpose" "EmailTokenPurpose" NOT NULL DEFAULT 'VERIFY_EMAIL';

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "tokenVersion" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "passwordResetRequestedAt" TIMESTAMP(3);
