export const MAX_DISH_IMAGE_BYTES = 5 * 1024 * 1024;
export const DISH_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const VAPID_PUBLIC_KEY =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_VAPID_PUBLIC_KEY) ||
  '';

export const ROLE_LABEL = {
  STUDENT: 'Étudiant',
  STAFF: 'Personnel',
  MANAGER: 'Gérant'
};

export const STATUS_LABEL = {
  PENDING: 'En attente',
  PREPARING: 'En préparation',
  READY: 'Prête',
  PAID: 'Récupérée et payée',
  CANCELLED: 'Annulée'
};

export const NEXT_ORDER_STATUS = {
  'En attente': 'PREPARING',
  'En préparation': 'READY',
  Prête: 'PAID'
};

export const DEFAULT_DISH_CATEGORIES = [
  'Plats',
  'Pains garnis',
  'Boissons',
  'Biscuits & sucreries',
  'Chips & snacks salés',
  'Autres'
];

export function vapidBytes(value) {
  const pad = '='.repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map(c => c.charCodeAt(0)));
}

export function money(n) {
  const rounded = Math.round(Number(n || 0));
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  return `${formatted}\u00A0FCFA`;
}

export function formatClockTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString('fr-FR', {
    timeZone: 'Africa/Brazzaville',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('fr-FR', {
    timeZone: 'Africa/Brazzaville',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function formatCountdown(seconds) {
  const n = Math.max(0, Number(seconds || 0));
  return `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
}

export function categoryLabel(category) {
  return category || 'Autres';
}

export function getDishCategories(dishes = []) {
  const ordered = [];
  const seen = new Set();
  for (const cat of DEFAULT_DISH_CATEGORIES) {
    if (dishes.some(d => (d.cat || d.category) === cat)) {
      seen.add(cat);
      ordered.push(cat);
    }
  }
  for (const d of dishes) {
    const cat = d.cat || d.category;
    if (cat && !seen.has(cat)) {
      seen.add(cat);
      ordered.push(cat);
    }
  }
  return ['Tous', ...ordered];
}

export function normalizedDish(d) {
  return {
    ...d,
    cat: d.category,
    desc: d.description || ''
  };
}

export function normalizedOrder(o) {
  return {
    ...o,
    displayId: `C-${String(o.number).padStart(3, '0')}`,
    student: o.studentName || o.student?.name || '',
    status: STATUS_LABEL[o.status] || o.status,
    time: formatClockTime(o.createdAt),
    remaining: o.expiresAt
      ? Math.max(0, Math.floor((new Date(o.expiresAt) - Date.now()) / 1000))
      : null,
    items: (o.items || []).map(i => [i.dishId, i.quantity])
  };
}

export function orderItemsSummary(order, products = []) {
  return (order.items || [])
    .map(i => {
      const qty = Array.isArray(i) ? i[1] : i.quantity;
      const dish = Array.isArray(i)
        ? products.find(p => p.id === i[0])
        : i.dish;
      return `${qty}× ${dish?.name || 'Plat'}`;
    })
    .join(' · ');
}
