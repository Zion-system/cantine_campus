import test from 'node:test';
import assert from 'node:assert/strict';
import { createEmailVerificationHandler } from '../src/email-verification.js';
import { persistAuthSession } from '../../client/src/lib/auth-session.js';
import { postLoginTab } from '../../client/src/lib/checkout.js';
import { readCart, saveCart } from '../../client/src/lib/cart-storage.js';

const verificationToken = 'a'.repeat(64);

function createHarness({
  purpose = 'VERIFY_EMAIL',
  expiresAt = new Date(Date.now() + 60_000),
  role = 'STUDENT',
  isActive = true,
  emailVerifiedAt = null,
  token = verificationToken
} = {}) {
  const state = {
    entry: {
      id: 'verification-1',
      userId: 'student-1',
      tokenHash: token,
      purpose,
      expiresAt
    },
    user: {
      id: 'student-1',
      name: 'Étudiant',
      email: 'student@example.com',
      role,
      isActive,
      emailVerifiedAt,
      tokenVersion: 0
    }
  };

  function matchesEntry(where) {
    if (
      !state.entry ||
      state.entry.id !== where.id ||
      state.entry.tokenHash !== where.tokenHash ||
      state.entry.purpose !== where.purpose
    ) {
      return false;
    }
    return !where.expiresAt?.gt || state.entry.expiresAt > where.expiresAt.gt;
  }

  const tx = {
    emailVerificationToken: {
      deleteMany: async ({ where }) => {
        if (!matchesEntry(where)) return { count: 0 };
        state.entry = null;
        return { count: 1 };
      }
    },
    user: {
      updateMany: async ({ where, data }) => {
        if (
          state.user.id !== where.id ||
          state.user.isActive !== where.isActive ||
          state.user.emailVerifiedAt !== where.emailVerifiedAt
        ) {
          return { count: 0 };
        }
        Object.assign(state.user, data);
        return { count: 1 };
      },
      findUnique: async ({ where }) =>
        state.user.id === where.id ? { ...state.user } : null
    }
  };

  const db = {
    emailVerificationToken: {
      findUnique: async ({ where }) =>
        state.entry?.tokenHash === where.tokenHash ? { ...state.entry } : null,
      deleteMany: async ({ where }) => {
        if (!matchesEntry(where)) return { count: 0 };
        state.entry = null;
        return { count: 1 };
      }
    },
    $transaction: operation => operation(tx)
  };

  let issuedSessions = 0;
  const handler = createEmailVerificationHandler({
    db,
    hashVerificationToken: value => value,
    tokenFor: user => {
      issuedSessions += 1;
      return `session-for-${user.id}`;
    },
    cleanUser: ({ id, name, email, role: userRole }) => ({
      id,
      name,
      email,
      role: userRole
    })
  });

  return { handler, state, getIssuedSessions: () => issuedSessions };
}

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
}

test('email confirmation signs in the student and restores the pending cart', async () => {
  const { handler, state, getIssuedSessions } = createHarness();
  const res = createResponse();

  await handler({ body: { token: verificationToken } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.token, 'session-for-student-1');
  assert.deepEqual(res.body.user, {
    id: 'student-1',
    name: 'Étudiant',
    email: 'student@example.com',
    role: 'STUDENT'
  });
  assert.equal(state.user.emailVerifiedAt instanceof Date, true);
  assert.equal(state.entry, null);
  assert.equal(getIssuedSessions(), 1);

  const sessionStorage = createStorage();
  const cartStorage = createStorage();
  const cart = { 'dish-1': 2 };
  saveCart(cart, cartStorage);
  const auth = persistAuthSession(res.body, sessionStorage);

  assert.equal(auth.user.role, 'STUDENT');
  assert.equal(postLoginTab(auth.user.role, true), 'Panier');
  assert.deepEqual(readCart(cartStorage), cart);
});

test('12-digit email verification code confirms the account without opening a link', async () => {
  const code = '001234567890';
  const { handler, state, getIssuedSessions } = createHarness({ token: code });
  const res = createResponse();

  await handler({ body: { token: code } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.token, 'session-for-student-1');
  assert.equal(state.user.emailVerifiedAt instanceof Date, true);
  assert.equal(state.entry, null);
  assert.equal(getIssuedSessions(), 1);
});

test('email confirmation signs in a professor without requiring a matricule', async () => {
  const { handler, state, getIssuedSessions } = createHarness({ role: 'PROFESSOR' });
  const res = createResponse();
  await handler({ body: { token: verificationToken } }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.token, 'session-for-student-1');
  assert.equal(res.body.user.role, 'PROFESSOR');
  assert.equal(state.user.emailVerifiedAt instanceof Date, true);
  assert.equal(getIssuedSessions(), 1);
});

test('an expired or already used confirmation link cannot issue a session', async () => {
  const expired = createHarness({ expiresAt: new Date(Date.now() - 1) });
  const expiredResponse = createResponse();
  await expired.handler({ body: { token: verificationToken } }, expiredResponse);

  assert.equal(expiredResponse.statusCode, 400);
  assert.match(expiredResponse.body.error, /expiré ou déjà utilisé/);
  assert.equal(expired.state.entry, null);
  assert.equal(expired.getIssuedSessions(), 0);

  const used = createHarness();
  await used.handler({ body: { token: verificationToken } }, createResponse());
  const reusedResponse = createResponse();
  await used.handler({ body: { token: verificationToken } }, reusedResponse);

  assert.equal(reusedResponse.statusCode, 400);
  assert.equal(used.getIssuedSessions(), 1);
});

test('confirmation does not consume password-reset tokens or grant staff sessions', async () => {
  const reset = createHarness({ purpose: 'PASSWORD_RESET' });
  const resetResponse = createResponse();
  await reset.handler({ body: { token: verificationToken } }, resetResponse);
  assert.equal(resetResponse.statusCode, 400);
  assert.equal(reset.state.entry.purpose, 'PASSWORD_RESET');

  const staff = createHarness({ role: 'STAFF' });
  const staffResponse = createResponse();
  await staff.handler({ body: { token: verificationToken } }, staffResponse);
  assert.equal(staffResponse.statusCode, 200);
  assert.equal(staffResponse.body.token, undefined);
  assert.equal(staffResponse.body.user, undefined);
  assert.equal(staff.state.user.role, 'STAFF');
  assert.equal(staff.getIssuedSessions(), 0);
});
