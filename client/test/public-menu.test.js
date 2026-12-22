import test from 'node:test';
import assert from 'node:assert/strict';
import { checkoutAction, postLoginTab } from '../src/lib/checkout.js';
import { readCart, saveCart } from '../src/lib/cart-storage.js';
import { persistAuthSession } from '../src/lib/auth-session.js';
import {
  readPublicMenuCache,
  savePublicMenuCache
} from '../src/lib/public-menu-cache.js';

function createStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) || null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key)
  };
}

test('public menu cache retains only published, available dishes and its update time', () => {
  const storage = createStorage();
  const now = new Date('2026-12-21T14:00:00.000Z');
  const dishes = [
    { id: 'public', published: true, available: true },
    { id: 'unpublished', published: false, available: true },
    { id: 'unavailable', published: true, available: false }
  ];

  savePublicMenuCache(dishes, storage, now);

  assert.deepEqual(readPublicMenuCache(storage), {
    dishes: [dishes[0]],
    updatedAt: now.toISOString()
  });
});

test('checkout requires authentication online and refuses to queue offline orders', () => {
  assert.equal(checkoutAction({ online: true, role: null }), 'authenticate');
  assert.equal(checkoutAction({ online: false, role: null }), 'offline');
  assert.equal(checkoutAction({ online: false, role: 'STUDENT' }), 'offline');
  assert.equal(checkoutAction({ online: true, role: 'STUDENT' }), 'submit');
  assert.equal(checkoutAction({ online: true, role: 'STAFF' }), 'forbidden');
  assert.equal(checkoutAction({ online: true, role: 'PROFESSOR' }), 'submit');
  assert.equal(checkoutAction({ online: true, role: 'MANAGER' }), 'forbidden');
});

test('student authentication returns checkout visitors to their preserved cart', () => {
  assert.equal(postLoginTab('STUDENT', true), 'Panier');
  assert.equal(postLoginTab('STUDENT', false), 'Menu');
  assert.equal(postLoginTab('MANAGER', true), 'Menu');
  assert.equal(postLoginTab('PROFESSOR', true), 'Panier');

  const storage = createStorage();
  const cart = { 'dish-1': 2 };
  saveCart(cart, storage);
  assert.deepEqual(readCart(storage), cart);
});

test('email verification session opens the student cart without clearing it', () => {
  const cartStorage = createStorage();
  const sessionStorage = createStorage();
  const cart = { 'dish-1': 2 };
  saveCart(cart, cartStorage);

  const auth = persistAuthSession(
    {
      token: 'short-response-session',
      user: {
        id: 'student-1',
        name: 'Étudiant',
        email: 'student@example.com',
        role: 'STUDENT'
      }
    },
    sessionStorage
  );

  assert.equal(JSON.parse(sessionStorage.getItem('cantine-auth')).token, auth.token);
  assert.equal(postLoginTab(auth.user.role, true), 'Panier');
  assert.deepEqual(readCart(cartStorage), cart);
});

test('auth session persistence accepts a server-issued admin role', () => {
  const storage = createStorage();
  const session = persistAuthSession(
    { token: 'server-issued-admin-session', user: { id: 'admin-1', role: 'ADMIN' } },
    storage
  );
  assert.equal(session.user.role, 'ADMIN');
  assert.equal(JSON.parse(storage.getItem('cantine-auth')).user.role, 'ADMIN');
});

test('auth session persistence accepts the server-issued professor role', () => {
  const session = persistAuthSession(
    { token: 'server-issued-professor-session', user: { id: 'professor-1', role: 'PROFESSOR' } },
    createStorage()
  );
  assert.equal(session.user.role, 'PROFESSOR');
});

test('auth session persistence rejects unrecognized roles', () => {
  assert.throws(
    () =>
      persistAuthSession(
        { token: 'token', user: { role: 'CASHIER' } },
        createStorage()
      ),
    /profil autorisé/
  );
});

test('the public menu API filters dishes and order endpoints remain protected', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(
    new URL('../../server/src/server.js', import.meta.url),
    'utf8'
  );
  const publicMenu = source.match(/app\.get\('\/api\/dishes'[\s\S]*?\n\}\);/);

  assert.ok(publicMenu, 'public dishes route must exist');
  assert.match(publicMenu[0], /published:\s*true,\s*available:\s*true/);
  assert.doesNotMatch(publicMenu[0], /roles?\(/);
  assert.match(source, /app\.get\('\/api\/orders',\s*auth,/);
  assert.match(source, /app\.post\('\/api\/orders',\s*auth,\s*roles\('STUDENT',\s*'PROFESSOR'\)/);
  assert.match(source, /role:\s*profileType,[\s\S]*emailVerifiedAt:\s*null/);
  assert.match(source, /app\.get\('\/api\/manager\/summary',\s*auth,\s*roles\('MANAGER'\)/);
  assert.match(source, /app\.get\('\/api\/staff\/dishes',\s*auth,\s*roles\('STAFF','MANAGER'\)/);
});
