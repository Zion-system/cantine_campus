export function checkoutAction({ online, role }) {
  if (!online) return 'offline';
  if (!role) return 'authenticate';
  if (!['STUDENT', 'PROFESSOR'].includes(role)) return 'forbidden';
  return 'submit';
}

export function postLoginTab(role, checkoutPending) {
  return ['STUDENT', 'PROFESSOR'].includes(role) && checkoutPending ? 'Panier' : 'Menu';
}
