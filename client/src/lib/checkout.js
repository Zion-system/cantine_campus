export function checkoutAction({ online, role }) {
  if (!online) return 'offline';
  if (!role) return 'authenticate';
  if (role !== 'STUDENT') return 'forbidden';
  return 'submit';
}

export function postLoginTab(role, checkoutPending) {
  return role === 'STUDENT' && checkoutPending ? 'Panier' : 'Menu';
}
