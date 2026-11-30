// Platform owner controls: plans, per-shop features and limits, suspension, AI settings.
import crypto from 'node:crypto';
import { q, one, id } from '../db.js';
import { config } from '../env.js';
import { DEFAULT_PLANS, entitlements, cleanPlan, LIMITS } from '../../shared/plans.js';
import { HttpError } from './util.js';

// ---------- settings ----------
const settingCache = new Map();
export async function getSetting(key, fallback = null) {
  const c = settingCache.get(key);
  if (c && c.t > Date.now() - 30_000) return c.v;
  const row = await one('SELECT value FROM platform_settings WHERE key = $1', [key]);
  const v = row ? row.value : fallback;
  settingCache.set(key, { v, t: Date.now() });
  return v;
}
export async function setSetting(key, value) {
  await q('INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2, now()) ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()', [key, JSON.stringify(value)]);
  settingCache.delete(key);
}

export async function getPlans() {
  const saved = await getSetting('plans', null);
  const out = {};
  for (const k of Object.keys(DEFAULT_PLANS)) out[k] = cleanPlan(saved && saved[k], DEFAULT_PLANS[k]);
  return out;
}

// ---------- per-shop entitlements ----------
const entCache = new Map();
export const forgetShop = (merchantId) => entCache.delete(merchantId);

/** Features, limits and AI allowances of a shop (cached for 20 s). */
export async function shopEntitlements(merchantId) {
  const c = entCache.get(merchantId);
  if (c && c.t > Date.now() - 20_000) return c.v;
  const m = await one('SELECT plan, overrides, status FROM merchants WHERE id = $1', [merchantId]);
  if (!m) throw new HttpError(404, 'not_found', 'المحل غير موجود');
  const v = { ...entitlements(m.plan, await getPlans(), m.overrides), status: m.status };
  entCache.set(merchantId, { v, t: Date.now() });
  return v;
}

/** Express middleware: the shop is not suspended by the platform owner. */
export const requireActiveShop = async (req, res, next) => {
  try {
    const e = await shopEntitlements(req.merchantId);
    if (e.status === 'suspended') return res.status(403).json({ error: 'suspended', message: 'حساب المحل موقوف مؤقتاً. تواصل مع إدارة طلّة.' });
    // a password change or reset signs every other session of that account out; a temporary password must be replaced first
    const s = req.session;
    if (s && (s.kind === 'user' || s.kind === 'staff')) {
      const a = s.kind === 'user' ? await one('SELECT pw_version, must_change FROM users WHERE id = $1 AND merchant_id = $2', [s.uid, s.mid])
        : await one('SELECT pw_version, must_change, active FROM staff WHERE id = $1 AND merchant_id = $2', [s.sid, s.mid]);
      if (!a || (s.pwv ?? 0) !== a.pw_version || a.active === false) return res.status(401).json({ error: 'unauthorized', message: 'انتهت الجلسة. سجّل الدخول من جديد.' });
      if (a.must_change) return res.status(403).json({ error: 'must_change', message: 'غيّر كلمة المرور المؤقتة أولاً.' });
    }
    req.ent = e; next();
  } catch (x) { next(x); }
};

/** Express middleware: the shop must have this feature. */
export const requireFeature = (key) => async (req, res, next) => {
  try {
    const e = await shopEntitlements(req.merchantId);
    if (!e.features[key]) return res.status(403).json({ error: 'feature_off', feature: key, message: 'هذه الميزة غير مفعّلة في باقتك. تواصل مع إدارة طلّة لتفعيلها.' });
    next();
  } catch (x) { next(x); }
};

/** Throws if adding one more would pass the shop's limit. */
export async function checkLimit(merchantId, key, current) {
  const e = await shopEntitlements(merchantId);
  const max = e.limits[key];
  if (max !== null && max !== undefined && current >= max) {
    throw new HttpError(403, 'limit_reached', `وصلت للحد الأعلى في باقتك: ${max} ${LIMITS[key].unit}. تواصل مع إدارة طلّة لزيادته.`);
  }
}

export async function shopUsage(merchantId) {
  const r = await one(`SELECT
      (SELECT count(*)::int FROM staff WHERE merchant_id = $1 AND active) AS staff,
      (SELECT count(*)::int FROM branches WHERE merchant_id = $1) AS branches,
      (SELECT count(*)::int FROM customers WHERE merchant_id = $1) AS customers`, [merchantId]);
  const month = new Date().toISOString().slice(0, 7);
  const ai = await one('SELECT messages, tokens_in, tokens_out FROM ai_usage WHERE scope = $1 AND month = $2', [merchantId, month]);
  return { ...r, aiMessages: ai ? ai.messages : 0, aiTokens: ai ? ai.tokens_in + ai.tokens_out : 0 };
}

// ---------- admin audit ----------
export async function adminAudit(admin, action, merchantId, detail) {
  await q('INSERT INTO admin_audit (id, admin_id, admin_name, action, merchant_id, detail) VALUES ($1,$2,$3,$4,$5,$6)',
    [id(), admin ? admin.id : null, admin ? admin.name : null, action, merchantId || null, detail ? JSON.stringify(detail) : null]);
}

// ---------- first admin: a one-time setup link printed in the server log ----------
export async function bootstrapAdmin() {
  const has = await one('SELECT 1 FROM platform_admins LIMIT 1');
  if (has) return null;
  let token = await getSetting('admin_setup', null);
  if (!token || !token.hash || token.exp < Date.now()) {
    const raw = crypto.randomBytes(24).toString('base64url');
    token = { hash: crypto.createHash('sha256').update(raw).digest('hex'), exp: Date.now() + 7 * 864e5 };
    await setSetting('admin_setup', token);
    console.log('\n=== Talla platform admin setup ===\nNo platform admin exists yet. Open this link once to create yours (valid 7 days):\n'
      + (config.publicUrl || 'http://localhost:' + config.port) + '/admin/setup?token=' + raw + '\n==================================\n');
    return raw;
  }
  console.log('Talla: no platform admin yet. A setup link was printed when it was created; restart after it expires to get a new one.');
  return null;
}
export async function checkSetupToken(raw) {
  const t = await getSetting('admin_setup', null);
  if (!t || !raw || t.exp < Date.now()) return false;
  const h = crypto.createHash('sha256').update(String(raw)).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(h), Buffer.from(t.hash));
}

// ---------- secrets at rest (the AI provider key) ----------
const keyOf = () => crypto.createHash('sha256').update('talla-secrets:' + (process.env.SECRETS_KEY || config.jwtSecret)).digest();
export function seal(text) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyOf(), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), enc].map((b) => b.toString('base64')).join('.');
}
export function unseal(s) {
  if (!s) return '';
  try {
    const [iv, tag, enc] = s.split('.').map((x) => Buffer.from(x, 'base64'));
    const d = crypto.createDecipheriv('aes-256-gcm', keyOf(), iv); d.setAuthTag(tag);
    return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
  } catch { return ''; }
}
