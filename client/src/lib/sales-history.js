export function brazzavilleDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Brazzaville',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function salesHistoryQuery({
  period,
  from,
  to,
  comparePeriod,
  compareFrom,
  compareTo,
  page
}) {
  const params = new URLSearchParams({
    period,
    comparePeriod,
    page: String(page)
  });
  if (period === 'custom') {
    params.set('from', from);
    params.set('to', to);
  }
  if (comparePeriod === 'custom') {
    params.set('compareFrom', compareFrom);
    params.set('compareTo', compareTo);
  }
  return params.toString();
}
