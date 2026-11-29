import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from './env.js';

const COOKIE = 'talla_session';
const MAX_AGE = 1000 * 60 * 60 * 24 * 14;

export const hashPassword = (p) => bcrypt.hash(p, 11);
export const checkPassword = (p, h) => bcrypt.compare(p, h);

/** Deterministic lookup key so a PIN can be found per merchant; the PIN itself is also bcrypt-hashed. */
export const pinLookup = (merchantId, pin) => crypto.createHmac('sha256', config.jwtSecret).update(merchantId + ':' + pin).digest('hex');

export function setSession(res, payload) {
  const t = jwt.sign(payload, config.jwtSecret, { expiresIn: '14d' });
  res.cookie(COOKIE, t, { httpOnly: true, sameSite: 'lax', secure: config.isProd, maxAge: MAX_AGE, path: '/' });
}

export function clearSession(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

export function readSession(req) {
  const t = req.cookies && req.cookies[COOKIE];
  if (!t) return null;
  try { return jwt.verify(t, config.jwtSecret); } catch { return null; }
}

/** Owner or manager of a business (the web console). */
export function requireUser(req, res, next) {
  const s = readSession(req);
  if (!s || s.kind !== 'user') return res.status(401).json({ error: 'unauthorized' });
  req.session = s; req.merchantId = s.mid; next();
}

export function requireOwner(req, res, next) {
  requireUser(req, res, () => (req.session.role === 'owner' ? next() : res.status(403).json({ error: 'owner_only' })));
}

/** Cashier screen: staff signed in with a PIN, or an owner/manager. */
export function requireStaffOrUser(req, res, next) {
  const s = readSession(req);
  if (!s || (s.kind !== 'staff' && s.kind !== 'user')) return res.status(401).json({ error: 'unauthorized' });
  req.session = s; req.merchantId = s.mid; next();
}

/** Platform owner (system admin). */
export function requireAdmin(req, res, next) {
  const s = readSession(req);
  if (!s || s.kind !== 'admin') return res.status(401).json({ error: 'unauthorized' });
  req.session = s; req.adminId = s.aid; next();
}
