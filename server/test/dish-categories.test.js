import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_DISH_CATEGORIES,
  isDefaultDishCategory,
  listDishCategories,
  normalizeDishCategoryName
} from '../src/dish-categories.js';

test('migration persists all base categories as independent rows', () => {
  const migration = readFileSync(
    new URL(
      '../prisma/migrations/20261220150000_dish_categories/migration.sql',
      import.meta.url
    ),
    'utf8'
  );
  const insert = migration.match(
    /INSERT INTO "DishCategory"[\s\S]*?VALUES([\s\S]*?)ON CONFLICT/
  );
  assert.ok(insert, 'expected base categories to be inserted into DishCategory');

  const insertedRows = [
    ...insert[1].matchAll(/\('([^']+)',\s*'([^']+)',\s*'([^']+)'\)/g)
  ].map(match => ({
    id: match[1],
    name: match[2],
    normalizedName: match[3]
  }));
  assert.deepEqual(
    insertedRows.map(category => category.name),
    DEFAULT_DISH_CATEGORIES
  );
  assert.ok(insertedRows.every(category =>
    category.normalizedName === normalizeDishCategoryName(category.name)
  ));
  assert.match(
    migration,
    /CREATE UNIQUE INDEX "DishCategory_normalizedName_key" ON "DishCategory"\("normalizedName"\)/
  );
  assert.match(migration, /ALTER TABLE "DishCategory" ENABLE ROW LEVEL SECURITY/);
  assert.match(
    migration,
    /REVOKE ALL PRIVILEGES ON TABLE "DishCategory"\s+FROM PUBLIC, anon, authenticated, service_role/
  );
});

test('normalizes names and recognizes default categories without case sensitivity', () => {
  assert.equal(normalizeDishCategoryName('  DESSERTS  '), 'desserts');
  assert.equal(
    normalizeDishCategoryName('Pains garnis'),
    normalizeDishCategoryName('PAINS GARNIS')
  );
  assert.equal(isDefaultDishCategory('pLAtS'), true);
  assert.equal(isDefaultDishCategory('Desserts'), false);
});

test('returns saved categories even when no dishes use them', () => {
  assert.deepEqual(
    listDishCategories(
      [
        { name: 'Desserts' },
        { name: 'Plats' },
        { name: 'Pains garnis' }
      ],
      []
    ),
    ['Plats', 'Pains garnis', 'Desserts']
  );
});

test('deduplicates stored and legacy category names regardless of case', () => {
  assert.deepEqual(
    listDishCategories(
      [{ name: 'Desserts' }, { name: 'desserts' }, { name: 'plats' }],
      [{ category: 'DESSERTS' }, { category: 'PLATS' }]
    ),
    ['Plats', 'Desserts']
  );
});

test('keeps legacy dish categories visible alongside saved categories', () => {
  assert.deepEqual(
    listDishCategories(
      [{ name: 'Desserts' }],
      [{ category: 'Sandwichs' }, { category: 'Plats' }]
    ),
    ['Plats', 'Desserts', 'Sandwichs']
  );
});
