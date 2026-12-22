import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const emailArg = process.argv.find(value => value.startsWith('--email='));
const email = emailArg?.slice('--email='.length).trim().toLowerCase();
const confirmed = process.argv.includes('--confirm-existing-verified-account');
if (!email || !confirmed) {
  console.error('Usage: node scripts/promote-admin.js --email=YOUR_VERIFIED_EMAIL --confirm-existing-verified-account');
  process.exit(2);
}

const db = new PrismaClient();
try {
  await db.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7619042026)`;
    const existingAdmins = await tx.user.count({ where: { role: 'ADMIN' } });
    if (existingAdmins > 0) throw new Error('Un compte administrateur existe déjà; cette initialisation est à usage unique.');
    const user = await tx.user.findUnique({ where: { email }, select: { id: true, role: true, isActive: true, emailVerifiedAt: true } });
    if (!user || !user.isActive || !user.emailVerifiedAt) throw new Error('Le compte doit exister, être actif et avoir une adresse e-mail confirmée.');
    if (user.role !== 'STUDENT') throw new Error('Seul un compte étudiant existant peut être promu lors de cette initialisation unique.');
    await tx.user.update({ where: { id: user.id }, data: { role: 'ADMIN', studentVerificationStatus: 'VERIFIED', tokenVersion: { increment: 1 } } });
  }, { isolationLevel: 'Serializable' });
  console.log('Rôle administrateur attribué au compte vérifié. Reconnecte-toi pour renouveler la session.');
} catch (error) {
  console.error(`Initialisation admin échouée : ${error.message}`);
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
