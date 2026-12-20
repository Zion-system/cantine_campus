import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateSalesItems,
  compareSalesTotals,
  salesPeriodRange
} from '../src/sales-history.js';

const now = new Date('2026-12-20T12:00:00.000Z');

test('resolves day, week, and month periods at Brazzaville midnight', () => {
  const today = salesPeriodRange('today', null, null, now);
  assert.equal(today.from, '2026-12-20');
  assert.equal(today.gte.toISOString(), '2026-12-19T23:00:00.000Z');
  assert.equal(today.lt.toISOString(), '2026-12-20T23:00:00.000Z');

  const yesterday = salesPeriodRange('yesterday', null, null, now);
  assert.equal(yesterday.from, '2026-12-19');
  assert.equal(yesterday.lt.toISOString(), '2026-12-19T23:00:00.000Z');

  const week = salesPeriodRange('week', null, null, now);
  assert.equal(week.from, '2026-12-14');
  assert.equal(week.to, '2026-12-20');

  const month = salesPeriodRange('month', null, null, now);
  assert.equal(month.from, '2026-12-01');
  assert.equal(month.to, '2026-12-20');
});

test('validates custom inclusive date ranges', () => {
  const range = salesPeriodRange('custom', '2026-12-02', '2026-12-03', now);
  assert.equal(range.gte.toISOString(), '2026-12-01T23:00:00.000Z');
  assert.equal(range.lt.toISOString(), '2026-12-03T23:00:00.000Z');
  assert.throws(
    () => salesPeriodRange('custom', '2026-02-30', '2026-03-01', now),
    /INVALID_SALES_PERIOD/
  );
  assert.throws(
    () => salesPeriodRange('custom', '2026-12-04', '2026-12-03', now),
    /INVALID_SALES_PERIOD/
  );
});

test('avoids percentage division by zero for an empty comparison period', () => {
  assert.deepEqual(compareSalesTotals(500, 0), {
    total: 500,
    comparisonTotal: 0,
    difference: 500,
    percentage: null
  });
  assert.equal(compareSalesTotals(300, 200).percentage, 50);
});

test('aggregates quantities and line revenue accurately across price changes', () => {
  const result = aggregateSalesItems([
    {
      dishId: 'sandwich',
      quantity: 2,
      unitPrice: 500,
      dishNameAtSale: 'Sandwich',
      categoryAtSale: 'Pains garnis',
      dish: { name: 'Sandwich renommé', category: 'Autres' }
    },
    {
      dishId: 'sandwich',
      quantity: 1,
      unitPrice: 600,
      dishNameAtSale: 'Sandwich',
      categoryAtSale: 'Pains garnis',
      dish: { name: 'Sandwich', category: 'Pains garnis' }
    },
    {
      dishId: 'juice',
      quantity: 3,
      unitPrice: 200,
      dish: { name: 'Jus', category: 'Boissons' }
    }
  ]);

  assert.deepEqual(result.products, [
    {
      dishId: 'sandwich',
      name: 'Sandwich',
      category: 'Pains garnis',
      quantity: 3,
      revenue: 1600
    },
    {
      dishId: 'juice',
      name: 'Jus',
      category: 'Boissons',
      quantity: 3,
      revenue: 600
    }
  ]);
  assert.deepEqual(result.categories, [
    { category: 'Pains garnis', quantity: 3, revenue: 1600 },
    { category: 'Boissons', quantity: 3, revenue: 600 }
  ]);
});
