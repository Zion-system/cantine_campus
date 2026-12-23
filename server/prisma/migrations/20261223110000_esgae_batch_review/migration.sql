-- Store ESGAE verification discrepancy flags separately from order-access status.
ALTER TABLE "User"
  ADD COLUMN "matriculeNameMismatch" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "matriculeYearMismatch" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "matriculeAcademicYear" TEXT;
