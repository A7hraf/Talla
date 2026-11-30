// Platform owner console: every shop, plans, features, limits, AI settings and usage.
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { q, one, id } from '../db.js';
import { ah, parse, HttpError } from '../lib/util.js';
import { hashPassword, checkPassword, setSession, clearSession, requireAdmin } from '../auth.js';
import { getPlans, setSetting, shopEntitlements, shopUsage, forgetShop, adminAudit, checkSetupToken } from '../lib/platform.js';
import { cleanPlan, DEFAULT_PLANS, FEATURE_KEYS, LIMIT_KEYS, AI_CAP_KEYS } from '../../shared/plans.js';
import { aiSettings, saveAiSettings, chatCompletion, PROVIDERS } from '../lib/ai/provider.js';
import { createShop, zNewShop, tempPassword, verifyLogin, BUSINESS_TYPES, BUSINESS_NAMES } from '../lib/accounts.js';

const r = Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false });
const zPass = z.string().min(10).max(100);

// ---------- sign in ----------
r.get('/setup', ah(async (req, res) => {
  const has = await one('SELECT 1 FROM platform_admins LIMIT 1');
  res.json({ needed: !has, valid: !has && await checkSetupToken(req.query.token) });
}));
r.post('/setup', limiter, ah(async (req, res) => {
  const b = parse(z.object({ token: z.string().min(10), name: z.string().trim().min(2).max(60), email: z.string().trim().toLowerCase().email(), password: zPass }), req.body);
  if (await one('SELECT 1 FROM platform_admins LIMIT 1')) throw new HttpError(409, 'exists', 'تم إنشاء مدير المنصة من قبل');
  if (!(await checkSetupToken(b.token))) throw new HttpError(403, 'bad_token', 'رابط الإعداد غير صالح أو منتهي');
  const a = await one('INSERT INTO platform_admins (id, name, email, password_hash) VALUES ($1,$2,$3,$4) RETURNING id, name', [id(), b.name, b.email, await hashPassword(b.password)]);
  await setSetting('admin_setup', { used: true });
  await adminAudit(a, 'setup', null, null);
  setSession(res, { kind: 'admin', aid: a.id });
  res.status(201).json({ ok: true });
}));
r.post('/login', limiter, ah(async (req, res) => {
  const b = parse(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(100) }), req.body);
  const a = await one('SELECT * FROM platform_admins WHERE email = $1', [b.email]);
  await verifyLogin('platform_admins', a, b.password, 'البريد أو كلمة المرور غير صحيحة');
  await q('UPDATE platform_admins SET last_login_at = now() WHERE id = $1', [a.id]);
  setSession(res, { kind: 'admin', aid: a.id });
  res.json({ ok: true });
}));
r.post('/logout', (req, res) => { clearSession(res); res.json({ ok: true }); });

r.use(requireAdmin);
r.use(ah(async (req, res, next) => {
  req.admin = await one('SELECT id, name, email FROM platform_admins WHERE id = $1', [req.adminId]);
  if (!req.admin) return res.status(401).json({ error: 'unauthorized' });
  next();
}));
r.get('/me', (req, res) => res.json({ admin: req.admin }));

// ---------- overview ----------
r.get('/overview', ah(async (req, res) => {
  const k = await one(`SELECT (SELECT count(*)::int FROM merchants) AS shops, (SELECT count(*)::int FROM merchants WHERE status = 'suspended') AS suspended,
      (SELECT count(*)::int FROM merchants WHERE created_at > now() - interval '30 days') AS new_shops,
      (SELECT count(DISTINCT merchant_id)::int FROM transactions WHERE created_at > now() - interval '30 days') AS active_shops,
      (SELECT count(*)::int FROM customers) AS members, (SELECT count(*)::int FROM staff WHERE active) AS staff,
      (SELECT count(*)::int FROM transactions WHERE type IN ('visit','purchase') AND created_at > now() - interval '30 days') AS visits,
      (SELECT coalesce(sum(amount_omr),0)::float FROM transactions WHERE created_at > now() - interval '30 days') AS sales,
      (SELECT coalesce(sum(messages),0)::int FROM ai_usage WHERE month = to_char(now(), 'YYYY-MM')) AS ai_messages,
      (SELECT coalesce(sum(tokens_in + tokens_out),0)::int FROM ai_usage WHERE month = to_char(now(), 'YYYY-MM')) AS ai_tokens,
      (SELECT count(*)::int FROM shop_requests WHERE status = 'new') AS new_requests`);
  const ai = await aiSettings();
  const plans = await q('SELECT plan, count(*)::int AS n FROM merchants GROUP BY plan');
  const growth = await q(`SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week, count(*)::int AS n FROM merchants WHERE created_at > now() - interval '120 days' GROUP BY 1 ORDER BY 1`);
  res.json({ kpis: k, plans, growth, ai: { enabled: ai.enabled, configured: ai.configured, hasKey: ai.hasKey, model: ai.model } });
}));

// ---------- shops ----------
r.get('/shops', ah(async (req, res) => {
  const like = req.query.q ? '%' + String(req.query.q).replace(/[%_]/g, '').slice(0, 40) + '%' : null;
  const rows = await q(`SELECT m.id, m.name, m.slug, m.plan, m.status, m.business_type, m.created_at,
      (SELECT email FROM users u WHERE u.merchant_id = m.id AND u.role = 'owner' ORDER BY u.created_at LIMIT 1) AS owner_email,
      (SELECT count(*)::int FROM customers c WHERE c.merchant_id = m.id) AS members,
      (SELECT count(*)::int FROM staff s WHERE s.merchant_id = m.id AND s.active) AS staff,
      (SELECT count(*)::int FROM transactions t WHERE t.merchant_id = m.id AND t.created_at > now() - interval '30 days') AS activity,
      (SELECT messages FROM ai_usage a WHERE a.scope = m.id AND a.month = to_char(now(), 'YYYY-MM')) AS ai_messages
    FROM merchants m WHERE ($1::text IS NULL OR m.name ILIKE $1 OR m.slug ILIKE $1) ORDER BY m.created_at DESC LIMIT 300`, [like]);
  res.json({ shops: rows });
}));
/** Only the platform admin creates shops. The owner's temporary password is shown once, here. */
r.post('/shops', ah(async (req, res) => {
  const b = parse(zNewShop, req.body);
  const plans = await getPlans();
  if (b.plan && !plans[b.plan]) throw new HttpError(400, 'plan', 'باقة غير معروفة');
  const out = await createShop(b);
  await adminAudit(req.admin, 'shop_create', out.mid, { name: b.businessName, owner: b.ownerEmail, plan: b.plan || 'pro' });
  res.status(201).json({ shop: { id: out.mid, slug: out.slug }, owner: { email: b.ownerEmail }, password: out.password });
}));
r.get('/meta', ah(async (req, res) => res.json({ businessTypes: BUSINESS_TYPES.map((k) => ({ key: k, name: BUSINESS_NAMES[k] })) })));
/** The owner forgot their password: a new temporary one, and every open session of theirs ends. */
r.post('/shops/:id/reset-owner', ah(async (req, res) => {
  const pass = tempPassword();
  const u = await one(`UPDATE users SET password_hash = $2, must_change = true, failed_logins = 0, locked_until = NULL, pw_version = pw_version + 1
    WHERE id = (SELECT id FROM users WHERE merchant_id = $1 AND role = 'owner' ORDER BY created_at LIMIT 1) RETURNING email`, [req.params.id, await hashPassword(pass)]);
  if (!u) throw new HttpError(404, 'not_found');
  await adminAudit(req.admin, 'owner_reset', req.params.id, { email: u.email });
  res.json({ email: u.email, password: pass });
}));
r.get('/requests', ah(async (req, res) => res.json({ requests: await q('SELECT * FROM shop_requests ORDER BY (status = \'new\') DESC, created_at DESC LIMIT 300') })));
r.put('/requests/:id', ah(async (req, res) => {
  const b = parse(z.object({ status: z.enum(['new', 'done', 'rejected']) }), req.body);
  const row = await one('UPDATE shop_requests SET status = $2 WHERE id = $1 RETURNING *', [req.params.id, b.status]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ request: row });
}));
r.get('/shops/:id', ah(async (req, res) => {
  const m = await one('SELECT id, name, slug, plan, status, overrides, business_type, phone, created_at FROM merchants WHERE id = $1', [req.params.id]);
  if (!m) throw new HttpError(404, 'not_found');
  const owners = await q('SELECT name, email, role, created_at FROM users WHERE merchant_id = $1 ORDER BY created_at', [m.id]);
  res.json({ shop: m, owners, entitlements: await shopEntitlements(m.id), usage: await shopUsage(m.id) });
}));
const zOverrides = z.object({
  features: z.record(z.enum(FEATURE_KEYS), z.boolean()).optional(),
  limits: z.record(z.enum(LIMIT_KEYS), z.number().int().min(0).max(1000000).nullable()).optional(),
  ai: z.object({ enabled: z.boolean().optional(), monthlyMessages: z.number().int().min(0).max(1000000).nullable().optional(), staffAccess: z.boolean().optional(),
    caps: z.record(z.enum(AI_CAP_KEYS), z.boolean()).optional() }).optional()
});
r.put('/shops/:id', ah(async (req, res) => {
  const b = parse(z.object({ plan: z.enum(Object.keys(DEFAULT_PLANS)).optional(), status: z.enum(['active', 'suspended']).optional(), overrides: zOverrides.optional() }), req.body);
  const m = await one('SELECT id, plan, status, overrides FROM merchants WHERE id = $1', [req.params.id]);
  if (!m) throw new HttpError(404, 'not_found');
  await q('UPDATE merchants SET plan = $1, status = $2, overrides = $3 WHERE id = $4', [b.plan || m.plan, b.status || m.status, JSON.stringify(b.overrides ?? m.overrides), m.id]);
  forgetShop(m.id);
  await adminAudit(req.admin, 'shop_update', m.id, { plan: b.plan, status: b.status, overrides: b.overrides });
  res.json({ entitlements: await shopEntitlements(m.id) });
}));

// ---------- plans ----------
r.get('/plans', ah(async (req, res) => res.json({ plans: await getPlans() })));
r.put('/plans', ah(async (req, res) => {
  const b = parse(z.object({ plans: z.record(z.enum(Object.keys(DEFAULT_PLANS)), z.any()) }), req.body);
  const cur = await getPlans(); const next = {};
  for (const k of Object.keys(DEFAULT_PLANS)) next[k] = cleanPlan(b.plans[k] || cur[k], DEFAULT_PLANS[k]);
  await setSetting('plans', next);
  for (const k of Array.from(new Set((await q('SELECT id FROM merchants')).map((x) => x.id)))) forgetShop(k);
  await adminAudit(req.admin, 'plans_update', null, null);
  res.json({ plans: next });
}));

// ---------- AI ----------
r.get('/ai', ah(async (req, res) => {
  const s = await aiSettings();
  const usage = await q(`SELECT a.scope, a.messages, a.tokens_in, a.tokens_out, m.name FROM ai_usage a LEFT JOIN merchants m ON m.id = a.scope WHERE a.month = to_char(now(), 'YYYY-MM') ORDER BY a.messages DESC LIMIT 50`);
  res.json({ settings: { ...s, apiKey: undefined }, providers: PROVIDERS, usage });
}));
r.put('/ai', ah(async (req, res) => {
  const b = parse(z.object({ enabled: z.boolean().optional(), provider: z.enum(Object.keys(PROVIDERS)).optional(), baseUrl: z.string().trim().url().max(200).optional(),
    model: z.string().trim().min(1).max(120).optional(), apiKey: z.string().trim().max(400).optional(), temperature: z.number().min(0).max(1.5).optional(), maxTokens: z.number().int().min(100).max(4000).optional() }), req.body);
  await saveAiSettings(b);
  await adminAudit(req.admin, 'ai_settings', null, { ...b, apiKey: b.apiKey ? '(changed)' : undefined });
  const s = await aiSettings();
  res.json({ settings: { ...s, apiKey: undefined } });
}));
r.post('/ai/test', ah(async (req, res) => {
  const t0 = Date.now();
  const tool = { type: 'function', function: { name: 'get_time', description: 'Returns the current time', parameters: { type: 'object', properties: {}, required: [] } } };
  try {
    const a = await chatCompletion({ messages: [{ role: 'user', content: 'قل «مرحباً» بكلمة واحدة.' }], timeoutMs: 30000 });
    const b = await chatCompletion({ messages: [{ role: 'user', content: 'What time is it? Use the tool.' }], tools: [tool], timeoutMs: 30000 });
    res.json({ ok: true, ms: Date.now() - t0, reply: a.message.content.slice(0, 120), toolCalling: Boolean(b.message.tool_calls && b.message.tool_calls.length) });
  } catch (e) { res.json({ ok: false, ms: Date.now() - t0, error: e.message, detail: e.detail || null }); }
}));

// ---------- admins & audit ----------
r.get('/admins', ah(async (req, res) => res.json({ admins: await q('SELECT id, name, email, created_at, last_login_at FROM platform_admins ORDER BY created_at') })));
r.post('/admins', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), email: z.string().trim().toLowerCase().email(), password: zPass }), req.body);
  if (await one('SELECT 1 FROM platform_admins WHERE email = $1', [b.email])) throw new HttpError(409, 'exists', 'هذا البريد مسجّل');
  const a = await one('INSERT INTO platform_admins (id, name, email, password_hash) VALUES ($1,$2,$3,$4) RETURNING id, name, email, created_at', [id(), b.name, b.email, await hashPassword(b.password)]);
  await adminAudit(req.admin, 'admin_add', null, { email: b.email });
  res.status(201).json({ admin: a });
}));
r.get('/audit', ah(async (req, res) => res.json({ audit: await q(`SELECT a.*, m.name AS shop FROM admin_audit a LEFT JOIN merchants m ON m.id = a.merchant_id ORDER BY a.created_at DESC LIMIT 200`) })));

export default r;
