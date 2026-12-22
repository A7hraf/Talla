import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { one } from '../db.js';
import { ah, parse, HttpError } from '../lib/util.js';
import { hashPassword, setSession, clearSession, readSession } from '../auth.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

import { verifyLogin, zPassword, zUsername } from '../lib/accounts.js';
export { BUSINESS_TYPES } from '../lib/accounts.js';

// Shops no longer sign themselves up: the platform admin creates every shop and its owner.
r.post('/signup', (req, res) => res.status(410).json({ error: 'signup_closed', message: 'التسجيل يتم عن طريق إدارة طلّة. أرسل طلب انضمام من الصفحة الرئيسية.' }));

r.post('/login', limiter, ah(async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(100) }), req.body);
  const u = await one('SELECT * FROM users WHERE email = $1', [b.email]);
  await verifyLogin('users', u, b.password, 'البريد أو كلمة المرور غير صحيحة');
  setSession(res, { kind: 'user', uid: u.id, mid: u.merchant_id, role: u.role, pwv: u.pw_version });
  res.json({ ok: true, mustChange: u.must_change });
}));

/** Cashiers and branch managers: their own username and password, set by the shop owner. */
r.post('/staff-login', limiter, ah(async (req, res) => {
  const b = parse(z.object({ username: z.string().trim().toLowerCase().min(1).max(40), password: z.string().min(1).max(100) }), req.body);
  const s = await one('SELECT s.* FROM staff s JOIN merchants m ON m.id = s.merchant_id WHERE lower(s.username) = $1', [b.username]);
  await verifyLogin('staff', s, b.password, 'اسم المستخدم أو كلمة المرور غير صحيحة');
  if (!s.active) throw new HttpError(403, 'inactive', 'حسابك موقوف. تواصل مع صاحب المحل.');
  await one('UPDATE staff SET last_seen_at = now() WHERE id = $1 RETURNING id', [s.id]);
  setSession(res, { kind: 'staff', sid: s.id, mid: s.merchant_id, role: s.role, bid: s.branch_id, pwv: s.pw_version });
  res.json({ ok: true, mustChange: s.must_change });
}));

/** Anyone signed in changes their own password; other sessions of that account stop working. */
r.post('/change-password', limiter, ah(async (req, res) => {
  const s = readSession(req);
  if (!s || (s.kind !== 'user' && s.kind !== 'staff')) throw new HttpError(401, 'unauthorized');
  const table = s.kind === 'user' ? 'users' : 'staff';
  const row = await one(`SELECT * FROM ${table} WHERE id = $1`, [s.kind === 'user' ? s.uid : s.sid]);
  const b = parse(z.object({ current: z.string().min(1).max(100), next: zPassword }), req.body);
  await verifyLogin(table, row, b.current, 'كلمة المرور الحالية غير صحيحة');
  if (b.current === b.next) throw new HttpError(400, 'same', 'اختر كلمة مرور جديدة مختلفة');
  if (row.username && b.next.toLowerCase().includes(row.username)) throw new HttpError(400, 'weak', 'لا تستخدم اسم المستخدم داخل كلمة المرور');
  const up = await one(`UPDATE ${table} SET password_hash = $2, must_change = false, pw_version = pw_version + 1 WHERE id = $1 RETURNING pw_version`, [row.id, await hashPassword(b.next)]);
  const { iat, exp, ...keep } = s; // eslint-disable-line no-unused-vars
  setSession(res, { ...keep, pwv: up.pw_version });
  res.json({ ok: true });
}));

export { zUsername };

r.post('/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

r.get('/me', ah(async (req, res) => {
  const s = readSession(req);
  if (!s) return res.json({ user: null });
  const m = await one('SELECT id, name, slug, business_type, logo_letter, logo_color, lang FROM merchants WHERE id = $1', [s.mid]);
  if (!m) { clearSession(res); return res.json({ user: null }); }
  if (s.kind === 'user') {
    const u = await one('SELECT id, name, email, role, must_change, pw_version FROM users WHERE id = $1', [s.uid]);
    if (!u || (s.pwv ?? 0) !== u.pw_version) { clearSession(res); return res.json({ user: null }); }
    return res.json({ user: { kind: 'user', id: u.id, name: u.name, email: u.email, role: u.role, mustChange: u.must_change }, merchant: m });
  }
  const st = await one('SELECT s.id, s.name, s.username, s.role, s.branch_id, s.must_change, s.pw_version, b.name AS branch FROM staff s LEFT JOIN branches b ON b.id = s.branch_id WHERE s.id = $1 AND s.active', [s.sid]);
  if (!st || (s.pwv ?? 0) !== st.pw_version) { clearSession(res); return res.json({ user: null }); }
  res.json({ user: { kind: 'staff', id: st.id, name: st.name, username: st.username, role: st.role, branch_id: st.branch_id, branch: st.branch, mustChange: st.must_change }, merchant: m });
}));

export default r;
