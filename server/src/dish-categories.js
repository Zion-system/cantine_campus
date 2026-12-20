export const DEFAULT_DISH_CATEGORIES = [
  'Plats',
  'Pains garnis',
  'Boissons',
  'Biscuits & sucreries',
  'Chips & snacks salés',
  'Autres'
];

export function normalizeDishCategoryName(name) {
  return name.trim().normalize('NFC').toLocaleLowerCase('fr');
}

export function isDefaultDishCategory(name) {
  const normalizedName = normalizeDishCategoryName(name);
  return DEFAULT_DISH_CATEGORIES.some(
    category => normalizeDishCategoryName(category) === normalizedName
  );
}

export function listDishCategories(savedCategories, existingDishes) {
  const names = new Map();
  for (const name of [
    ...savedCategories.map(category => category.name),
    ...existingDishes.map(dish => dish.category)
  ]) {
    if (typeof name !== 'string' || !name.trim()) continue;
    const normalizedName = normalizeDishCategoryName(name);
    const canonicalName = DEFAULT_DISH_CATEGORIES.find(
      category => normalizeDishCategoryName(category) === normalizedName
    ) || name.trim();
    if (!names.has(normalizedName) || canonicalName !== name) {
      names.set(normalizedName, canonicalName);
    }
  }
  return [...names.values()].sort((left, right) => {
    const leftDefaultIndex = DEFAULT_DISH_CATEGORIES.indexOf(left);
    const rightDefaultIndex = DEFAULT_DISH_CATEGORIES.indexOf(right);
    if (leftDefaultIndex !== -1 || rightDefaultIndex !== -1) {
      if (leftDefaultIndex === -1) return 1;
      if (rightDefaultIndex === -1) return -1;
      return leftDefaultIndex - rightDefaultIndex;
    }
    return left.localeCompare(right, 'fr');
  });
}
