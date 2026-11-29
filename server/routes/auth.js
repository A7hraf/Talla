import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { one, tx, id } from '../db.js';
import { ah, parse, HttpError, slugify, normPhone } from '../lib/util.js';
import { hashPassword, checkPassword, setSession, clearSession, readSession, pinLookup } from '../auth.js';
import { DEFAULT_TIERS } from '../lib/loyalty.js';
import bcrypt from 'bcryptjs';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

import { TEMPLATES, normalizeDesign } from '../../shared/design.js';

const THEME_BY_TYPE = { cafe: 'cups', carwash: 'car', bakery: 'cake', restaurant: 'burger', salon: 'garden', florist: 'garden', perfume: 'perfume', juice: 'juice', gym: 'gym', other: 'house' };
const REWARD_BY_TYPE = { cafe: 'مشروب مجاني', carwash: 'غسلة مجانية', bakery: 'قطعة مجانية', restaurant: 'وجبة مجانية', salon: 'خدمة مجانية', florist: 'باقة صغيرة مجانية', perfume: 'عطر هدية', juice: 'عصير مجاني', gym: 'حصة مجانية', other: 'هدية مجانية' };
export const BUSINESS_TYPES = Object.keys(THEME_BY_TYPE);
// New shops start with a premium look that suits their trade; every level gets a richer finish.
const STARTER = { cafe: ['banknote', 'cup'], carwash: ['platinum', 'car'], bakery: ['contour-sand', 'croissant'], restaurant: ['black-marble', 'chef'], salon: ['burgundy', 'scissors'],
  florist: ['white-marble', 'flower'], perfume: ['royal-black', 'perfume'], juice: ['emerald', 'juice'], gym: ['onyx', 'dumbbell'], other: ['banknote', 'star'] };
function starterDesign(type) {
  const [tpl, icon] = STARTER[type] || STARTER.other;
  const style = (id) => ({ ...(TEMPLATES.find((t) => t.id === id) || TEMPLATES[0]).style, stampIcon: icon });
  return { base: style(tpl), tiers: { premium: { custom: true, ...style('platinum') }, vip: { custom: true, ...style('royal-black') } } };
}

r.post('/signup', limiter, ah(async (req, res) => {
  const b = parse(z.object({
    businessName: z.string().trim().min(2).max(60),
    businessType: z.enum(BUSINESS_TYPES).default('cafe'),
    name: z.string().trim().min(2).max(60),
    email: z.string().trim().toLowerCase().email(),
    password: z.string().min(8).max(100),
    phone: z.string().optional()
  }), req.body);
  if (await one('SELECT 1 FROM users WHERE email = $1', [b.email])) throw new HttpError(409, 'email_taken', 'هذا البريد مسجّل بالفعل');
  const out = await tx(async (c) => {
    let slug = slugify(b.businessName);
    if (!/[a-z]/.test(slug)) slug = 'shop';
    while (await c.one('SELECT 1 FROM merchants WHERE slug = $1', [slug])) slug = slug.replace(/-\d+$/, '') + '-' + Math.floor(Math.random() * 9000 + 1000);
    const mid = id();
    await c.q('INSERT INTO merchants (id, name, slug, business_type, logo_letter, phone) VALUES ($1,$2,$3,$4,$5,$6)',
      [mid, b.businessName, slug, b.businessType, b.businessName.trim()[0], b.phone ? normPhone(b.phone) : null]);
    await c.q('INSERT INTO programs (merchant_id, theme, reward_text, tiers, design) VALUES ($1,$2,$3,$4,$5)',
      [mid, THEME_BY_TYPE[b.businessType], REWARD_BY_TYPE[b.businessType], JSON.stringify(DEFAULT_TIERS), JSON.stringify(normalizeDesign(starterDesign(b.businessType)))]);
    await c.q('INSERT INTO branches (id, merchant_id, name) VALUES ($1,$2,$3)', [id(), mid, 'الفرع الرئيسي']);
    const uid = id();
    await c.q('INSERT INTO users (id, merchant_id, name, email, password_hash, role) VALUES ($1,$2,$3,$4,$5,$6)',
      [uid, mid, b.name, b.email, await hashPassword(b.password), 'owner']);
    return { uid, mid };
  });
  setSession(res, { kind: 'user', uid: out.uid, mid: out.mid, role: 'owner' });
  res.status(201).json({ ok: true });
}));

r.post('/login', limiter, ah(async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) }), req.body);
  const u = await one('SELECT * FROM users WHERE email = $1', [b.email]);
  if (!u || !(await checkPassword(b.password, u.password_hash))) throw new HttpError(401, 'bad_credentials', 'البريد أو كلمة المرور غير صحيحة');
  setSession(res, { kind: 'user', uid: u.id, mid: u.merchant_id, role: u.role });
  res.json({ ok: true });
}));

r.post('/staff-login', limiter, ah(async (req, res) => {
  const b = parse(z.object({ slug: z.string().trim().toLowerCase().min(2), pin: z.string().regex(/^\d{4,6}$/) }), req.body);
  const m = await one('SELECT id FROM merchants WHERE slug = $1', [b.slug]);
  const s = m && await one('SELECT * FROM staff WHERE merchant_id = $1 AND pin_lookup = $2 AND active', [m.id, pinLookup(m.id, b.pin)]);
  if (!s || !(await bcrypt.compare(b.pin, s.pin_hash))) throw new HttpError(401, 'bad_pin', 'رمز الدخول غير صحيح');
  await one('UPDATE staff SET last_seen_at = now() WHERE id = $1 RETURNING id', [s.id]);
  setSession(res, { kind: 'staff', sid: s.id, mid: m.id, role: s.role, bid: s.branch_id });
  res.json({ ok: true });
}));

r.post('/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

r.get('/me', ah(async (req, res) => {
  const s = readSession(req);
  if (!s) return res.json({ user: null });
  const m = await one('SELECT id, name, slug, business_type, logo_letter, logo_color FROM merchants WHERE id = $1', [s.mid]);
  if (!m) { clearSession(res); return res.json({ user: null }); }
  if (s.kind === 'user') {
    const u = await one('SELECT id, name, email, role FROM users WHERE id = $1', [s.uid]);
    if (!u) { clearSession(res); return res.json({ user: null }); }
    return res.json({ user: { kind: 'user', ...u }, merchant: m });
  }
  const st = await one('SELECT s.id, s.name, s.role, s.branch_id, b.name AS branch FROM staff s LEFT JOIN branches b ON b.id = s.branch_id WHERE s.id = $1 AND s.active', [s.sid]);
  if (!st) { clearSession(res); return res.json({ user: null }); }
  res.json({ user: { kind: 'staff', ...st }, merchant: m });
}));

export default r;
