import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("all admin routes are mounted behind authentication and the ADMIN role", async () => {
  const source = await read("../src/server.js");
  assert.match(
    source,
    /app\.use\('\/api\/admin',\s*auth,\s*roles\('ADMIN'\),\s*createAdminRouter/,
  );
});

test("student correction blocks new orders at the server, not only in the UI", async () => {
  const source = await read("../src/server.js");
  assert.match(source, /studentVerificationStatus === 'VERIFIED'/);
  assert.match(
    source,
    /\['NOT_SUBMITTED',\s*'CORRECTION_REQUIRED',\s*'RESUBMITTED'\]\.includes\(student\.studentVerificationStatus\)/,
  );
  assert.match(source, /MATRICULE_CORRECTION_REQUIRED/);
});

test("professors can order without student matricule enforcement", async () => {
  const source = await read("../src/server.js");
  assert.ok(
    source.includes(
      "app.post('/api/orders', auth, roles('STUDENT', 'PROFESSOR')",
    ),
  );
  assert.ok(
    source.includes(
      "req.auth.role === 'STUDENT' && ['NOT_SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED'].includes(student.studentVerificationStatus)",
    ),
  );
  assert.ok(
    source.includes("['STUDENT', 'PROFESSOR'].includes(req.auth.role)"),
  );
  assert.ok(
    source.includes("role === 'STUDENT' ? { matricule: matricule ?? null"),
  );
});

test("a resubmitted matricule stays blocked until an admin confirms it", async () => {
  const source = await read("../src/server.js");
  const controller = await read("../src/controllers/admin-controller.js");
  assert.match(
    source,
    /current\.studentVerificationStatus\) \? 'RESUBMITTED' : 'PENDING'/,
  );
  assert.match(controller, /decision, reason/);
  assert.match(controller, /studentVerificationStatus: decision/);
});

test("admin account changes are soft deactivation and invalidate existing sessions", async () => {
  const controller = await read("../src/controllers/admin-controller.js");
  const statusHandler =
    controller.match(/async updateUserStatus[\s\S]*?async listTeam/)?.[0] || "";
  assert.match(statusHandler, /isActive, tokenVersion: \{ increment: 1 \}/);
  assert.doesNotMatch(statusHandler, /user\.delete\(/);
});

test("the additive migration preserves current accounts and enforces unique matricules", async () => {
  const migration = await read(
    "../prisma/migrations/20261222120000_admin_panel_foundation/migration.sql",
  );
  assert.match(
    migration,
    /ADD COLUMN "studentVerificationStatus"[\s\S]*DEFAULT 'VERIFIED'/,
  );
  assert.match(
    migration,
    /ALTER COLUMN "studentVerificationStatus" SET DEFAULT 'NOT_SUBMITTED'/,
  );
  assert.match(migration, /CREATE UNIQUE INDEX "User_matriculeNormalized_key"/);
  assert.match(migration, /CREATE TABLE "AdminAuditLog"/);
});

test("professor and Google identity additions are additive", async () => {
  const schema = await read("../prisma/schema.prisma");
  const migration = await read(
    "../prisma/migrations/20261222130000_student_google_professor/migration.sql",
  );
  assert.ok(
    schema
      .replace(/\r\n/g, "\n")
      .includes("enum Role {\n  STUDENT\n  PROFESSOR"),
  );
  assert.ok(schema.includes("googleSub        String?           @unique"));
  assert.match(migration, /ADD VALUE IF NOT EXISTS 'PROFESSOR'/);
  assert.match(migration, /ADD COLUMN "googleSub" TEXT/);
  assert.match(migration, /CREATE UNIQUE INDEX "User_googleSub_key"/);
});

test("ESGAE batch import is admin-only, additive, and exposes mismatch flags", async () => {
  const routes = await read("../src/routes/admin-routes.js");
  const schema = await read("../prisma/schema.prisma");
  const migration = await read(
    "../prisma/migrations/20261223110000_esgae_batch_review/migration.sql",
  );
  const controller = await read("../src/controllers/admin-controller.js");
  assert.match(routes, /students\/verification\/export/);
  assert.match(routes, /students\/verification\/import/);
  assert.match(schema, /matriculeNameMismatch Boolean/);
  assert.match(schema, /matriculeYearMismatch Boolean/);
  assert.match(migration, /ADD COLUMN "matriculeAcademicYear" TEXT/);
  assert.match(controller, /target\.matriculeNormalized !== normalized/);
  assert.match(controller, /MATRICULE_BATCH_IMPORTED/);
});

test("admin never receives an endpoint to grant or change the ADMIN role", async () => {
  const routes = await read("../src/routes/admin-routes.js");
  const controller = await read("../src/controllers/admin-controller.js");
  assert.doesNotMatch(routes, /admin.*role|promote/i);
  assert.match(controller, /\['STAFF', 'MANAGER'\]\.includes\(role\)/);
  assert.doesNotMatch(controller, /role:\s*'ADMIN'/);
});
