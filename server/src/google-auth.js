const allowedProfiles = new Set(['STUDENT', 'PROFESSOR']);
const allowedGoogleRoles = new Set(['STUDENT', 'PROFESSOR']);
const unavailableMessage = 'Connexion Google momentanément indisponible.';

export function createGoogleAuthHandler({ db, googleClient, clientId, bcrypt, randomSecret, tokenFor, cleanUser }) {
  return async function googleAuth(req, res) {
    if (!clientId || !googleClient) {
      return res.status(503).json({ error: 'La connexion Google n’est pas encore configurée.' });
    }

    const credential = req.body?.credential;
    const requestedProfile = req.body?.profileType ?? 'STUDENT';
    const allowSignup = req.body?.allowSignup === true;
    if (typeof credential !== 'string' || credential.length > 8192 || !allowedProfiles.has(requestedProfile)) {
      return res.status(400).json({ error: 'Informations de connexion Google invalides.' });
    }

    let claims;
    try {
      const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId });
      claims = ticket.getPayload();
    } catch {
      return res.status(401).json({ error: 'La vérification Google a échoué. Réessaie.' });
    }

    if (
      !claims || typeof claims.sub !== 'string' || claims.sub.length > 255 ||
      typeof claims.email !== 'string' || claims.email_verified !== true
    ) {
      return res.status(401).json({ error: 'Google doit confirmer une adresse e-mail valide.' });
    }

    const email = claims.email.trim().toLowerCase();
    const name = typeof claims.name === 'string' && claims.name.trim()
      ? claims.name.trim().slice(0, 100)
      : email.split('@')[0].slice(0, 100);
    const now = new Date();

    try {
      let user = await db.user.findUnique({ where: { googleSub: claims.sub } });
      if (user) {
        if (!allowedGoogleRoles.has(user.role)) {
          return res.status(403).json({ error: 'La connexion Google est réservée aux profils étudiants et professeurs.' });
        }
        if (!user.isActive) return res.status(403).json({ error: 'Compte désactivé. Contacte le responsable de la cantine.' });
      } else {
        const emailUser = await db.user.findUnique({ where: { email } });
        if (emailUser) {
          if (!allowedGoogleRoles.has(emailUser.role)) {
            return res.status(409).json({ error: 'Cette adresse est déjà utilisée par un profil qui ne peut pas être lié à Google.' });
          }
          if (!emailUser.isActive) return res.status(403).json({ error: 'Compte désactivé. Contacte le responsable de la cantine.' });
          if (emailUser.googleSub && emailUser.googleSub !== claims.sub) {
            return res.status(409).json({ error: 'Ce compte est déjà lié à une autre identité Google.' });
          }
          user = await db.user.update({
            where: { id: emailUser.id },
            data: {
              googleSub: claims.sub,
              emailVerifiedAt: emailUser.emailVerifiedAt || now,
              ...(emailUser.role === 'PROFESSOR' ? { studentVerificationStatus: 'VERIFIED' } : {})
            }
          });
          await db.emailVerificationToken.deleteMany({ where: { userId: user.id, purpose: 'VERIFY_EMAIL' } });
        } else {
          if (!allowSignup) {
            return res.status(404).json({ error: 'Aucun compte n’utilise cette adresse. Choisis « Créer un compte » pour t’inscrire avec Google.' });
          }
          user = await db.user.create({
            data: {
              name,
              email,
              role: requestedProfile,
              googleSub: claims.sub,
              passwordHash: await bcrypt.hash(randomSecret(), 12),
              emailVerifiedAt: now,
              ...(requestedProfile === 'PROFESSOR' ? { studentVerificationStatus: 'VERIFIED' } : {})
            }
          });
        }
      }

      return res.json({ token: tokenFor(user), user: cleanUser(user) });
    } catch (error) {
      if (error?.code === 'P2002') {
        return res.status(409).json({ error: 'Cette identité Google ou cette adresse e-mail est déjà associée à un autre compte.' });
      }
      return res.status(500).json({ error: unavailableMessage });
    }
  };
}
