import test from 'node:test';
import assert from 'node:assert/strict';
import { createAdminController } from '../src/controllers/admin-controller.js';

function fixture(initialStatus = 'PENDING', matricule = '2026A123') {
  const calls = { updates: [], audits: [] };
  const target = { id: 'student-1', role: 'STUDENT', matriculeNormalized: matricule, studentVerificationStatus: initialStatus };
  const tx = {
    user: {
      findUnique: async () => target,
      update: async ({ data }) => { calls.updates.push(data); return { id: target.id, ...data }; }
    },
    adminAuditLog: { create: async ({ data }) => { calls.audits.push(data); return data; } }
  };
  const db = { $transaction: async callback => callback(tx) };
  const controller = createAdminController(db);
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(value) { this.body = value; return this; } };
  return { controller, response, calls, target };
}

test('batch import verifies recognized matricule and stores name/year mismatch flags without denying access', async () => {
  const { controller, response, calls } = fixture();
  await controller.importMatriculeResults({
    auth: { sub: 'admin-1' },
    body: { rows: [{ user_id: 'student-1', matricule: '2026A123', new_status: 'VERIFIED', name_mismatch: 'true', year_mismatch: 'true', academic_year: '2024-2025' }] }
  }, response, error => { throw error; });
  assert.equal(response.statusCode, 200);
  assert.equal(response.body.updated.length, 1);
  assert.equal(calls.updates[0].studentVerificationStatus, 'VERIFIED');
  assert.equal(calls.updates[0].matriculeNameMismatch, true);
  assert.equal(calls.updates[0].matriculeYearMismatch, true);
  assert.equal(calls.updates[0].matriculeAcademicYear, '2024-2025');
  assert.equal(calls.audits.length, 1);
});

test('batch import ignores empty decisions and rejects a stale matricule match', async () => {
  const { controller, response, calls } = fixture();
  await controller.importMatriculeResults({
    auth: { sub: 'admin-1' },
    body: { rows: [
      { user_id: 'student-1', matricule: '2026A123', new_status: '' },
      { user_id: 'student-1', matricule: 'OLD123', new_status: 'VERIFIED' }
    ] }
  }, response, error => { throw error; });
  assert.equal(response.body.skipped.length, 2);
  assert.equal(calls.updates.length, 0);
  assert.equal(calls.audits.length, 0);
});

test('batch import cannot downgrade an already verified account from stale output', async () => {
  const { controller, response, calls } = fixture('VERIFIED');
  await controller.importMatriculeResults({
    auth: { sub: 'admin-1' },
    body: { rows: [{ user_id: 'student-1', matricule: '2026A123', new_status: 'CORRECTION_REQUIRED' }] }
  }, response, error => { throw error; });
  assert.equal(response.body.skipped.length, 1);
  assert.equal(calls.updates.length, 0);
});

test('batch import refuses files over the row limit', async () => {
  const { controller, response } = fixture();
  await controller.importMatriculeResults({ auth: { sub: 'admin-1' }, body: { rows: Array(501).fill({}) } }, response, error => { throw error; });
  assert.equal(response.statusCode, 400);
});
