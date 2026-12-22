const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = 'Africa/Brazzaville';

function dateKeyInBrazzaville(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function parseDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('INVALID_SALES_PERIOD');
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error('INVALID_SALES_PERIOD');
  }
  return date;
}

function shiftDateKey(value, days) {
  const date = parseDateKey(value);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function localDateStart(value) {
  return new Date(parseDateKey(value).getTime() - 60 * 60 * 1000);
}

export function salesPeriodRange(period, from, to, now = new Date()) {
  const today = dateKeyInBrazzaville(now);
  let start;
  let end;

  if (period === 'today') {
    start = today;
    end = today;
  } else if (period === 'yesterday') {
    start = shiftDateKey(today, -1);
    end = start;
  } else if (period === 'week') {
    const weekday = parseDateKey(today).getUTCDay();
    start = shiftDateKey(today, -((weekday + 6) % 7));
    end = today;
  } else if (period === 'month') {
    start = `${today.slice(0, 7)}-01`;
    end = today;
  } else if (period === 'last30') {
    start = shiftDateKey(today, -29);
    end = today;
  } else if (period === 'custom') {
    start = from;
    end = to;
  } else {
    throw new Error('INVALID_SALES_PERIOD');
  }

  const startDate = parseDateKey(start);
  const endDate = parseDateKey(end);
  if (startDate > endDate) throw new Error('INVALID_SALES_PERIOD');

  return {
    from: start,
    to: end,
    gte: localDateStart(start),
    lt: localDateStart(shiftDateKey(end, 1))
  };
}

export function compareSalesTotals(current, comparison) {
  const difference = current - comparison;
  return {
    total: current,
    comparisonTotal: comparison,
    difference,
    percentage: comparison === 0 ? null : (difference / comparison) * 100
  };
}

export function aggregateSalesItems(items) {
  const products = new Map();
  const categories = new Map();

  for (const item of items) {
    const name = item.dishNameAtSale || item.dish?.name || 'Plat retiré';
    const category = item.categoryAtSale || item.dish?.category || 'Autres';
    const revenue = item.quantity * item.unitPrice;
    const productKey = item.dishId;
    const product = products.get(productKey) || {
      dishId: productKey,
      name,
      category,
      quantity: 0,
      revenue: 0
    };
    product.quantity += item.quantity;
    product.revenue += revenue;
    products.set(productKey, product);

    const categoryTotals = categories.get(category) || {
      category,
      quantity: 0,
      revenue: 0
    };
    categoryTotals.quantity += item.quantity;
    categoryTotals.revenue += revenue;
    categories.set(category, categoryTotals);
  }

  return {
    products: [...products.values()].sort((left, right) =>
      right.revenue - left.revenue || left.name.localeCompare(right.name, 'fr')
    ),
    categories: [...categories.values()].sort((left, right) =>
      right.revenue - left.revenue || left.category.localeCompare(right.category, 'fr')
    )
  };
}
