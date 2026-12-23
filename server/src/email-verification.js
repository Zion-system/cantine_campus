const invalidLinkMessage = 'Code ou lien de confirmation invalide, expiré ou déjà utilisé.';

export function createEmailVerificationHandler({
  db,
  hashVerificationToken,
  tokenFor,
  cleanUser
}) {
  return async function verifyEmail(req, res) {
    const token = req.body?.token;
    if (typeof token !== 'string' || !(/^[a-f0-9]{64}$/i.test(token) || /^\d{12}$/.test(token))) {
      return res.status(400).json({ error: invalidLinkMessage });
    }

    const entry = await db.emailVerificationToken.findUnique({
      where: { tokenHash: hashVerificationToken(token) }
    });
    if (!entry || entry.purpose !== 'VERIFY_EMAIL') {
      return res.status(400).json({ error: invalidLinkMessage });
    }

    const now = new Date();
    if (entry.expiresAt <= now) {
      await db.emailVerificationToken.deleteMany({
        where: {
          id: entry.id,
          tokenHash: entry.tokenHash,
          purpose: 'VERIFY_EMAIL'
        }
      });
      return res.status(400).json({ error: invalidLinkMessage });
    }

    let user;
    try {
      user = await db.$transaction(async tx => {
        const consumed = await tx.emailVerificationToken.deleteMany({
          where: {
            id: entry.id,
            tokenHash: entry.tokenHash,
            purpose: 'VERIFY_EMAIL',
            expiresAt: { gt: now }
          }
        });
        if (!consumed.count) throw new Error('EMAIL_VERIFICATION_INVALID');

        const verified = await tx.user.updateMany({
          where: {
            id: entry.userId,
            isActive: true,
            emailVerifiedAt: null
          },
          data: { emailVerifiedAt: now }
        });
        if (!verified.count) throw new Error('EMAIL_VERIFICATION_INVALID');

        const verifiedUser = await tx.user.findUnique({
          where: { id: entry.userId }
        });
        if (!verifiedUser) throw new Error('EMAIL_VERIFICATION_INVALID');
        return verifiedUser;
      });
    } catch (error) {
      if (error.message === 'EMAIL_VERIFICATION_INVALID') {
        return res.status(400).json({ error: invalidLinkMessage });
      }
      throw error;
    }

    if (user.role === 'STUDENT' || user.role === 'PROFESSOR') {
      return res.json({
        message: 'Adresse e-mail confirmée. Tu es connecté.',
        token: tokenFor(user),
        user: cleanUser(user)
      });
    }

    return res.json({
      message: 'Adresse e-mail confirmée. Connecte-toi normalement.'
    });
  };
}
