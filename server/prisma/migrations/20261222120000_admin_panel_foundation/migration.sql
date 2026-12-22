-- Additive admin foundation. Existing users remain active and are treated as verified,
-- so this migration does not interrupt existing student, staff, or manager accounts.
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'ADMIN';

CREATE TYPE "StudentVerificationStatus" AS ENUM (
  'NOT_SUBMITTED',
  'PENDING',
  'RESUBMITTED',
  'CORRECTION_REQUIRED',
  'VERIFIED'
);

ALTER TABLE "User"
  ADD COLUMN "matricule" TEXT,
  ADD COLUMN "matriculeNormalized" TEXT,
  ADD COLUMN "matriculeReviewNote" TEXT,
  ADD COLUMN "studentVerificationStatus" "StudentVerificationStatus" NOT NULL DEFAULT 'VERIFIED';

-- New records default to unverified; pre-existing users retain VERIFIED.
ALTER TABLE "User"
  ALTER COLUMN "studentVerificationStatus" SET DEFAULT 'NOT_SUBMITTED';

CREATE UNIQUE INDEX "User_matriculeNormalized_key"
  ON "User"("matriculeNormalized");

CREATE TABLE "AdminAuditLog" (
  "id" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "targetUserId" TEXT,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AdminAuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "AdminAuditLog_targetUserId_fkey" FOREIGN KEY ("targetUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");
CREATE INDEX "Order_status_paidAt_idx" ON "Order"("status", "paidAt");
CREATE INDEX "AdminAuditLog_targetUserId_createdAt_idx" ON "AdminAuditLog"("targetUserId", "createdAt");
