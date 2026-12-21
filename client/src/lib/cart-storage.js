const CART_KEY = 'chez-mr-raoul-cart';

export function readCart(storage) {
  try {
    const target = storage || globalThis.localStorage;
    const saved = JSON.parse(target.getItem(CART_KEY) || '{}');
    return Object.fromEntries(
      Object.entries(saved).filter(
        ([id, quantity]) =>
          typeof id === 'string' &&
          Number.isInteger(quantity) &&
          quantity > 0 &&
          quantity <= 20
      )
    );
  } catch {
    return {};
  }
}

export function saveCart(cart, storage) {
  try {
    const target = storage || globalThis.localStorage;
    if (Object.keys(cart).length) {
      target.setItem(CART_KEY, JSON.stringify(cart));
    } else {
      target.removeItem(CART_KEY);
    }
  } catch (error) {
    console.warn('Impossible de conserver le panier sur cet appareil.', error);
  }
}
