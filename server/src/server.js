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
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import {
  createDishImageSignedUpload,
  deleteDishImage,
  DishImageStorageError,
  getPublicDishImageUrl,
  verifyUploadedDishImage
} from './dish-image-storage.js';
import { isValidDishImagePath } from './dish-image-validation.js';
import {
  aggregateSalesItems,
  compareSalesTotals,
  salesPeriodRange
} from './sales-history.js';
import {
  isDefaultDishCategory,
  listDishCategories,
  normalizeDishCategoryName
} from './dish-categories.js';
import { createEmailVerificationHandler } from './email-verification.js';
import { createGoogleAuthHandler } from './google-auth.js';
import { OAuth2Client } from 'google-auth-library';
import { createAdminRouter } from './routes/admin-routes.js';

const app = express();
const isVercel = Boolean(process.env.VERCEL);
const db = globalThis.__cantinePrisma ?? new PrismaClient();
if (!globalThis.__cantinePrisma) globalThis.__cantinePrisma = db;
const JWT_SECRET = process.env.JWT_SECRET;
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || '';
const googleOAuthClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;
if (!JWT_SECRET || JWT_SECRET.length < 32) console.warn('WARNING: configure un secret JWT_SECRET d’au moins 32 caractères.');
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:admin@example.org', process.env.VAPID_PUBLIC_KEY, process.env.VAPID_PRIVATE_KEY);
}
app.disable('x-powered-by');
if (isVercel || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(helmet({ referrerPolicy: { policy: 'no-referrer' } }));
const allowedOrigins = (process.env.CORS_ORIGIN || process.env.APP_PUBLIC_URL || 'http://localhost:5173')
  .split(',')
  .map(x => x.trim().replace(/\/$/, ''))
  .filter(Boolean);
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin.replace(/\/$/, ''))) return callback(null, true);
    return callback(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: '32kb' }));
app.use('/api', rateLimit({ windowMs: 60_000, limit: 120, standardHeaders: true, legacyHeaders: false }));
const fail = (res, status, error) => res.status(status).json({ error });
const publicDish = dish => {
  const { imagePath, ...fields } = dish;
  return { ...fields, imageUrl: getPublicDishImageUrl(imagePath) };
};
function respondDishImageError(res, error) {
  const responses = {
    STORAGE_NOT_CONFIGURED: [503, 'Le stockage des images n’est pas configuré côté serveur.'],
    INVALID_IMAGE: [400, 'Image invalide. Choisis un fichier JPEG, PNG ou WebP de 5 Mo maximum.'],
    UPLOAD_NOT_FOUND: [400, 'Le téléversement de l’image est introuvable ou incomplet.'],
    STORAGE_UNAVAILABLE: [502, 'Le stockage des images est temporairement indisponible.']
  };
  const response = error instanceof DishImageStorageError ? responses[error.code] : null;
  if (!response) return false;
  fail(res, response[0], response[1]);
  return true;
}
const tokenFor = user => jwt.sign({ sub: user.id, role: user.role, ver: user.tokenVersion || 0 }, JWT_SECRET, { expiresIn: '8h', issuer: 'cantine-campus' });
async function auth(req, res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) return fail(res, 401, 'Authentification requise.');
  let claims;
  try { claims = jwt.verify(token, JWT_SECRET, { issuer: 'cantine-campus' }); }
  catch { return fail(res, 401, 'Session invalide ou expirée.'); }
  try {
    const user = await db.user.findUnique({ where: { id: claims.sub }, select: { id: true, role: true, isActive: true, emailVerifiedAt: true, tokenVersion: true } });
    if (!user || !user.isActive || !user.emailVerifiedAt || (claims.ver ?? 0) !== user.tokenVersion) return fail(res, 401, 'Session expirée ou compte indisponible. Reconnecte-toi.');
    req.auth = { sub: user.id, role: user.role };
    next();
  } catch (err) { next(err); }
}
const roles = (...allowed) => (req, res, next) => allowed.includes(req.auth?.role) ? next() : fail(res, 403, 'Accès interdit.');
const cleanUser = ({ id, name, email, role, matricule, studentVerificationStatus, matriculeReviewNote }) => ({ id, name, email, role, ...(role === 'STUDENT' ? { matricule: matricule ?? null, studentVerificationStatus, matriculeReviewNote: matriculeReviewNote ?? null } : {}) });
const authLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 10, standardHeaders: true, legacyHeaders: false });
const resendLimiter = rateLimit({ windowMs: 60 * 60_000, limit: 3, standardHeaders: true, legacyHeaders: false });
const hashVerificationToken = token => createHash('sha256').update(token).digest('hex');
const newEmailVerificationToken = () => randomBytes(32).toString('hex');
const MIN_PASSWORD_LENGTH = 8;
const weakPasswords = new Set(['12345678','123456789','1234567890','password','password1','qwerty123','abcdefgh','iloveyou','letmein123','cantinecampus']);
const validPassword = password => typeof password === 'string' && [...password].length >= MIN_PASSWORD_LENGTH && Buffer.byteLength(password, 'utf8') <= 72 && !weakPasswords.has(password.toLowerCase());
const passwordResetLimiter = rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true, legacyHeaders: false });
async function sendVerificationEmail(email, name, token) {
  const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME = 'Chez Mr Raoul' } = process.env;
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) throw new Error('EMAIL_NOT_CONFIGURED');
  const safeName = name.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const appUrl = process.env.APP_PUBLIC_URL?.replace(/\/$/, '');
  if (!appUrl || !/^https:\/\//i.test(appUrl)) throw new Error('EMAIL_NOT_CONFIGURED');
  const link = `${appUrl}/#verify=${encodeURIComponent(token)}`;
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { accept: 'application/json', 'api-key': BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { email: BREVO_SENDER_EMAIL, name: BREVO_SENDER_NAME }, to: [{ email, name }], subject: 'Confirme ton adresse e-mail - Chez Mr Raoul', htmlContent: `<p>Bonjour ${safeName},</p><p>Pour terminer la création de ton compte, confirme ton adresse e-mail :</p><p><a href="${link}" style="display:inline-block;padding:12px 20px;background:#004d53;color:#fff;text-decoration:none;border-radius:8px">Confirmer mon adresse e-mail</a></p><p>Ce lien est personnel, à usage unique et expire dans 24 heures. Si tu n’as pas demandé de compte, ignore ce message.</p>` })
  });
  if (!response.ok) throw new Error('BREVO_SEND_FAILED');
}

async function sendPasswordResetEmail(email, name, token) {
  const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME = 'Chez Mr Raoul', APP_PUBLIC_URL } = process.env;
  if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL || !APP_PUBLIC_URL) throw new Error('EMAIL_NOT_CONFIGURED');
  const link = `${APP_PUBLIC_URL.replace(/\/$/, '')}/?reset=${encodeURIComponent(token)}`;
  const safeName = name.replace(/[&<>\"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '\"':'&quot;', "'":'&#39;' }[c]));
  const response = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { accept: 'application/json', 'api-key': BREVO_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ sender: { email: BREVO_SENDER_EMAIL, name: BREVO_SENDER_NAME }, to: [{ email, name }], subject: 'Réinitialise ton mot de passe - Chez Mr Raoul', htmlContent: `<p>Bonjour ${safeName},</p><p>Pour choisir un nouveau mot de passe, clique sur ce lien. Il expire dans une heure et ne fonctionne qu’une fois.</p><p><a href=\"${link}\" style=\"display:inline-block;padding:12px 20px;background:#640023;color:#fff;text-decoration:none;border-radius:8px\">Réinitialiser mon mot de passe</a></p><p>Si tu n’as pas demandé cette réinitialisation, ignore ce message.</p>` }) });
  if (!response.ok) throw new Error('BREVO_SEND_FAILED');
}
async function sendPasswordChangedNotice(email, name) {
  try {
    const { BREVO_API_KEY, BREVO_SENDER_EMAIL, BREVO_SENDER_NAME = 'Chez Mr Raoul' } = process.env;
    if (!BREVO_API_KEY || !BREVO_SENDER_EMAIL) return;
    const response = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { accept: 'application/json', 'api-key': BREVO_API_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ sender: { email: BREVO_SENDER_EMAIL, name: BREVO_SENDER_NAME }, to: [{ email, name }], subject: 'Mot de passe modifié - Chez Mr Raoul', textContent: 'Le mot de passe de ton compte Chez Mr Raoul vient d’être modifié. Si tu n’es pas à l’origine de cette action, contacte le responsable de la cantine.' }) });
    if (!response.ok) throw new Error('BREVO_SEND_FAILED');
  } catch (e) { console.error('Notification de changement de mot de passe non envoyée:', e.message); }
}

const validText = (v, max = 100) => typeof v === 'string' && v.trim().length > 0 && v.trim().length <= max;
const validEmailAddress = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
app.use('/api/admin', auth, roles('ADMIN'), createAdminRouter(db, {
  bcrypt,
  randomToken: bytes => randomBytes(bytes).toString('hex'),
  hashToken: token => hashVerificationToken(token),
  sendPasswordResetEmail,
  validPassword,
  isValidEmail: validEmailAddress
}));

app.get('/api/health', async (_req, res) => {
  try { await db.$queryRaw`SELECT 1`; res.json({ ok: true }); }
  catch { fail(res, 503, 'Base de données indisponible.'); }
});
app.post('/api/auth/google', authLimiter, createGoogleAuthHandler({
  db,
  googleClient: googleOAuthClient,
  clientId: GOOGLE_CLIENT_ID,
  bcrypt,
  randomSecret: () => randomBytes(32).toString('hex'),
  tokenFor,
  cleanUser
}));
app.post('/api/auth/login', authLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!validText(email, 254) || typeof password !== 'string') return fail(res, 400, 'Identifiants invalides.');
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return fail(res, 401, 'Identifiants incorrects.');
  if (!user.isActive) return fail(res, 403, 'Compte désactivé. Contacte le responsable de la cantine.');
  if (!user.emailVerifiedAt) return fail(res, 403, 'Adresse e-mail non confirmée. Vérifie ta boîte e-mail ou recommence l’inscription.');
  res.json({ token: tokenFor(user), user: cleanUser(user) });
});
// Inscription publique uniquement étudiant; comptes personnel/gérant provisionnés par un administrateur.
app.post('/api/auth/register', authLimiter, async (req, res) => {
  const { name, email, password } = req.body || {};
  const profileType = req.body?.profileType ?? 'STUDENT';
  if (!['STUDENT', 'PROFESSOR'].includes(profileType)) return fail(res, 400, 'Type de profil invalide.');
  if (!validText(name, 100) || !validText(email, 254) || !validPassword(password)) return fail(res, 400, 'Nom, courriel et mot de passe (8 caractères minimum) requis.');
  const normalizedEmail = email.trim().toLowerCase();
  let user;
  try {
    user = await db.user.create({ data: { name: name.trim(), email: normalizedEmail, passwordHash: await bcrypt.hash(password, 12), role: profileType, ...(profileType === 'PROFESSOR' ? { studentVerificationStatus: 'VERIFIED' } : {}), emailVerifiedAt: null } });
    const code = newEmailVerificationToken();
    await db.emailVerificationToken.create({ data: { userId: user.id, tokenHash: hashVerificationToken(code), expiresAt: new Date(Date.now() + 24 * 60 * 60_000) } });
    await sendVerificationEmail(user.email, user.name, code);
    return res.status(201).json({ message: 'Compte créé. Clique sur le lien de confirmation envoyé par e-mail pour activer ton compte.' });
  } catch (e) {
    if (user) await db.user.delete({ where: { id: user.id } }).catch(() => {});
    if (e.code === 'P2002') return fail(res, 409, 'Un compte utilise déjà ce courriel.');
    if (e.message === 'EMAIL_NOT_CONFIGURED' || e.message === 'BREVO_SEND_FAILED') return fail(res, 503, 'L’envoi des e-mails n’est pas encore configuré. Réessaie plus tard.');
    throw e;
  }
});
app.post('/api/auth/resend-verification', resendLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  if (!validText(email, 254) || typeof password !== 'string' || !password) return fail(res, 400, 'Adresse e-mail et mot de passe requis.');
  const generic = { message: 'Si le compte existe, que le mot de passe est correct et que l’adresse n’est pas encore confirmée, un nouveau lien a été envoyé. Vérifie aussi les courriers indésirables.' };
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive || user.emailVerifiedAt || !(await bcrypt.compare(password, user.passwordHash))) return res.json(generic);
  const code = newEmailVerificationToken();
  await db.emailVerificationToken.upsert({
    where: { userId: user.id },
    create: { userId: user.id, tokenHash: hashVerificationToken(code), purpose: 'VERIFY_EMAIL', expiresAt: new Date(Date.now() + 24 * 60 * 60_000) },
    update: { tokenHash: hashVerificationToken(code), purpose: 'VERIFY_EMAIL', expiresAt: new Date(Date.now() + 24 * 60 * 60_000) }
  });
  try { await sendVerificationEmail(user.email, user.name, code); }
  catch (e) { console.error('Envoi Brevo du code de confirmation impossible:', e.message); return fail(res, 503, 'Impossible d’envoyer le courriel pour le moment. Réessaie plus tard.'); }
  res.json(generic);
});
app.post('/api/auth/forgot-password', passwordResetLimiter, async (req, res) => {
  const email = req.body?.email;
  if (!validText(email, 254)) return fail(res, 400, 'Adresse e-mail invalide.');
  const generic = { message: 'Si un compte actif et vérifié utilise cette adresse, un lien de réinitialisation vient d’être envoyé. Vérifie ta boîte et les courriers indésirables.' };
  const user = await db.user.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!user || !user.isActive || !user.emailVerifiedAt) return res.json(generic);
  const now = new Date();
  const cooledDown = await db.user.updateMany({ where: { id: user.id, isActive: true, emailVerifiedAt: { not: null }, OR: [{ passwordResetRequestedAt: null }, { passwordResetRequestedAt: { lte: new Date(now.getTime() - 60_000) } }] }, data: { passwordResetRequestedAt: now } });
  if (!cooledDown.count) return res.json(generic);
  const token = randomBytes(32).toString('hex');
  await db.emailVerificationToken.upsert({
    where: { userId: user.id },
    create: { userId: user.id, tokenHash: hashVerificationToken(token), purpose: 'PASSWORD_RESET', expiresAt: new Date(Date.now() + 60 * 60_000) },
    update: { tokenHash: hashVerificationToken(token), purpose: 'PASSWORD_RESET', expiresAt: new Date(Date.now() + 60 * 60_000) }
  });
  try { await sendPasswordResetEmail(user.email, user.name, token); }
  catch (e) { console.error('Envoi Brevo du lien de réinitialisation impossible:', e.message); }
  res.json(generic);
});
app.post('/api/auth/reset-password', passwordResetLimiter, async (req, res) => {
  const { token, password, confirmPassword } = req.body || {};
  if (typeof token !== 'string' || token.length !== 64 || !validPassword(password) || password !== confirmPassword) return fail(res, 400, 'Lien invalide/expiré ou mots de passe non identiques. Le mot de passe doit contenir au moins 8 caractères.');
  const entry = await db.emailVerificationToken.findUnique({ where: { tokenHash: hashVerificationToken(token) }, include: { user: true } });
  if (!entry || entry.purpose !== 'PASSWORD_RESET' || entry.expiresAt <= new Date() || !entry.user?.isActive || !entry.user.emailVerifiedAt) return fail(res, 400, 'Ce lien de réinitialisation est invalide, expiré ou déjà utilisé. Demande un nouveau lien.');
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    await db.$transaction(async tx => {
      const consumed = await tx.emailVerificationToken.deleteMany({ where: { id: entry.id, tokenHash: entry.tokenHash, purpose: 'PASSWORD_RESET', expiresAt: { gt: new Date() } } });
      if (!consumed.count) throw new Error('RESET_TOKEN_CONSUMED');
      await tx.user.update({ where: { id: entry.userId }, data: { passwordHash, tokenVersion: { increment: 1 } } });
    });
  } catch (e) { if (e.message === 'RESET_TOKEN_CONSUMED') return fail(res, 400, 'Ce lien de réinitialisation est invalide, expiré ou déjà utilisé. Demande un nouveau lien.'); throw e; }
  if (isVercel) await sendPasswordChangedNotice(entry.user.email, entry.user.name).catch(() => {});
  else sendPasswordChangedNotice(entry.user.email, entry.user.name).catch(() => {});
  res.json({ message: 'Mot de passe modifié. Connecte-toi avec ton nouveau mot de passe.' });
});
app.post(
  '/api/auth/verify-email',
  authLimiter,
  createEmailVerificationHandler({
    db,
    hashVerificationToken,
    tokenFor,
    cleanUser
  })
);
app.get('/api/me', auth, async (req, res) => {
  const user = await db.user.findUnique({ where: { id: req.auth.sub } });
  if (!user) return fail(res, 401, 'Compte introuvable.'); res.json(cleanUser(user));
});
app.patch('/api/student/matricule', auth, roles('STUDENT'), async (req, res) => {
  const raw = req.body?.matricule;
  if (typeof raw !== 'string' || raw.trim().length < 4 || raw.trim().length > 40 || !/^[A-Za-z0-9 -]+$/.test(raw.trim())) return fail(res, 400, 'Matricule invalide. Vérifie les lettres et chiffres.');
  const matricule = raw.trim().replace(/\\s+/g, ' ').toUpperCase();
  const matriculeNormalized = matricule.replace(/\\s/g, '');
  try {
    const result = await db.$transaction(async tx => {
      const current = await tx.user.findUnique({ where: { id: req.auth.sub }, select: { studentVerificationStatus: true } });
      if (!current) throw new Error('ACCOUNT_NOT_FOUND');
      if (current.studentVerificationStatus === 'VERIFIED') throw new Error('MATRICULE_ALREADY_VERIFIED');
      const nextStatus = ['CORRECTION_REQUIRED', 'RESUBMITTED'].includes(current.studentVerificationStatus) ? 'RESUBMITTED' : 'PENDING';
      return tx.user.update({ where: { id: req.auth.sub }, data: { matricule, matriculeNormalized, matriculeReviewNote: null, matriculeNameMismatch: false, matriculeYearMismatch: false, matriculeAcademicYear: null, studentVerificationStatus: nextStatus }, select: { id: true, studentVerificationStatus: true } });
    });
    res.json(result);
  } catch (error) {
    if (error.code === 'P2002') return fail(res, 409, 'Ce matricule est déjà associé à un compte. Contacte le responsable si tu penses qu’il s’agit d’une erreur.');
    if (error.message === 'MATRICULE_ALREADY_VERIFIED') return fail(res, 409, 'Un matricule déjà confirmé ne peut pas être changé depuis cet écran.');
    if (error.message === 'ACCOUNT_NOT_FOUND') return fail(res, 404, 'Compte introuvable.');
    throw error;
  }
});
app.get('/api/dishes', async (_req, res) => {
  try {
    const dishes = await db.dish.findMany({ where: { published: true, available: true }, orderBy: { name: 'asc' } });
    res.json(dishes.map(publicDish));
  } catch (error) {
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de charger les plats.');
  }
});
app.get('/api/manager/dishes', auth, roles('MANAGER'), async (_req, res) => {
  try {
    const dishes = await db.dish.findMany({ orderBy: { name: 'asc' } });
    res.json(dishes.map(publicDish));
  } catch (error) {
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de charger les plats.');
  }
});
app.get('/api/manager/categories', auth, roles('MANAGER'), async (_req, res) => {
  try {
    const [savedCategories, existingDishes] = await Promise.all([
      db.dishCategory.findMany({ select: { name: true }, orderBy: { name: 'asc' } }),
      db.dish.findMany({ select: { category: true }, distinct: ['category'] })
    ]);
    res.json(listDishCategories(savedCategories, existingDishes));
  } catch (error) {
    console.error('Impossible de charger les catégories:', error);
    fail(res, 500, 'Impossible de charger les catégories.');
  }
});
app.post('/api/manager/categories', auth, roles('MANAGER'), async (req, res) => {
  const rawName = req.body?.name;
  if (!validText(rawName, 40)) return fail(res, 400, 'Nom de catégorie invalide.');
  const name = rawName.trim();
  if (isDefaultDishCategory(name)) {
    return fail(res, 409, 'Cette catégorie existe déjà.');
  }
  const normalizedName = normalizeDishCategoryName(name);
  try {
    const [savedCategory, existingDish] = await Promise.all([
      db.dishCategory.findUnique({
        where: { normalizedName },
        select: { id: true }
      }),
      db.dish.findFirst({
        where: { category: { equals: name, mode: 'insensitive' } },
        select: { id: true }
      })
    ]);
    if (savedCategory || existingDish) {
      return fail(res, 409, 'Cette catégorie existe déjà.');
    }
    const category = await db.dishCategory.create({
      data: { name, normalizedName }
    });
    res.status(201).json({ name: category.name });
  } catch (error) {
    if (error?.code === 'P2002') return fail(res, 409, 'Cette catégorie existe déjà.');
    console.error('Impossible de créer la catégorie:', error);
    fail(res, 500, 'Impossible de créer la catégorie.');
  }
});
app.get('/api/staff/dishes', auth, roles('STAFF','MANAGER'), async (_req, res) => {
  try {
    const dishes = await db.dish.findMany({ where: { published: true }, orderBy: { name: 'asc' } });
    res.json(dishes.map(publicDish));
  } catch (error) {
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de charger les plats.');
  }
});
app.post('/api/dishes/image-upload-url', auth, roles('MANAGER'), async (req, res) => {
  try {
    res.json(await createDishImageSignedUpload(req.body?.contentType, req.body?.size));
  } catch (error) {
    if (!respondDishImageError(res, error)) fail(res, 502, 'Impossible de préparer le téléversement de l’image.');
  }
});
app.delete('/api/dishes/image-upload', auth, roles('MANAGER'), async (req, res) => {
  const { path } = req.body || {};
  if (!isValidDishImagePath(path)) return fail(res, 400, 'Référence d’image invalide.');
  try {
    const reference = await db.dish.findFirst({ where: { imagePath: path }, select: { id: true } });
    if (reference) return res.json({ removed: false, inUse: true });
    await deleteDishImage(path);
    res.json({ removed: true, inUse: false });
  } catch (error) {
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de supprimer cette image.');
  }
});
app.post('/api/dishes', auth, roles('MANAGER'), async (req, res) => {
  const { name, description = '', category, price, available = true, imagePath } = req.body || {};
  if (!validText(name, 120) || !validText(category, 40) || !Number.isSafeInteger(price) || price < 100 || typeof available !== 'boolean') return fail(res, 400, 'Données du plat invalides.');
  if (imagePath !== undefined && !isValidDishImagePath(imagePath)) return fail(res, 400, 'Référence d’image invalide.');
  try {
    if (imagePath) {
      const reference = await db.dish.findFirst({ where: { imagePath }, select: { id: true } });
      if (reference) return fail(res, 409, 'Cette image est déjà associée à un plat.');
      await verifyUploadedDishImage(imagePath);
    }
    const dish = await db.dish.create({
      data: {
        name: name.trim(),
        description: String(description).slice(0, 500),
        category,
        price,
        available,
        ...(imagePath ? { imagePath } : {})
      }
    });
    res.status(201).json(publicDish(dish));
  } catch (error) {
    if (error?.code === 'P2002') return fail(res, 409, 'Cette image est déjà associée à un plat.');
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de créer le plat.');
  }
});
app.patch('/api/dishes/:id', auth, roles('MANAGER'), async (req, res) => {
  const body = req.body || {};
  const { name, description, category, price, published, available, imagePath, removeImage } = body;
  const imagePathProvided = Object.prototype.hasOwnProperty.call(body, 'imagePath');
  const data = {};
  if (name !== undefined) { if (!validText(name, 120)) return fail(res, 400, 'Nom invalide.'); data.name = name.trim(); }
  if (description !== undefined) data.description = String(description).slice(0, 500);
  if (category !== undefined) { if (!validText(category, 40)) return fail(res, 400, 'Catégorie invalide.'); data.category = category; }
  if (price !== undefined) { if (!Number.isSafeInteger(price) || price < 100) return fail(res, 400, 'Prix invalide.'); data.price = price; }
  if (published !== undefined) { if (typeof published !== 'boolean') return fail(res, 400, 'État de publication invalide.'); data.published = published; }
  if (available !== undefined) { if (typeof available !== 'boolean') return fail(res, 400, 'Disponibilité invalide.'); data.available = available; }
  if (removeImage !== undefined && typeof removeImage !== 'boolean') return fail(res, 400, 'Action sur l’image invalide.');
  if (removeImage && imagePathProvided) return fail(res, 400, 'Choisis soit une image, soit son retrait.');
  if (imagePathProvided && imagePath !== null && !isValidDishImagePath(imagePath)) return fail(res, 400, 'Référence d’image invalide.');
  try {
    const current = await db.dish.findUnique({ where: { id: req.params.id } });
    if (!current) return fail(res, 404, 'Plat introuvable.');

    if (imagePathProvided && imagePath !== current.imagePath && imagePath) {
      const reference = await db.dish.findFirst({
        where: { imagePath, id: { not: current.id } },
        select: { id: true }
      });
      if (reference) return fail(res, 409, 'Cette image est déjà associée à un plat.');
      await verifyUploadedDishImage(imagePath);
      data.imagePath = imagePath;
    } else if (imagePathProvided && imagePath === null) {
      data.imagePath = null;
    }
    if (removeImage) data.imagePath = null;

    if (!Object.keys(data).length) return res.json(publicDish(current));
    const updated = await db.dish.update({ where: { id: current.id }, data });
    let imageCleanupPending = false;
    if (current.imagePath && current.imagePath !== updated.imagePath) {
      try {
        await deleteDishImage(current.imagePath);
      } catch {
        imageCleanupPending = true;
      }
    }
    res.json({ ...publicDish(updated), ...(imageCleanupPending ? { imageCleanupPending: true } : {}) });
  } catch (error) {
    if (error?.code === 'P2025') return fail(res, 404, 'Plat introuvable.');
    if (error?.code === 'P2002') return fail(res, 409, 'Cette image est déjà associée à un plat.');
    if (!respondDishImageError(res, error)) fail(res, 500, 'Impossible de modifier le plat.');
  }
});
app.patch('/api/staff/dishes/:id/availability', auth, roles('STAFF','MANAGER'), async (req, res) => {
  const { available } = req.body || {};
  if (typeof available !== 'boolean') return fail(res, 400, 'Disponibilité invalide.');
  try { res.json(publicDish(await db.dish.update({ where: { id: req.params.id }, data: { available } }))); }
  catch { fail(res, 404, 'Plat introuvable.'); }
});
app.get('/api/orders', auth, async (req, res) => {
  await expireReadyOrders().catch(e => console.error('Expiration des commandes impossible:', e.message));
  const where = ['STUDENT', 'PROFESSOR'].includes(req.auth.role) ? { studentId: req.auth.sub } : req.auth.role === 'STAFF' ? { status: { in: ['PENDING','PREPARING','READY'] } } : {};
  const take = ['STUDENT', 'PROFESSOR'].includes(req.auth.role) ? 100 : req.auth.role === 'STAFF' ? 300 : 500;
  res.json(await db.order.findMany({ where, take, include: { items: { include: { dish: true } }, student: { select: { name: true } } }, orderBy: { createdAt: 'desc' } }));
});
app.post('/api/orders', auth, roles('STUDENT', 'PROFESSOR'), async (req, res) => {
  const { items, idempotencyKey } = req.body || {};
  if (!Array.isArray(items) || !items.length || items.length > 30 || typeof idempotencyKey !== 'string' || !/^[a-f0-9-]{36}$/i.test(idempotencyKey)) return fail(res, 400, 'Commande invalide. Réessaie.');
  const existing = await db.order.findUnique({ where: { idempotencyKey }, include: { items: { include: { dish: true } } } });
  if (existing) return existing.studentId === req.auth.sub ? res.json(existing) : fail(res, 409, 'Clé de commande déjà utilisée.');
  const normalized = new Map();
  for (const item of items) {
    if (!item || typeof item.dishId !== 'string' || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) return fail(res, 400, 'Quantité invalide.');
    normalized.set(item.dishId, (normalized.get(item.dishId) || 0) + item.quantity);
  }
  try {
    const result = await db.$transaction(async tx => {
      const [student, dishes] = await Promise.all([
        tx.user.findUnique({ where: { id: req.auth.sub }, select: { name: true, isActive: true, emailVerifiedAt: true, studentVerificationStatus: true } }),
        tx.dish.findMany({ where: { id: { in: [...normalized.keys()] }, published: true, available: true } })
      ]);
      if (!student?.isActive || !student.emailVerifiedAt) throw new Error('ACCOUNT_INACTIVE');
      if (req.auth.role === 'STUDENT' && ['NOT_SUBMITTED', 'CORRECTION_REQUIRED', 'RESUBMITTED'].includes(student.studentVerificationStatus)) throw new Error('MATRICULE_CORRECTION_REQUIRED');
      if (dishes.length !== normalized.size) throw new Error('DISH_UNAVAILABLE');
      const total = dishes.reduce((sum, d) => sum + d.price * normalized.get(d.id), 0);
      return tx.order.create({ data: { studentId: req.auth.sub, studentName: student.name, idempotencyKey, total, items: { create: dishes.map(d => ({ dishId: d.id, quantity: normalized.get(d.id), unitPrice: d.price, dishNameAtSale: d.name, categoryAtSale: d.category })) } }, include: { items: { include: { dish: true } }, student: { select: { name: true } } } });
    });
    res.status(201).json(result);
  } catch (e) {
    if (e.message === 'DISH_UNAVAILABLE') return fail(res, 409, 'Un plat est maintenant indisponible. Actualise le menu.');
    if (e.message === 'ACCOUNT_INACTIVE') return fail(res, 403, 'Compte désactivé.');
    if (e.message === 'MATRICULE_CORRECTION_REQUIRED') return fail(res, 403, 'Renseigne ou corrige ton matricule et attends sa confirmation avant de commander.');
    if (e.code === 'P2002') { const repeated = await db.order.findUnique({ where: { idempotencyKey }, include: { items: { include: { dish: true } }, student: { select: { name: true } } } }); if (repeated?.studentId === req.auth.sub) return res.json(repeated); }
    throw e;
  }
});
app.post('/api/orders/:id/cancel', auth, roles('STUDENT', 'PROFESSOR'), async (req, res) => {
  try {
    const order = await db.$transaction(async tx => {
      const current = await tx.order.findUnique({ where: { id: req.params.id } });
      if (!current || current.studentId !== req.auth.sub) throw new Error('ORDER_NOT_FOUND');
      if (current.status !== 'PENDING') throw new Error('ORDER_ALREADY_STARTED');
      const changed = await tx.order.updateMany({ where: { id: current.id, studentId: req.auth.sub, status: 'PENDING' }, data: { status: 'CANCELLED' } });
      if (!changed.count) throw new Error('ORDER_ALREADY_STARTED');
      return tx.order.findUnique({ where: { id: current.id }, include: { items: { include: { dish: true } }, student: { select: { name: true } } } });
    });
    res.json(order);
  } catch (e) {
    if (e.message === 'ORDER_NOT_FOUND') return fail(res, 404, 'Commande introuvable.');
    if (e.message === 'ORDER_ALREADY_STARTED') return fail(res, 409, 'Annulation impossible : la préparation a déjà commencé.');
    throw e;
  }
});
app.patch('/api/orders/:id/status', auth, roles('STAFF', 'MANAGER'), async (req, res) => {
  const { status } = req.body || {}; const transitions = { PENDING: ['PREPARING'], PREPARING: ['READY'], READY: ['PAID'] };
  if (!['PREPARING', 'READY', 'PAID'].includes(status)) return fail(res, 400, 'Statut non autorisé.');
  try {
    const updated = await db.$transaction(async tx => {
      const o = await tx.order.findUnique({ where: { id: req.params.id } });
      if (!o || !transitions[o.status]?.includes(status)) throw new Error('TRANSITION_INVALID');
      const now = new Date();
      if (o.status === 'READY' && o.expiresAt && o.expiresAt <= now) {
        await tx.order.updateMany({ where: { id: o.id, status: 'READY', expiresAt: { lte: now } }, data: { status: 'CANCELLED', expiresAt: null } });
        return { expired: true };
      }
      const changed = await tx.order.updateMany({ where: { id: o.id, status: o.status }, data: { status, ...(status === 'READY' ? { readyAt: now, expiresAt: new Date(now.getTime() + 30 * 60_000) } : {}), ...(status === 'PAID' ? { paidAt: now, expiresAt: null } : {}) } });
      if (!changed.count) throw new Error('TRANSITION_INVALID');
      if (status === 'PAID') await tx.sale.create({ data: { orderId: o.id, amount: o.total, cashierId: req.auth.sub } });
      return tx.order.findUnique({ where: { id: o.id }, include: { items: { include: { dish: true } } } });
    });
    if (updated?.expired) return fail(res, 409, 'Cette commande a expiré et a été annulée.');
    if (status === 'READY' && process.env.VAPID_PUBLIC_KEY) {
      if (isVercel) await sendPush(req.params.id).catch(err => console.error('Push error:', err.message));
      else sendPush(req.params.id).catch(err => console.error('Push error:', err.message));
    }
    res.json(updated);
  } catch (e) { if (e.message === 'TRANSITION_INVALID') return fail(res, 409, 'Cette transition de statut est impossible.'); if (e.code === 'P2002') return fail(res, 409, 'Paiement déjà enregistré.'); throw e; }
});
function brazzavilleDayRange(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Brazzaville', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const values = Object.fromEntries(parts.map(p => [p.type, p.value]));
  const start = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)) - 60 * 60_000);
  return { gte: start, lt: new Date(start.getTime() + 24 * 60 * 60_000) };
}
app.get('/api/manager/summary', auth, roles('MANAGER'), async (_req, res) => {
  await expireReadyOrders().catch(e => console.error('Expiration des commandes impossible:', e.message));
  const today = brazzavilleDayRange();
  const [sales, grouped, topItems, recentOrders] = await Promise.all([
    db.sale.aggregate({ _sum: { amount: true }, _count: { _all: true }, where: { paidAt: today } }),
    db.order.groupBy({ by: ['status'], _count: { _all: true }, where: { createdAt: today } }),
    db.orderItem.groupBy({ by: ['dishId'], _sum: { quantity: true, unitPrice: true }, where: { order: { status: 'PAID', paidAt: today } } }),
    db.order.findMany({ where: { createdAt: today }, include: { items: { include: { dish: true } }, student: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 300 })
  ]);
  const dishIds = topItems.map(x => x.dishId);
  const dishes = await db.dish.findMany({ where: { id: { in: dishIds } }, select: { id: true, name: true } });
  const dishNames = new Map(dishes.map(d => [d.id, d.name]));
  const topProducts = topItems.map(x => ({ dishId: x.dishId, name: dishNames.get(x.dishId) || 'Plat retiré', quantity: x._sum.quantity || 0, revenue: (x._sum.quantity || 0) * (x._sum.unitPrice || 0) })).sort((a,b) => b.quantity-a.quantity).slice(0,10);
  res.json({ dayStart: today.gte, todaySales: sales._sum.amount || 0, paidOrders: sales._count._all, cancelledOrders: grouped.find(x => x.status === 'CANCELLED')?._count._all || 0, statuses: grouped, topProducts, recentOrders });
});
app.get('/api/manager/sales-history', auth, roles('MANAGER'), async (req, res) => {
  let period;
  let comparisonPeriod;
  try {
    period = salesPeriodRange(
      req.query.period || 'today',
      req.query.from,
      req.query.to
    );
    comparisonPeriod = salesPeriodRange(
      req.query.comparePeriod || 'yesterday',
      req.query.compareFrom,
      req.query.compareTo
    );
  } catch {
    return fail(res, 400, 'Période de ventes invalide.');
  }

  const pageSize = 50;
  const requestedPage = Number.parseInt(req.query.page, 10);
  const requestedPageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0
    ? requestedPage
    : 1;
  const paidSalesWhere = range => ({
    paidAt: { gte: range.gte, lt: range.lt },
    order: { is: { status: 'PAID' } }
  });
  const paidItemsWhere = range => ({
    order: {
      is: {
        status: 'PAID',
        sale: { is: { paidAt: { gte: range.gte, lt: range.lt } } }
      }
    }
  });
  const allPaidSalesWhere = { order: { is: { status: 'PAID' } } };

  try {
    const [
      periodSales,
      comparisonSales,
      periodItems,
      historyCount
    ] = await Promise.all([
      db.sale.aggregate({
        _sum: { amount: true },
        _count: { _all: true },
        where: paidSalesWhere(period)
      }),
      db.sale.aggregate({
        _sum: { amount: true },
        _count: { _all: true },
        where: paidSalesWhere(comparisonPeriod)
      }),
      db.orderItem.findMany({
        where: paidItemsWhere(period),
        select: {
          dishId: true,
          quantity: true,
          unitPrice: true,
          dishNameAtSale: true,
          categoryAtSale: true,
          dish: { select: { name: true, category: true } }
        }
      }),
      db.sale.count({ where: allPaidSalesWhere })
    ]);
    const page = Math.min(
      requestedPageNumber,
      Math.max(1, Math.ceil(historyCount / pageSize))
    );
    const historyPage = await db.sale.findMany({
      where: allPaidSalesWhere,
      include: {
        order: {
          include: {
            items: { include: { dish: true } },
            student: { select: { name: true } }
          }
        }
      },
      orderBy: [{ paidAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * pageSize,
      take: pageSize
    });
    const comparisonTotals = compareSalesTotals(
      periodSales._sum.amount || 0,
      comparisonSales._sum.amount || 0
    );
    const breakdown = aggregateSalesItems(periodItems);
    res.json({
      summary: {
        from: period.from,
        to: period.to,
        total: comparisonTotals.total,
        orderCount: periodSales._count._all
      },
      comparison: {
        from: comparisonPeriod.from,
        to: comparisonPeriod.to,
        total: comparisonTotals.comparisonTotal,
        orderCount: comparisonSales._count._all,
        difference: comparisonTotals.difference,
        percentage: comparisonTotals.percentage
      },
      products: breakdown.products,
      categories: breakdown.categories,
      orders: historyPage.map(sale => sale.order),
      pagination: {
        page,
        pageSize,
        total: historyCount,
        pageCount: Math.ceil(historyCount / pageSize)
      }
    });
  } catch (error) {
    console.error('Impossible de charger l’historique des ventes:', error);
    fail(res, 500, 'Impossible de charger l’historique des ventes.');
  }
});
app.get('/api/manager/users', auth, roles('MANAGER'), async (_req, res) => {
  const users = await db.user.findMany({ where: { role: { in: ['STAFF','MANAGER'] } }, select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }, orderBy: [{ role: 'asc' }, { name: 'asc' }] });
  res.json(users);
});
app.post('/api/manager/users', auth, roles('MANAGER'), async (req, res) => {
  const { name, email, password, role } = req.body || {};
  if (!validText(name, 100) || !validText(email, 254) || !validPassword(password) || !['STAFF','MANAGER'].includes(role)) return fail(res, 400, 'Nom, e-mail, mot de passe valable (8 caractères minimum) et rôle Personnel/Gérant requis.');
  try {
    const user = await db.user.create({ data: { name: name.trim(), email: email.trim().toLowerCase(), passwordHash: await bcrypt.hash(password, 12), role, emailVerifiedAt: new Date(), isActive: true } });
    res.status(201).json(cleanUser(user));
  } catch (e) { if (e.code === 'P2002') return fail(res, 409, 'Cette adresse e-mail est déjà utilisée.'); throw e; }
});
app.patch('/api/manager/users/:id', auth, roles('MANAGER'), async (req, res) => {
  const { role, isActive } = req.body || {};
  if ((role !== undefined && !['STAFF','MANAGER'].includes(role)) || (isActive !== undefined && typeof isActive !== 'boolean') || (role === undefined && isActive === undefined)) return fail(res, 400, 'Modification de compte invalide.');
  if (req.params.id === req.auth.sub && (role !== undefined || isActive === false)) return fail(res, 400, 'Tu ne peux pas désactiver ou rétrograder ton propre compte.');
  try {
    const target = await db.user.findUnique({ where: { id: req.params.id } });
    if (!target || !['STAFF','MANAGER'].includes(target.role)) return fail(res, 404, 'Compte du personnel introuvable.');
    const removesActiveManager = target.role === 'MANAGER' && target.isActive && (isActive === false || role === 'STAFF');
    if (removesActiveManager) {
      const activeManagers = await db.user.count({ where: { role: 'MANAGER', isActive: true } });
      if (activeManagers <= 1) return fail(res, 409, 'Impossible de retirer le dernier compte Gérant actif.');
    }
    const updated = await db.user.update({ where: { id: target.id }, data: { ...(role !== undefined ? { role } : {}), ...(isActive !== undefined ? { isActive } : {}) } });
    res.json(cleanUser(updated));
  } catch (e) { if (e.code === 'P2025') return fail(res, 404, 'Compte introuvable.'); throw e; }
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
// Tâche idempotente : seule la base décide de l’expiration.
// En serverless (Vercel), elle est exécutée de façon paresseuse (avec throttle)
// sur les routes de commandes/résumé, et peut aussi être appelée via /api/cron/expire-orders.
let lastExpireRunAt = 0;
async function expireReadyOrders(force = false) {
  const now = Date.now();
  if (!force && now - lastExpireRunAt < 30_000) return { skipped: true, count: 0 };
  lastExpireRunAt = now;
  const result = await db.order.updateMany({
    where: { status: 'READY', expiresAt: { lte: new Date(now) } },
    data: { status: 'CANCELLED', expiresAt: null }
  });
  return { skipped: false, count: result.count };
}
function isValidCronSecret(req) {
  const expected = process.env.CRON_SECRET;
  const match = req.headers.authorization?.match(/^Bearer\s+(.+)$/i);
  const provided = match?.[1];
  if (!expected || !provided) return false;
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}
async function handleExpireOrdersCron(req, res, next) {
  if (!process.env.CRON_SECRET) return fail(res, 503, 'CRON_SECRET non configuré.');
  if (!isValidCronSecret(req)) return fail(res, 401, 'Accès non autorisé.');
  try {
    const result = await expireReadyOrders(true);
    res.json({ ok: true, expired: result.count });
  } catch (err) {
    next(err);
  }
}
app.get('/api/cron/expire-orders', handleExpireOrdersCron);
app.post('/api/cron/expire-orders', handleExpireOrdersCron);
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Erreur interne.' }); });
if (!isVercel) {
  cron.schedule('* * * * *', async () => { try { await expireReadyOrders(true); } catch (e) { console.error('Expiration des commandes impossible:', e.message); } });
  const port = Number(process.env.PORT || 4000);
  app.listen(port, '0.0.0.0', () => console.log(`API Chez Mr Raoul sur le port ${port}`));
  process.on('SIGTERM', async () => { await db.$disconnect(); process.exit(0); });
}
export default app;
