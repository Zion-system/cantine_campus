import test from 'node:test';
import assert from 'node:assert/strict';
import { createGoogleAuthHandler } from '../src/google-auth.js';

function response() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

function makeHarness({ claims, existingByEmail = null, existingByGoogle = null, clientId = 'web-client-id' } = {}) {
  const calls = { verifiedAudience: null, created: null, updated: null, deletedVerificationTokens: false };
  const user = (data, id = 'user-1') => ({
    id, name: data.name || 'Test Person', email: data.email || 'test@example.com',
    role: data.role || 'STUDENT', googleSub: data.googleSub || null,
    isActive: data.isActive ?? true, emailVerifiedAt: data.emailVerifiedAt || new Date(),
    studentVerificationStatus: data.studentVerificationStatus || 'NOT_SUBMITTED'
  });
  const db = {
    user: {
      findUnique: async ({ where }) => where.googleSub ? existingByGoogle : existingByEmail,
      create: async ({ data }) => { calls.created = data; return user(data); },
      update: async ({ where, data }) => { calls.updated = { where, data }; return user({ ...existingByEmail, ...data }, where.id); }
    },
    emailVerificationToken: {
      deleteMany: async ({ where }) => { calls.deletedVerificationTokens = where.purpose === 'VERIFY_EMAIL'; return { count: 1 }; }
    }
  };
  const handler = createGoogleAuthHandler({
    db,
    googleClient: { verifyIdToken: async ({ idToken, audience }) => {
      assert.equal(idToken, 'signed-google-credential');
      calls.verifiedAudience = audience;
      return { getPayload: () => claims };
    } },
    clientId,
    bcrypt: { hash: async value => `hashed:${value}` },
    randomSecret: () => 'one-time-random-secret',
    tokenFor: value => `jwt:${value.id}`,
    cleanUser: value => ({ id: value.id, email: value.email, role: value.role })
  });
  return { handler, calls };
}

test('Google signup verifies the token audience and creates a verified student session', async () => {
  const harness = makeHarness({ claims: { sub: 'google-sub-1', email: 'Student@Example.com', email_verified: true, name: 'Student Example' } });
  const res = response();
  await harness.handler({ body: { credential: 'signed-google-credential', profileType: 'STUDENT', allowSignup: true } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(harness.calls.verifiedAudience, 'web-client-id');
  assert.equal(harness.calls.created.email, 'student@example.com');
  assert.equal(harness.calls.created.role, 'STUDENT');
  assert.ok(harness.calls.created.emailVerifiedAt instanceof Date);
  assert.equal(res.body.token, 'jwt:user-1');
});

test('Google signup supports the distinct professor profile', async () => {
  const harness = makeHarness({ claims: { sub: 'google-sub-2', email: 'prof@example.com', email_verified: true, name: 'Prof Example' } });
  const res = response();
  await harness.handler({ body: { credential: 'signed-google-credential', profileType: 'PROFESSOR', allowSignup: true } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(harness.calls.created.role, 'PROFESSOR');
  assert.equal(harness.calls.created.studentVerificationStatus, 'VERIFIED');
});

test('Google identity must have a verified email and an allowed profile', async () => {
  const unverified = makeHarness({ claims: { sub: 'google-sub-3', email: 'x@example.com', email_verified: false } });
  const unverifiedResponse = response();
  await unverified.handler({ body: { credential: 'signed-google-credential', allowSignup: true } }, unverifiedResponse);
  assert.equal(unverifiedResponse.statusCode, 401);
  assert.equal(unverified.calls.created, null);

  const invalidProfile = makeHarness({ claims: { sub: 'google-sub-4', email: 'x@example.com', email_verified: true } });
  const invalidResponse = response();
  await invalidProfile.handler({ body: { credential: 'signed-google-credential', profileType: 'ADMIN', allowSignup: true } }, invalidResponse);
  assert.equal(invalidResponse.statusCode, 400);
});

test('Google login does not create an account unless signup was explicitly selected', async () => {
  const harness = makeHarness({ claims: { sub: 'google-sub-5', email: 'new@example.com', email_verified: true } });
  const res = response();
  await harness.handler({ body: { credential: 'signed-google-credential', profileType: 'STUDENT', allowSignup: false } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(harness.calls.created, null);
});

test('Google email safely links to an existing student and confirms its address', async () => {
  const existing = { id: 'student-existing', name: 'Student', email: 'student@example.com', role: 'STUDENT', googleSub: null, isActive: true, emailVerifiedAt: null, studentVerificationStatus: 'PENDING' };
  const harness = makeHarness({
    claims: { sub: 'google-sub-6', email: 'student@example.com', email_verified: true, name: 'Student' },
    existingByEmail: existing
  });
  const res = response();
  await harness.handler({ body: { credential: 'signed-google-credential', profileType: 'STUDENT' } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(harness.calls.updated.data.googleSub, 'google-sub-6');
  assert.equal(harness.calls.deletedVerificationTokens, true);
  assert.equal(res.body.token, 'jwt:student-existing');
});
