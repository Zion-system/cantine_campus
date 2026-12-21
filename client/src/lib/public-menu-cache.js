const CACHE_KEY = 'chez-mr-raoul-public-menu';

export function readPublicMenuCache(storage) {
  try {
    const target = storage || globalThis.localStorage;
    const raw = target.getItem(CACHE_KEY);
    if (!raw) return null;

    const cached = JSON.parse(raw);
    if (!Array.isArray(cached.dishes) || !Number.isFinite(Date.parse(cached.updatedAt))) {
      return null;
    }

    return {
      dishes: cached.dishes.filter(dish => dish?.published === true && dish?.available === true),
      updatedAt: cached.updatedAt
    };
  } catch {
    return null;
  }
}

export function savePublicMenuCache(dishes, storage, now = new Date()) {
  try {
    const target = storage || globalThis.localStorage;
    const cached = {
      dishes: dishes.filter(dish => dish?.published === true && dish?.available === true),
      updatedAt: now.toISOString()
    };
    target.setItem(CACHE_KEY, JSON.stringify(cached));
    return cached;
  } catch (error) {
    console.warn('Impossible de conserver le menu public sur cet appareil.', error);
    return null;
  }
}
