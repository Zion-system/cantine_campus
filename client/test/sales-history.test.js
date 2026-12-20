import test from 'node:test';
import assert from 'node:assert/strict';
import {
  categoryLabel,
  DEFAULT_DISH_CATEGORIES
} from '../src/lib/format.js';
import {
  brazzavilleDateKey,
  salesHistoryQuery
} from '../src/lib/sales-history.js';

test('exposes all required base dish categories without relabeling them', () => {
  assert.deepEqual(DEFAULT_DISH_CATEGORIES, [
    'Plats',
    'Pains garnis',
    'Boissons',
    'Biscuits & sucreries',
    'Chips & snacks salés',
    'Autres'
  ]);
  assert.equal(categoryLabel('Plats'), 'Plats');
});

test('uses the Brazzaville calendar date rather than the UTC date', () => {
  assert.equal(
    brazzavilleDateKey(new Date('2026-12-19T23:30:00.000Z')),
    '2026-12-20'
  );
});

test('includes custom ranges and pagination in history requests', () => {
  const query = new URLSearchParams(
    salesHistoryQuery({
      period: 'custom',
      from: '2026-12-01',
      to: '2026-12-07',
      comparePeriod: 'custom',
      compareFrom: '2026-11-24',
      compareTo: '2026-11-30',
      page: 2
    })
  );

  assert.equal(query.get('period'), 'custom');
  assert.equal(query.get('from'), '2026-12-01');
  assert.equal(query.get('to'), '2026-12-07');
  assert.equal(query.get('compareFrom'), '2026-11-24');
  assert.equal(query.get('compareTo'), '2026-11-30');
  assert.equal(query.get('page'), '2');
});
