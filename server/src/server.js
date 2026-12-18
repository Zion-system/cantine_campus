import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import webpush from 'web-push';
import { PrismaClient } from '@prisma/client';
import cron from 'node-cron';

const app = express();
const db = new PrismaClient();
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 32) console.warn('WARNING: configure un secret JWT_SECRET d’au moins 32 caractères.');
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.org', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
}
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({ origin: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(x => x.trim()), credentials: true }));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
const fail = (res, status, error) => res.status(status).json({ error });
const tokenFor = user => jwt.sign({ sub: user.id, role: user.role }, JWT_SECRET, { expiresIn: '8h', issuer: 'cantine-campus' });
function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return fail(res, 401, 'Authentification requise.');
  try { req.auth = jwt.verify(token, JWT_SECRET, { issuer: 'cantine-campus' }); next(); }
  catch { return fail(res, 401, 'Session invalide ou expirée.'); }
}
const roles = (...allowed) => (req, res, next) => allowed.includes(req.auth?.role) ? next() : fail(res, 403, 'Accès interdit.');
const cleanUser = ({ id, name, email, role }) => ({ id, name, email, role });
const validText = (v, max = 100) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;

app.get('/api/health', async (_req, res) => {
  try { await db.$queryRaw`SELECT 1`; res.json({ ok: true }); }
  catch { fail(res, 503, 'Base de données indisponible.'); }
});
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!validText(email, 254) || typeof password !== 'string') return fail(res, 400, 'Identifiants invalides.');
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return fail(res, 401, 'Identifiants incorrects.');
  res.json({ token: tokenFor(user), user: cleanUser(user) });
});
// Inscription publique uniquement étudiant; comptes personnel/gérant provisionnés par un administrateur.
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!validText(name, 100) || !validText(email, 254) || typeof password !== 'string' || password.length < 12) return fail(res, 400, 'Nom, courriel et mot de passe (12 caractères minimum) requis.');
  try {
    const user = await db.user.create({ data: { name: name.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12), role: 'STUDENT' } });
    res.status(201).json({ token: tokenFor(user), user: cleanUser(user) });
  } catch (e) { if (e.code === 'P2002') return fail(res, 409, 'Un compte utilise déjà ce courriel.'); throw e; }
});
app.get('/api/me', auth, async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.auth.sub } });
  if (!user) return fail(res, 401, 'Compte introuvable.'); res.json(cleanUser(user));
});
app.get('/api/dishes', async (_req, res) => res.json(await db.dish.findMany({ where: { published: true }, orderBy: { name: 'asc' } })));
app.post('/api/dishes', auth, roles('MANAGER'), async (req, res) => {
  const { name, description = '', category, price } = req.body || {};
  if (!validText(name, 120) || !validText(category, 40) || !Number.isSafeInteger(price) || price < 100) return fail(res, 400, 'Données du plat invalides.');
  res.status(201).json(await db.dish.create({ data: { name: name.trim(), description: String(description).slice(0, 500), category, price } }));
});
app.patch('/api/dishes/:id', auth, roles('MANAGER'), async (req, res) => {
  const { name, description, category, price, published } = req.body || {}; const data = {};
  if (name !== undefined) { if (!validText(name, 120)) return fail(res, 400, 'Nom invalide.'); data.name = name.trim(); }
  if (description !== undefined) data.description = String(description).slice(0, 500);
  if (category !== undefined) { if (!validText(category, 40)) return fail(res, 400, 'Catégorie invalide.'); data.category = category; }
  if (price !== undefined) { if (!Number.isSafeInteger(price) || price < 100) return fail(res, 400, 'Prix invalide.'); data.price = price; }
  if (published !== undefined) { if (typeof published !== 'boolean') return fail(res, 400, 'État de publication invalide.'); data.published = published; }
  try { res.json(await db.dish.update({ where: { id: req.params.id }, data })); } catch { fail(res, 404, 'Plat introuvable.'); }
});
app.get('/api/orders', auth, async (req, res) => {
  const where = req.auth.role === 'STUDENT' ? { studentId: req.auth.sub } : {};
  res.json(await db.order.findMany({ where, include: { items: { include: { dish: true } }, student: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }));
});
app.post('/api/orders', auth, roles('STUDENT'), async (req, res) => {
  const { items, studentName } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length > 30 || !validText(studentName, 100)) return fail(res, 400, 'Commande invalide.');
  const normalized = new Map();
  for (const item of items) {
    if (!item || typeof item.dishId !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return fail(res, 400, 'Quantité invalide.');
    normalized.set(item.dishId, (normalized.get(item.dishId) || 0) + item.quantity);
  }
  try {
    const result = await db.$transaction(async tx => {
      const dishes = await tx.dish.findMany({ where: { id: { in: [...normalized.keys()] }, published: true } });
      if (dishes.length !== normalized.size) throw new Error('DISH_UNAVAILABLE');
      const total = dishes.reduce((sum, d) => sum + d.price * normalized.get(d.id), 0);
      return tx.order.create({ data: { studentId: req.auth.sub, studentName: studentName.trim(), total, items: { create: dishes.map(d => ({ dishId: d.id, quantity: normalized.get(d.id), unitPrice: d.price })) } }, include: { items: { include: { dish: true } } } });
    });
    res.status(201).json(result);
  } catch (e) { if (e.message === 'DISH_UNAVAILABLE') return fail(res, 409, 'Un plat du panier est indisponible.'); throw e; }
});
app.patch('/api/orders/:id/status', auth, roles('STAFF', 'MANAGER'), async (req, res) => {
  const { status } = req.body || {}; const transitions = { PENDING: ['PREPARING'], PREPARING: ['READY'], READY: ['PAID'] };
  if (!['PREPARING', 'READY', 'PAID'].includes(status)) return fail(res, 400, 'Statut non autorisé.');
  try {
    const updated = await db.$transaction(async tx => {
      const o = await tx.order.findUnique({ where: { id: req.params.id } });
      if (!o || !transitions[o.status]?.includes(status)) throw new Error('TRANSITION_INVALID');
      const now = new Date();
      const changed = await tx.order.update({ where: { id: o.id }, data: { status, ...(status === 'READY' ? { readyAt: now, expiresAt: new Date(now.getTime() + 30 * 60_000) } : {}), ...(status === 'PAID' ? { paidAt: now, expiresAt: null } : {}) }, include: { items: { include: { dish: true } } } });
      if (status === 'PAID') await tx.sale.create({ data: { orderId: o.id, amount: o.total, cashierId: req.auth.sub } });
      return changed;
    });
    if (status === 'READY' && process.env.VAPID_PUBLIC_KEY) sendPush(req.params.id).catch(err => console.error('Push error:', err.message));
    res.json(updated);
  } catch (e) { if (e.message === 'TRANSITION_INVALID') return fail(res, 409, 'Cette transition de statut est impossible.'); if (e.code === 'P2002') return fail(res, 409, 'Paiement déjà enregistré.'); throw e; }
});
app.get('/api/manager/summary', auth, roles('MANAGER'), async (_req, res) => {
  const [sales, grouped, products, recent] = await Promise.all([
    db.sale.aggregate({ _sum: { amount: true }, _count: { _all: true }, where: { paidAt: { gte: new Date(new Date().setHours(0,0,0,0)) } } }),
    db.order.groupBy({ by: ['status'], _count: { _all: true } }),
    db.orderItem.groupBy({ by: ['dishId'], _sum: { quantity: true, unitPrice: true }, where: { order: { status: 'PAID' } } }),
    db.sale.findMany({ include: { order: { include: { items: { include: { dish: true } } } } }, orderBy: { paidAt: 'desc' }, take: 100 })
  ]);
  res.json({ todaySales: sales._sum.amount || 0, paidOrders: sales._count._all, statuses: grouped, productSales: products, recentSales: recent });
});
app.post('/api/push/subscribe', auth, async (req, res) => {
  const s = req.body?.subscription;
  if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth || !process.env.VAPID_PUBLIC_KEY) return fail(res, 400, 'Abonnement Push invalide ou VAPID non configuré.');
  await db.pushSubscription.upsert({ where: { endpoint: s.endpoint }, create: { userId: req.auth.sub, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth }, update: { userId: req.auth.sub, p256dh: s.keys.p256dh, auth: s.keys.auth } }); res.status(201).json({ ok: true });
});
async function sendPush(orderId) {
  const o = await db.order.findUnique({ where: { id: orderId }, include: { student: { include: { pushSubscriptions: true } } } }); if (!o) return;
  const payload = JSON.stringify({ title: 'Votre commande est prête', body: `La commande #${o.number} est prête. Vous avez 30 minutes pour la retirer.`, url: '/?view=orders' });
  await Promise.all(o.student.pushSubscriptions.map(async sub => { try { await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload); } catch (e) { if (e.statusCode === 404 || e.statusCode === 410) await db.pushSubscription.delete({ where: { endpoint: sub.endpoint } }); else console.error(e.message); } }));
}
// Tâche récurrente idempotente : seule la base décide de l’expiration.
cron.schedule('* * * * *', async () => { try { await db.order.updateMany({ where: { status: 'READY', expiresAt: { lte: new Date() } }, data: { status: 'CANCELLED', expiresAt: null } }); } catch (e) { console.error('Expiration des commandes impossible:', e.message); } });
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Erreur interne.' }); });
const port = Number(process.env.PORT || 4000);app.listen(port, '0.0.0.0', () => console.log(`API Cantine Campus sur le port ${port}`));
process.on('SIGTERM', async () => { await db.$disconnect(); process.exit(0); });
