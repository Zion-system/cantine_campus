import { salesPeriodRange, aggregateSalesItems } from '../sales-history.js';

const periodNames = new Set(['today', 'yesterday', 'week', 'month', 'custom']);
const safeUser = user => ({
  id: user.id, name: user.name, email: user.email, role: user.role,
  isActive: user.isActive, matricule: user.matricule,
  studentVerificationStatus: user.studentVerificationStatus,
  matriculeReviewNote: user.matriculeReviewNote,
  createdAt: user.createdAt, lastOrderAt: user.orders?.[0]?.paidAt ?? null
});

function readPeriod(query) {
  const period = periodNames.has(query.period) ? query.period : 'week';
  return salesPeriodRange(period, query.from, query.to);
}

export function createAdminController(db, { bcrypt, randomToken, hashToken, sendPasswordResetEmail, validPassword, isValidEmail } = {}) {
  async function audit(actorId, targetUserId, action, summary) {
    return db.adminAuditLog.create({ data: { actorId, targetUserId, action, summary } });
  }

  return {
    async overview(req, res, next) {
      try {
        const range = readPeriod(req.query);
        const createdWhere = { createdAt: { gte: range.gte, lt: range.lt } };
        const saleWhere = { status: 'PAID', paidAt: { gte: range.gte, lt: range.lt }, sale: { isNot: null } };
        const [totalUsers, roleCounts, createdUsers, pendingMatricules, sales, orders, items, noOrderCount, noOrderUsers] = await Promise.all([
          db.user.count(),
          db.user.groupBy({ by: ['role'], _count: { _all: true } }),
          db.user.findMany({ where: createdWhere, select: { role: true, createdAt: true } }),
          db.user.count({ where: { role: 'STUDENT', studentVerificationStatus: { in: ['PENDING', 'RESUBMITTED'] } } }),
          db.sale.aggregate({ _sum: { amount: true }, _count: { _all: true }, where: { paidAt: { gte: range.gte, lt: range.lt }, order: { status: 'PAID' } } }),
          db.order.count({ where: saleWhere }),
          db.orderItem.findMany({ where: { order: saleWhere }, select: { dishId: true, quantity: true, unitPrice: true, dishNameAtSale: true, categoryAtSale: true, dish: { select: { name: true, category: true } } } }),
          db.user.count({ where: { role: 'STUDENT', isActive: true, orders: { none: { status: 'PAID', paidAt: { gte: range.gte, lt: range.lt }, sale: { isNot: null } } } } }),
          db.user.findMany({ where: { role: 'STUDENT', isActive: true, orders: { none: { status: 'PAID', paidAt: { gte: range.gte, lt: range.lt }, sale: { isNot: null } } } }, select: { id: true, name: true, matricule: true }, orderBy: { createdAt: 'desc' }, take: 5 })
        ]);
        const roles = Object.fromEntries(roleCounts.map(row => [row.role, row._count._all]));
        const byDay = new Map();
        for (const user of createdUsers) {
          const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Brazzaville', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(user.createdAt);
          const dateParts = Object.fromEntries(parts.map(part => [part.type, part.value]));
          const key = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
          const weekday = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Africa/Brazzaville', weekday: 'short' }).format(user.createdAt);
          const row = byDay.get(key) || { date: key, weekday, STUDENT: 0, PROFESSOR: 0, STAFF: 0, MANAGER: 0, ADMIN: 0, total: 0 };
          row[user.role] += 1; row.total += 1; byDay.set(key, row);
        }
        const topProducts = aggregateSalesItems(items).products.slice(0, 10);
        res.json({
          period: { from: range.from, to: range.to },
          accounts: { total: totalUsers, byRole: roles, newCount: createdUsers.length, pendingMatricules },
          accountCreationByDay: [...byDay.values()].sort((a, b) => a.date.localeCompare(b.date)),
          sales: { paidOrders: orders, totalCollected: sales._sum.amount || 0, itemsSold: items.reduce((sum, item) => sum + item.quantity, 0), topProducts },
          studentsWithoutOrders: { count: noOrderCount, preview: noOrderUsers }
        });
      } catch (error) { next(error); }
    },

    async listUsers(req, res, next) {
      try {
        const page = Math.max(1, Math.min(10_000, Number.parseInt(req.query.page, 10) || 1));
        const pageSize = 25;
        const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
        const role = ['STUDENT', 'PROFESSOR', 'STAFF', 'MANAGER', 'ADMIN'].includes(req.query.role) ? req.query.role : undefined;
        const status = ['PENDING', 'RESUBMITTED', 'CORRECTION_REQUIRED', 'VERIFIED', 'DISABLED'].includes(req.query.status) ? req.query.status : undefined;
        const where = {
          ...(role ? { role } : {}),
          ...(status === 'DISABLED' ? { isActive: false } : status ? { role: role || 'STUDENT', studentVerificationStatus: status } : {}),
          ...(search ? { OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { matricule: { contains: search, mode: 'insensitive' } }
          ] } : {})
        };
        const [total, users] = await Promise.all([
          db.user.count({ where }),
          db.user.findMany({ where, select: { id: true, name: true, email: true, role: true, isActive: true, matricule: true, studentVerificationStatus: true, createdAt: true, orders: { where: { status: 'PAID', sale: { isNot: null } }, select: { paidAt: true }, orderBy: { paidAt: 'desc' }, take: 1 } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize })
        ]);
        res.json({ page, pageSize, total, users: users.map(safeUser) });
      } catch (error) { next(error); }
    },

    async verifyStudent(req, res, next) {
      const { decision, reason } = req.body || {};
      if (!['VERIFIED', 'CORRECTION_REQUIRED'].includes(decision)) return res.status(400).json({ error: 'Décision de vérification invalide.' });
      if (decision === 'CORRECTION_REQUIRED' && (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 300)) return res.status(400).json({ error: 'Indique un motif court pour demander une correction.' });
      try {
        const updated = await db.$transaction(async tx => {
          const target = await tx.user.findUnique({ where: { id: req.params.id }, select: { id: true, role: true, name: true, matriculeNormalized: true } });
          if (!target || target.role !== 'STUDENT' || !target.matriculeNormalized) throw Object.assign(new Error('STUDENT_NOT_FOUND'), { code: 'STUDENT_NOT_FOUND' });
          const user = await tx.user.update({ where: { id: target.id }, data: { studentVerificationStatus: decision, matriculeReviewNote: decision === 'CORRECTION_REQUIRED' ? reason.trim() : null } });
          await tx.adminAuditLog.create({ data: { actorId: req.auth.sub, targetUserId: target.id, action: decision === 'VERIFIED' ? 'MATRICULE_CONFIRMED' : 'MATRICULE_CORRECTION_REQUESTED', summary: decision === 'VERIFIED' ? 'Matricule confirmé par l’administrateur.' : 'Correction de matricule demandée par l’administrateur.' } });
          return user;
        });
        res.json({ id: updated.id, studentVerificationStatus: updated.studentVerificationStatus });
      } catch (error) {
        if (error.code === 'STUDENT_NOT_FOUND') return res.status(404).json({ error: 'Demande étudiant introuvable.' });
        if (error.code === 'P2002') return res.status(409).json({ error: 'Ce matricule est déjà associé à un autre compte.' });
        next(error);
      }
    },

    async updateUserStatus(req, res, next) {
      const { isActive } = req.body || {};
      if (typeof isActive !== 'boolean') return res.status(400).json({ error: 'État de compte invalide.' });
      if (req.params.id === req.auth.sub && !isActive) return res.status(400).json({ error: 'Tu ne peux pas désactiver ton propre compte admin.' });
      try {
        const updated = await db.$transaction(async tx => {
          const target = await tx.user.findUnique({ where: { id: req.params.id }, select: { id: true, role: true, isActive: true } });
          if (!target || target.role === 'ADMIN') throw Object.assign(new Error('USER_NOT_FOUND'), { code: 'USER_NOT_FOUND' });
          const changed = await tx.user.update({ where: { id: target.id }, data: { isActive, tokenVersion: { increment: 1 } }, select: { id: true, name: true, email: true, role: true, isActive: true } });
          await tx.adminAuditLog.create({ data: { actorId: req.auth.sub, targetUserId: target.id, action: isActive ? 'ACCOUNT_REACTIVATED' : 'ACCOUNT_DEACTIVATED', summary: isActive ? 'Compte réactivé par l’administrateur.' : 'Compte désactivé par l’administrateur.' } });
          return changed;
        });
        res.json(updated);
      } catch (error) {
        if (error.code === 'USER_NOT_FOUND' || error.code === 'P2025') return res.status(404).json({ error: 'Compte modifiable introuvable.' });
        next(error);
      }
    },

    async listTeam(req, res, next) {
      try {
        const users = await db.user.findMany({ where: { role: { in: ['STAFF', 'MANAGER'] } }, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }, orderBy: [{ role: 'asc' }, { name: 'asc' }] });
        res.json(users);
      } catch (error) { next(error); }
    },

    async createTeamUser(req, res, next) {
      const { name, email, role } = req.body || {};
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || typeof email !== 'string' || !isValidEmail?.(email) || !['STAFF', 'MANAGER'].includes(role)) return res.status(400).json({ error: 'Nom, adresse e-mail et rôle Gérant ou Staff requis.' });
      if (!bcrypt || !randomToken || !hashToken || !sendPasswordResetEmail || !validPassword) return res.status(503).json({ error: 'Création de comptes non configurée.' });
      const normalizedEmail = email.trim().toLowerCase();
      const temporaryPassword = randomToken(48);
      try {
        const user = await db.user.create({ data: { name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(temporaryPassword, 12), role, emailVerifiedAt: new Date(), isActive: true, tokenVersion: 0, studentVerificationStatus: 'VERIFIED' } });
        const token = randomToken(32);
        await db.emailVerificationToken.create({ data: { userId: user.id, tokenHash: hashToken(token), purpose: 'PASSWORD_RESET', expiresAt: new Date(Date.now() + 60 * 60_000) } });
        try { await sendPasswordResetEmail(user.email, user.name, token); }
        catch (emailError) {
          await db.emailVerificationToken.deleteMany({ where: { userId: user.id } });
          await db.user.delete({ where: { id: user.id } });
          return res.status(502).json({ error: 'Le compte n’a pas été conservé car le courriel de création n’a pas pu être envoyé.' });
        }
        await audit(req.auth.sub, user.id, 'TEAM_ACCOUNT_CREATED', `Compte ${role === 'STAFF' ? 'staff' : 'gérant'} créé; lien sécurisé de choix de mot de passe envoyé.`);
        res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, createdAt: user.createdAt });
      } catch (error) {
        if (error.code === 'P2002') return res.status(409).json({ error: 'Cette adresse e-mail est déjà utilisée.' });
        next(error);
      }
    },

    async updateTeamUser(req, res, next) {
      const { role, isActive } = req.body || {};
      if ((role !== undefined && !['STAFF', 'MANAGER'].includes(role)) || (isActive !== undefined && typeof isActive !== 'boolean') || (role === undefined && isActive === undefined)) return res.status(400).json({ error: 'Modification de compte invalide.' });
      try {
        const updated = await db.$transaction(async tx => {
          const target = await tx.user.findUnique({ where: { id: req.params.id }, select: { id: true, name: true, role: true, isActive: true } });
          if (!target || !['STAFF', 'MANAGER'].includes(target.role)) throw Object.assign(new Error('TEAM_USER_NOT_FOUND'), { code: 'TEAM_USER_NOT_FOUND' });
          const nextRole = role ?? target.role;
          const nextActive = isActive ?? target.isActive;
          if (target.role === 'MANAGER' && target.isActive && (nextRole !== 'MANAGER' || !nextActive)) {
            const managers = await tx.user.count({ where: { role: 'MANAGER', isActive: true } });
            if (managers <= 1) throw Object.assign(new Error('LAST_MANAGER'), { code: 'LAST_MANAGER' });
          }
          const user = await tx.user.update({ where: { id: target.id }, data: { role: nextRole, isActive: nextActive, tokenVersion: { increment: 1 } }, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true } });
          await tx.adminAuditLog.create({ data: { actorId: req.auth.sub, targetUserId: user.id, action: nextActive ? 'TEAM_ACCOUNT_UPDATED' : 'TEAM_ACCOUNT_DEACTIVATED', summary: `Compte d’équipe mis à jour; rôle ${nextRole}; ${nextActive ? 'actif' : 'désactivé'}.` } });
          return user;
        });
        res.json(updated);
      } catch (error) {
        if (error.code === 'TEAM_USER_NOT_FOUND') return res.status(404).json({ error: 'Compte gérant/staff introuvable.' });
        if (error.code === 'LAST_MANAGER') return res.status(409).json({ error: 'Impossible de désactiver ou rétrograder le dernier gérant actif.' });
        next(error);
      }
    },

    async sales(req, res, next) {
      try {
        const range = readPeriod(req.query);
        const page = Math.max(1, Math.min(10_000, Number.parseInt(req.query.page, 10) || 1));
        const pageSize = 50;
        const where = { status: 'PAID', paidAt: { gte: range.gte, lt: range.lt }, sale: { isNot: null } };
        const [totalOrders, totalSales, allItems, recentOrders] = await Promise.all([
          db.order.count({ where }),
          db.sale.aggregate({ _sum: { amount: true }, where: { paidAt: { gte: range.gte, lt: range.lt }, order: { status: 'PAID' } } }),
          db.orderItem.findMany({ where: { order: where }, select: { dishId: true, quantity: true, unitPrice: true, dishNameAtSale: true, categoryAtSale: true, dish: { select: { name: true, category: true } } } }),
          db.order.findMany({ where, select: { id: true, number: true, studentName: true, paidAt: true, total: true, items: { select: { quantity: true, unitPrice: true, dishNameAtSale: true, dish: { select: { name: true } } } } }, orderBy: { paidAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize })
        ]);
        const aggregated = aggregateSalesItems(allItems);
        res.json({ period: { from: range.from, to: range.to }, page, pageSize, totalOrders, totalCollected: totalSales._sum.amount || 0, itemsSold: allItems.reduce((sum, item) => sum + item.quantity, 0), products: aggregated.products, categories: aggregated.categories, orders: recentOrders });
      } catch (error) { next(error); }
    },

    async listAudit(req, res, next) {
      try {
        const page = Math.max(1, Math.min(10_000, Number.parseInt(req.query.page, 10) || 1));
        const pageSize = 50;
        const [total, events] = await Promise.all([
          db.adminAuditLog.count(),
          db.adminAuditLog.findMany({ include: { actor: { select: { name: true, email: true } }, targetUser: { select: { name: true, email: true } } }, orderBy: { createdAt: 'desc' }, skip: (page - 1) * pageSize, take: pageSize })
        ]);
        res.json({ page, pageSize, total, events });
      } catch (error) { next(error); }
    }
  };
}
