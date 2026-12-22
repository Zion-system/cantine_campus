const allowedRoles = new Set(['STUDENT', 'PROFESSOR', 'STAFF', 'MANAGER', 'ADMIN']);

export function persistAuthSession(data, storage) {
  if (
    typeof data?.token !== 'string' ||
    !data.token ||
    !data.user?.role
  ) {
    throw new Error('La réponse de connexion est incomplète. Réessaie.');
  }
  if (!allowedRoles.has(data.user.role)) {
    throw new Error(
      'Ce compte n’a pas de profil autorisé. Contacte le responsable de la cantine.'
    );
  }

  const session = { token: data.token, user: data.user };
  storage.setItem('cantine-auth', JSON.stringify(session));
  return session;
}
