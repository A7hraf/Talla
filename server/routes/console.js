// Business owner / manager console API. Every query is scoped by req.merchantId.
import { Router } from 'express';
import { z } from 'zod';
import { q, one, id } from '../db.js';
import { ah, parse, HttpError, normPhone } from '../lib/util.js';
import { requireUser, requireOwner, hashPassword } from '../auth.js';
import { zUsername, zPassword, tempPassword } from '../lib/accounts.js';
import { saveAsset, listAssets } from '../lib/assets.js';
import { normalizeDesign } from '../../shared/design.js';
import { listRewards, issueCoupons, REWARD_ICONS, activeCoupons } from '../lib/extras.js';
import { smartScore, segmentSql, SEGMENTS } from '../lib/smart.js';
import { AUTOMATIONS, automationsFor, createApiKey, emit, afterJoin } from '../lib/automations.js';
import crypto from 'node:crypto';
import { report, goalsProgress } from '../lib/reports.js';
import { canvasAssetIds } from '../../shared/canvas.js';
import { requireFeature, requireActiveShop, checkLimit, shopEntitlements, shopUsage } from '../lib/platform.js';
import { STAFF_PERM_KEYS, staffPerms } from '../../shared/plans.js';
import { undoTransaction, auditLog } from '../lib/undo.js';
import { recomputeTiers, getProgram, cardView, createCustomer, adjustCustomer, recentTransactions, THEMES, COLORS } from '../lib/cards.js';
import { dashboard, insights, askAssistant } from '../lib/analytics.js';
import { sendWhatsapp, whatsappReady } from '../lib/messaging.js';
import { appleReady, googleReady } from '../lib/wallet.js';
import { config } from '../env.js';
import { sortedTiers } from '../lib/loyalty.js';
import { aiSettings } from '../lib/ai/provider.js';
import { trDeep } from '../lib/i18n.js';

const r = Router();
r.use(requireUser);
r.use(requireActiveShop);
const F = requireFeature;

// ---------- business & program ----------
r.get('/merchant', ah(async (req, res) => {
  const m = await one('SELECT * FROM merchants WHERE id = $1', [req.merchantId]);
  const program = await getProgram(req.merchantId);
  const ent = req.ent || await shopEntitlements(req.merchantId);
  res.json({ merchant: { ...m, overrides: undefined }, program: { ...program, design: program.designN, designN: undefined }, entitlements: ent, usage: await shopUsage(req.merchantId) });
}));

const zInfo = z.object({
  about: z.string().trim().max(300).optional().nullable(), hours: z.string().trim().max(200).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(), whatsapp: z.string().trim().max(30).optional().nullable(),
  website: z.string().trim().max(120).optional().nullable(), instagram: z.string().trim().max(60).optional().nullable(),
  terms: z.string().trim().max(500).optional().nullable()
});
r.put('/merchant/info', requireOwner, ah(async (req, res) => {
  const b = parse(zInfo, req.body);
  const info = Object.fromEntries(Object.entries(b).filter(([, v]) => v));
  const m = await one('UPDATE merchants SET info = $1 WHERE id = $2 RETURNING *', [JSON.stringify(info), req.merchantId]);
  res.json({ merchant: m });
}));

r.get('/assets', ah(async (req, res) => res.json({ assets: await listAssets(req.merchantId) })));
r.post('/assets', F('uploads'), requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ kind: z.enum(['logo', 'banner', 'stamp_bg', 'reward', 'stamp', 'story', 'art']), dataUrl: z.string().max(2400000) }), req.body);
  res.status(201).json({ asset: await saveAsset(req.merchantId, b.kind, b.dataUrl) });
}));

// the shop's language: its customer pages, Wallet passes and new default texts follow it.
// translateDefaults also switches texts the shop never changed (level names, card labels…) to that language.
r.put('/merchant/lang', requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ lang: z.enum(['ar', 'en']), translateDefaults: z.boolean().default(false) }), req.body);
  const m = await one('UPDATE merchants SET lang = $1 WHERE id = $2 RETURNING *', [b.lang, req.merchantId]);
  let changed = 0;
  if (b.translateDefaults && b.lang === 'en') {
    const p = await one('SELECT reward_text, tiers, design FROM programs WHERE merchant_id = $1', [req.merchantId]);
    const next = { reward_text: trDeep(p.reward_text, 'en'), tiers: trDeep(p.tiers, 'en'), design: trDeep(p.design, 'en') };
    changed = ['reward_text', 'tiers', 'design'].filter((k) => JSON.stringify(next[k]) !== JSON.stringify(p[k])).length;
    await q('UPDATE programs SET reward_text = $1, tiers = $2, design = $3 WHERE merchant_id = $4', [next.reward_text, JSON.stringify(next.tiers), JSON.stringify(next.design), req.merchantId]);
    await q("UPDATE branches SET name = 'Main branch' WHERE merchant_id = $1 AND name = 'الفرع الرئيسي'", [req.merchantId]);
  }
  res.json({ merchant: m, changed });
}));

r.put('/merchant', requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), logoColor: z.string().regex(/^#[0-9a-fA-F]{6}$/), logoLetter: z.string().trim().min(1).max(2), phone: z.string().optional().nullable() }), req.body);
  const m = await one('UPDATE merchants SET name=$1, logo_color=$2, logo_letter=$3, phone=$4 WHERE id=$5 RETURNING *',
    [b.name, b.logoColor, b.logoLetter, b.phone ? normPhone(b.phone) : null, req.merchantId]);
  res.json({ merchant: m });
}));

const zTier = z.object({ key: z.string().regex(/^[a-z_]{2,20}$/), name: z.string().trim().min(1).max(20), minPoints: z.coerce.number().min(0).max(10000000), multiplier: z.coerce.number().min(1).max(5),
  stampsRequired: z.coerce.number().int().min(4).max(20).nullable(), cashbackPct: z.coerce.number().min(0).max(50).nullable().optional(), perk: z.string().trim().max(80).nullable().optional() });

r.put('/program', requireOwner, ah(async (req, res) => {
  const b = parse(z.object({
    theme: z.enum(THEMES).optional(), color: z.enum(COLORS).optional(), stampsRequired: z.coerce.number().int().min(4).max(20),
    rewardText: z.string().trim().min(2).max(40), pointsPerOmr: z.coerce.number().int().min(0).max(1000),
    redeemPoints: z.coerce.number().int().min(1).max(100000), redeemValue: z.coerce.number().min(0.001).max(1000),
    cashbackPct: z.coerce.number().min(0).max(50), welcomeStamps: z.coerce.number().int().min(0).max(5),
    referralStamps: z.coerce.number().int().min(0).max(5).default(1), birthdayStamps: z.coerce.number().int().min(0).max(10).default(2),
    feedbackEnabled: z.boolean().default(true),
    design: z.any().optional(),
    stampCooldownMin: z.coerce.number().int().min(0).max(1440).default(0), dailyStampLimit: z.coerce.number().int().min(0).max(20).default(0),
    pointsExpiryDays: z.coerce.number().int().min(0).max(1095).default(0),
    challenge: z.object({ active: z.boolean().default(false), visits: z.coerce.number().int().min(2).max(20).default(3), days: z.coerce.number().int().min(1).max(90).default(14), bonus: z.coerce.number().int().min(1).max(5).default(1) }).optional(),
    tiers: z.array(zTier).min(1).max(8),
    tierMetric: z.enum(['points', 'visits', 'spend', 'cards']).default('points'),
    rewardCostOmr: z.coerce.number().min(0).max(1000).optional()
  }), req.body);
  const tiers = sortedTiers(b.tiers).map((t) => ({ ...t, cashbackPct: t.cashbackPct === undefined || t.cashbackPct === '' ? null : t.cashbackPct, perk: t.perk || null }));
  if (tiers[0].minPoints !== 0) throw new HttpError(400, 'invalid_tiers', 'أول مستوى يجب أن يبدأ من 0');
  if (tiers[0].key !== 'regular') throw new HttpError(400, 'invalid_tiers', 'المستوى الأول لا يمكن حذفه');
  if (new Set(tiers.map((t) => t.key)).size !== tiers.length) throw new HttpError(400, 'invalid_tiers', 'مستويان بنفس المعرّف');
  if (new Set(tiers.map((t) => t.minPoints)).size !== tiers.length) throw new HttpError(400, 'invalid_tiers', 'لكل مستوى حدّ مختلف عن غيره');
  const prev = await getProgram(req.merchantId);
  const design = b.design ? normalizeDesign(b.design) : prev.designN;
  const ent = req.ent || await shopEntitlements(req.merchantId);
  if (design.canvas.on && !ent.features.design && !(prev.designN.canvas && prev.designN.canvas.on)) throw new HttpError(403, 'feature_off', 'التخطيط الحر غير مفعّل في باقتك. تواصل مع إدارة طلّة لتفعيله.');
  if (!ent.features.design) design.canvas.on = false;
  if (!ent.features.tiers && b.tiers.length > 1) throw new HttpError(403, 'feature_off', 'المستويات غير مفعّلة في باقتك.');
  const styleIds = (t) => [t.bannerAssetId, t.stampImageAssetId, t.stampIconAssetId, t.rewardIconAssetId, ...(t.storyAssetIds || [])];
  const ids = [...new Set([design.logoAssetId, ...styleIds(design.base), ...Object.values(design.tiers).flatMap(styleIds), ...canvasAssetIds(design.canvas)].filter(Boolean))];
  if (ids.length) {
    const own = await q('SELECT id FROM assets WHERE merchant_id = $1 AND id = ANY($2::text[])', [req.merchantId, ids]);
    if (own.length !== new Set(ids).size) throw new HttpError(400, 'bad_asset', 'صورة غير موجودة');
  }
  b.theme = design.base.theme; b.color = design.base.houseColor;
  await q('UPDATE programs SET design = $1, stamp_cooldown_min = $3, daily_stamp_limit = $4, points_expiry_days = $5, challenge = $6 WHERE merchant_id = $2',
    [JSON.stringify(design), req.merchantId, b.stampCooldownMin, b.dailyStampLimit, b.pointsExpiryDays, JSON.stringify(b.challenge || prev.challenge || {})]);
  const p = await one(`UPDATE programs SET theme=$1, color=$2, stamps_required=$3, reward_text=$4, points_per_omr=$5, redeem_points=$6, redeem_value=$7,
      cashback_pct=$8, welcome_stamps=$9, tiers=$10, referral_stamps=$12, birthday_stamps=$13, feedback_enabled=$14, updated_at=now() WHERE merchant_id=$11 RETURNING *`,
    [b.theme, b.color, b.stampsRequired, b.rewardText, b.pointsPerOmr, b.redeemPoints, b.redeemValue, b.cashbackPct, b.welcomeStamps, JSON.stringify(tiers), req.merchantId,
      b.referralStamps, b.birthdayStamps, b.feedbackEnabled]);
  const changedLevels = prev.tier_metric !== b.tierMetric || JSON.stringify(sortedTiers(prev.tiers).map((t) => [t.key, Number(t.minPoints)])) !== JSON.stringify(tiers.map((t) => [t.key, Number(t.minPoints)]));
  await q('UPDATE programs SET tier_metric = $1, reward_cost_omr = coalesce($3, reward_cost_omr) WHERE merchant_id = $2', [b.tierMetric, req.merchantId, b.rewardCostOmr ?? null]);
  const moved = changedLevels ? await recomputeTiers(req.merchantId) : 0;
  res.json({ program: { ...p, tier_metric: b.tierMetric }, moved });
}));

// ---------- ratings ----------
r.get('/feedback', F('reviews'), ah(async (req, res) => {
  const rating = Number(req.query.rating) || null;
  const rows = await q(`SELECT f.id, f.rating, f.comment, f.created_at, c.id AS customer_id, c.name AS customer_name, b.name AS branch_name, s.name AS staff_name
    FROM feedback f JOIN customers c ON c.id = f.customer_id LEFT JOIN branches b ON b.id = f.branch_id LEFT JOIN staff s ON s.id = f.staff_id
    WHERE f.merchant_id = $1 AND ($2::int IS NULL OR f.rating = $2) ORDER BY f.created_at DESC LIMIT 100`, [req.merchantId, rating]);
  const sum = await one(`SELECT count(*)::int AS n, coalesce(round(avg(rating)::numeric, 2), 0)::float AS avg,
      count(*) FILTER (WHERE rating = 5)::int AS r5, count(*) FILTER (WHERE rating = 4)::int AS r4, count(*) FILTER (WHERE rating = 3)::int AS r3,
      count(*) FILTER (WHERE rating = 2)::int AS r2, count(*) FILTER (WHERE rating = 1)::int AS r1
    FROM feedback WHERE merchant_id = $1 AND created_at > now() - interval '90 days'`, [req.merchantId]);
  const byBranch = await q(`SELECT b.name, count(*)::int AS n, round(avg(f.rating)::numeric, 2)::float AS avg FROM feedback f JOIN branches b ON b.id = f.branch_id
    WHERE f.merchant_id = $1 AND f.created_at > now() - interval '90 days' GROUP BY b.name ORDER BY avg DESC`, [req.merchantId]);
  const byStaff = await q(`SELECT s.name, count(*)::int AS n, round(avg(f.rating)::numeric, 2)::float AS avg FROM feedback f JOIN staff s ON s.id = f.staff_id
    WHERE f.merchant_id = $1 AND f.created_at > now() - interval '90 days' GROUP BY s.name HAVING count(*) >= 3 ORDER BY avg DESC`, [req.merchantId]);
  res.json({ feedback: rows, summary: sum, byBranch, byStaff });
}));

// ---------- rewards menu ----------
const zReward = z.object({ name: z.string().trim().min(2).max(40), description: z.string().trim().max(120).optional().nullable(), points: z.coerce.number().int().min(1).max(100000), icon: z.enum(REWARD_ICONS).default('gift'), active: z.boolean().default(true) });
r.get('/rewards', F('rewards'), ah(async (req, res) => {
  const stats = await q(`SELECT note AS name, count(*)::int AS n FROM transactions WHERE merchant_id = $1 AND type = 'catalog_redeem' AND created_at > now() - interval '30 days' GROUP BY note`, [req.merchantId]);
  res.json({ rewards: await listRewards(req.merchantId), stats });
}));
r.post('/rewards', F('rewards'), requireOwner, ah(async (req, res) => {
  const b = parse(zReward, req.body);
  res.status(201).json({ reward: await one('INSERT INTO rewards (id, merchant_id, name, description, points, icon, active) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *', [id(), req.merchantId, b.name, b.description || null, b.points, b.icon, b.active]) });
}));
r.put('/rewards/:id', F('rewards'), requireOwner, ah(async (req, res) => {
  const b = parse(zReward, req.body);
  const row = await one('UPDATE rewards SET name=$1, description=$2, points=$3, icon=$4, active=$5 WHERE id=$6 AND merchant_id=$7 RETURNING *', [b.name, b.description || null, b.points, b.icon, b.active, req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ reward: row });
}));
r.delete('/rewards/:id', F('rewards'), requireOwner, ah(async (req, res) => {
  await q('DELETE FROM rewards WHERE id=$1 AND merchant_id=$2', [req.params.id, req.merchantId]);
  res.json({ ok: true });
}));

// ---------- coupons ----------
r.get('/coupons', F('coupons'), ah(async (req, res) => {
  res.json({ batches: await q(`SELECT batch, min(title) AS title, min(kind) AS kind, max(value)::float AS value, min(source) AS source, min(created_at) AS created_at, max(expires_at) AS expires_at,
      count(*)::int AS issued, count(used_at)::int AS used, count(*) FILTER (WHERE used_at IS NULL AND expires_at < now())::int AS expired
    FROM coupons WHERE merchant_id = $1 GROUP BY batch ORDER BY min(created_at) DESC LIMIT 30`, [req.merchantId]) });
}));
r.post('/coupons', F('coupons'), requireOwner, ah(async (req, res) => {
  const b = parse(zCoupon.extend({ audience: z.string().max(40).optional(), customerIds: z.array(z.string()).max(5000).optional() }), req.body);
  if ((b.kind === 'percent' && (b.value <= 0 || b.value > 100)) || (b.kind === 'amount' && b.value <= 0)) throw new HttpError(400, 'bad_value', 'قيمة الخصم غير صحيحة');
  let ids = b.customerIds || [];
  if (!ids.length) {
    const seg = segmentSql(b.audience || 'all');
    ids = (await q(`SELECT c.id FROM customers c WHERE c.merchant_id = $1 AND ${seg.sql}`, [req.merchantId, ...seg.params])).map((x) => x.id);
  } else {
    ids = (await q('SELECT id FROM customers WHERE merchant_id = $1 AND id = ANY($2::text[])', [req.merchantId, ids])).map((x) => x.id);
  }
  if (!ids.length) throw new HttpError(400, 'no_customers', 'لا يوجد عملاء في هذه الفئة');
  res.status(201).json(await issueCoupons(req.merchantId, ids, { ...b, source: b.customerIds ? 'manual' : 'segment:' + (b.audience || 'all') }));
}));

// ---------- automatic messages ----------
r.get('/automations', F('automations'), ah(async (req, res) => {
  const p = await one('SELECT automations FROM programs WHERE merchant_id = $1', [req.merchantId]);
  const stats = await q(`SELECT automation, count(*)::int AS n, count(*) FILTER (WHERE status = 'link')::int AS pending FROM messages WHERE merchant_id = $1 AND automation IS NOT NULL AND created_at > now() - interval '30 days' GROUP BY automation`, [req.merchantId]);
  res.json({ automations: automationsFor(p), stats });
}));
r.put('/automations', F('automations'), requireOwner, ah(async (req, res) => {
  const zA = z.object({ on: z.boolean(), text: z.string().trim().min(5).max(500), couponPct: z.coerce.number().min(0).max(50).optional() });
  const b = parse(z.object(Object.fromEntries(Object.keys(AUTOMATIONS).map((k) => [k, zA.optional()]))), req.body);
  const p = await one('UPDATE programs SET automations = $1 WHERE merchant_id = $2 RETURNING automations', [JSON.stringify(b), req.merchantId]);
  res.json({ automations: automationsFor(p) });
}));
r.get('/outbox', F('campaigns'), ah(async (req, res) => {
  res.json({ messages: await q(`SELECT m.id, m.body, m.link, m.status, m.automation, m.created_at, c.name, c.phone FROM messages m JOIN customers c ON c.id = m.customer_id
    WHERE m.merchant_id = $1 AND m.status = 'link' AND m.created_at > now() - interval '14 days' ORDER BY m.created_at DESC LIMIT 100`, [req.merchantId]) });
}));
r.post('/outbox/:id/done', F('campaigns'), ah(async (req, res) => {
  await q(`UPDATE messages SET status = 'opened' WHERE id = $1 AND merchant_id = $2`, [req.params.id, req.merchantId]);
  res.json({ ok: true });
}));

// ---------- integrations: API keys and webhooks ----------
const EVENTS = ['customer.joined', 'visit.recorded', 'reward.redeemed'];
r.get('/api-keys', F('api'), requireOwner, ah(async (req, res) => res.json({ keys: await q('SELECT id, name, prefix, last_used_at, created_at FROM api_keys WHERE merchant_id = $1 AND revoked_at IS NULL ORDER BY created_at DESC', [req.merchantId]), events: EVENTS })));
r.post('/api-keys', F('api'), requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(40) }), req.body);
  res.status(201).json({ key: await createApiKey(req.merchantId, b.name) });
}));
r.delete('/api-keys/:id', F('api'), requireOwner, ah(async (req, res) => {
  await q('UPDATE api_keys SET revoked_at = now() WHERE id = $1 AND merchant_id = $2', [req.params.id, req.merchantId]);
  res.json({ ok: true });
}));
r.get('/webhooks', F('api'), requireOwner, ah(async (req, res) => res.json({ webhooks: await q('SELECT id, url, events, active, last_status, last_at, created_at FROM webhooks WHERE merchant_id = $1 ORDER BY created_at DESC', [req.merchantId]) })));
r.post('/webhooks', F('api'), requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ url: z.string().url().max(300).refine((u) => u.startsWith('https://'), 'https only'), events: z.array(z.enum(EVENTS)).min(1) }), req.body);
  const secret = 'whsec_' + crypto.randomBytes(18).toString('base64url');
  const row = await one('INSERT INTO webhooks (id, merchant_id, url, events, secret) VALUES ($1,$2,$3,$4,$5) RETURNING id, url, events, active, created_at', [id(), req.merchantId, b.url, b.events, secret]);
  res.status(201).json({ webhook: row, secret });
}));
r.delete('/webhooks/:id', F('api'), requireOwner, ah(async (req, res) => {
  await q('DELETE FROM webhooks WHERE id = $1 AND merchant_id = $2', [req.params.id, req.merchantId]);
  res.json({ ok: true });
}));
r.post('/webhooks/test', F('api'), requireOwner, ah(async (req, res) => {
  await emit(req.merchantId, 'visit.recorded', { test: true, card: { code: 'TEST01', name: 'تجربة', points: 120 } });
  res.json({ ok: true });
}));

// ---------- reports, goals, undo ----------
r.get('/reports', F('reports'), ah(async (req, res) => res.json(await report(req.merchantId, { days: req.query.days, branchId: req.query.branch || null }))));
r.get('/goals', F('reports'), ah(async (req, res) => res.json({ goals: await goalsProgress(req.merchantId) })));
r.put('/goals', F('reports'), requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ members: z.coerce.number().int().min(0).max(1000000).default(0), visits: z.coerce.number().int().min(0).max(10000000).default(0), sales: z.coerce.number().min(0).max(100000000).default(0) }), req.body);
  await q('UPDATE merchants SET goals = $1 WHERE id = $2', [JSON.stringify(b), req.merchantId]);
  res.json({ goals: await goalsProgress(req.merchantId) });
}));
r.post('/activity/:id/undo', requireOwner, ah(async (req, res) => {
  const u = await one('SELECT name FROM users WHERE id = $1', [req.session.uid]);
  res.json(await undoTransaction(req.merchantId, { transactionId: req.params.id, actor: { kind: 'user', id: req.session.uid, name: u ? u.name : 'المالك' } }));
}));
r.get('/audit', ah(async (req, res) => res.json({ audit: await auditLog(req.merchantId) })));

// ---------- activity log ----------
function activityWhere(req) {
  const params = [req.merchantId]; let w = 't.merchant_id = $1';
  const add = (sql, v) => { params.push(v); w += ' AND ' + sql.replace('?', '$' + params.length); };
  if (req.query.type) add('t.type = ?', String(req.query.type));
  if (req.query.branch) add('t.branch_id = ?', String(req.query.branch));
  if (req.query.staff) add('t.staff_id = ?', String(req.query.staff));
  if (req.query.flagged === '1') w += ' AND t.flagged';
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.from || '')) add("(t.created_at AT TIME ZONE 'Asia/Muscat')::date >= ?::date", req.query.from);
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to || '')) add("(t.created_at AT TIME ZONE 'Asia/Muscat')::date <= ?::date", req.query.to);
  return { w, params };
}
const ACT_SQL = (w) => `SELECT t.id, t.type, t.created_at, t.amount_omr, t.points_delta, t.stamps_delta, t.rewards_delta, t.discount_omr, t.cashback_delta, t.flagged, t.note,
  c.name AS customer, c.id AS customer_id, c.code, s.name AS staff, b.name AS branch,
  (t.snapshot IS NOT NULL AND t.type IN ('visit','purchase','reward_redeem','points_redeem','cashback_redeem','catalog_redeem','coupon_redeem') AND t.created_at > now() - interval '7 days'
    AND NOT EXISTS (SELECT 1 FROM transactions l WHERE l.customer_id = t.customer_id AND l.id <> t.id AND l.created_at > t.created_at
      AND NOT (l.type IN ('birthday_gift','challenge_bonus','tier_up') AND l.created_at <= t.created_at + interval '3 seconds'))) AS can_undo
  FROM transactions t JOIN customers c ON c.id = t.customer_id
  LEFT JOIN staff s ON s.id = t.staff_id LEFT JOIN branches b ON b.id = t.branch_id WHERE ${w} ORDER BY t.created_at DESC`;
r.get('/activity', ah(async (req, res) => {
  const { w, params } = activityWhere(req);
  const page = Math.max(1, Number(req.query.page) || 1), size = 50;
  const total = (await one(`SELECT count(*)::int AS n, coalesce(sum(amount_omr),0)::float AS sales, coalesce(sum(discount_omr),0)::float AS discounts FROM transactions t WHERE ${w}`, params));
  const rows = await q(ACT_SQL(w) + ` LIMIT ${size} OFFSET ${(page - 1) * size}`, params);
  res.json({ total: total.n, sales: total.sales, discounts: total.discounts, page, size, rows });
}));
r.get('/activity.csv', F('export'), ah(async (req, res) => {
  const { w, params } = activityWhere(req);
  const rows = await q(ACT_SQL(w) + ' LIMIT 20000', params);
  const esc = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="talla-activity.csv"');
  res.send('\uFEFF' + ['date,type,customer,code,branch,staff,amount_omr,points,stamps,rewards,discount_omr,flagged,note'].concat(rows.map((r) =>
    [new Date(r.created_at).toISOString(), r.type, r.customer, r.code, r.branch, r.staff, r.amount_omr, r.points_delta, r.stamps_delta, r.rewards_delta, r.discount_omr, r.flagged, r.note].map(esc).join(','))).join('\n'));
}));

// ---------- branches ----------
const zBranch = z.object({ name: z.string().trim().min(2).max(60), address: z.string().trim().max(120).optional().nullable(), lat: z.coerce.number().min(-90).max(90).optional().nullable(), lng: z.coerce.number().min(-180).max(180).optional().nullable(), notifyRadius: z.coerce.number().int().min(50).max(1000).default(150), notifyText: z.string().trim().max(80).optional().nullable(), active: z.boolean().default(true) });

r.get('/branches', ah(async (req, res) => {
  res.json({ branches: await q(`SELECT b.*, (SELECT count(*)::int FROM staff s WHERE s.branch_id = b.id AND s.active) AS staff_count,
    (SELECT count(*)::int FROM transactions t WHERE t.branch_id = b.id AND t.type IN ('visit','purchase') AND (t.created_at AT TIME ZONE 'Asia/Muscat')::date = (now() AT TIME ZONE 'Asia/Muscat')::date) AS today
    FROM branches b WHERE b.merchant_id = $1 ORDER BY b.created_at`, [req.merchantId]) });
}));
r.post('/branches', requireOwner, ah(async (req, res) => {
  const b = parse(zBranch, req.body);
  await checkLimit(req.merchantId, 'branches', (await one('SELECT count(*)::int AS n FROM branches WHERE merchant_id = $1', [req.merchantId])).n);
  res.status(201).json({ branch: await one('INSERT INTO branches (id, merchant_id, name, address, lat, lng, notify_radius, notify_text, active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *',
    [id(), req.merchantId, b.name, b.address || null, b.lat ?? null, b.lng ?? null, b.notifyRadius, b.notifyText || null, b.active]) });
}));
r.put('/branches/:id', requireOwner, ah(async (req, res) => {
  const b = parse(zBranch, req.body);
  const row = await one('UPDATE branches SET name=$1, address=$2, lat=$3, lng=$4, notify_radius=$5, notify_text=$6, active=$7 WHERE id=$8 AND merchant_id=$9 RETURNING *',
    [b.name, b.address || null, b.lat ?? null, b.lng ?? null, b.notifyRadius, b.notifyText || null, b.active, req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ branch: row });
}));

// ---------- staff ----------
const zStaff = z.object({ username: zUsername.optional(), password: zPassword.optional(), name: z.string().trim().min(2).max(60), phone: z.string().optional().nullable(), role: z.enum(['cashier', 'manager']), branchId: z.string().nullable().optional(), active: z.boolean().default(true),
  permissions: z.record(z.enum(STAFF_PERM_KEYS), z.boolean()).nullable().optional() });

r.get('/staff', ah(async (req, res) => {
  const rows = await q(`SELECT s.id, s.name, s.username, s.locked_until, s.phone, s.role, s.branch_id, s.active, s.last_seen_at, s.permissions, b.name AS branch,
      (SELECT count(*)::int FROM transactions t WHERE t.staff_id = s.id AND (t.created_at AT TIME ZONE 'Asia/Muscat')::date = (now() AT TIME ZONE 'Asia/Muscat')::date) AS today,
      (SELECT count(*)::int FROM transactions t WHERE t.staff_id = s.id AND t.flagged AND t.created_at > now() - interval '7 days') AS flagged
    FROM staff s LEFT JOIN branches b ON b.id = s.branch_id WHERE s.merchant_id = $1 ORDER BY s.created_at`, [req.merchantId]);
  const ent = req.ent || await shopEntitlements(req.merchantId);
  res.json({ staff: rows.map((x) => ({ ...x, perms: staffPerms(x.role, x.permissions) })), limit: ent.limits.staff, active: rows.filter((x) => x.active).length });
}));
r.post('/staff', requireOwner, ah(async (req, res) => {
  const b = parse(zStaff, req.body);
  if (!b.username) throw new HttpError(400, 'username', 'اختر اسم مستخدم للموظف');
  if (b.active) await checkLimit(req.merchantId, 'staff', (await one('SELECT count(*)::int AS n FROM staff WHERE merchant_id = $1 AND active', [req.merchantId])).n);
  if (await one('SELECT 1 FROM staff WHERE lower(username) = $1', [b.username])) throw new HttpError(409, 'username_taken', 'اسم المستخدم مستخدم. جرّب اسماً آخر مثل ' + b.username + '.' + (await one('SELECT slug FROM merchants WHERE id=$1', [req.merchantId])).slug.split('-')[0]);
  const pass = b.password || tempPassword();
  // the employee replaces this password with their own at first sign-in
  const row = await one('INSERT INTO staff (id, merchant_id, branch_id, name, phone, role, username, password_hash, must_change, active) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,true,$9) RETURNING id, name, username, role, branch_id, active',
    [id(), req.merchantId, b.branchId || null, b.name, b.phone ? normPhone(b.phone) : null, b.role, b.username, await hashPassword(pass), b.active]);
  res.status(201).json({ staff: row, password: pass });
}));
r.put('/staff/:id', requireOwner, ah(async (req, res) => {
  const b = parse(zStaff, req.body);
  const cur = await one('SELECT active, username FROM staff WHERE id = $1 AND merchant_id = $2', [req.params.id, req.merchantId]);
  if (!cur) throw new HttpError(404, 'not_found');
  if (!cur.active && b.active) await checkLimit(req.merchantId, 'staff', (await one('SELECT count(*)::int AS n FROM staff WHERE merchant_id = $1 AND active', [req.merchantId])).n);
  const uname = b.username || cur.username;
  if (b.username && b.username !== cur.username && await one('SELECT 1 FROM staff WHERE lower(username) = $1 AND id <> $2', [b.username, req.params.id])) throw new HttpError(409, 'username_taken', 'اسم المستخدم مستخدم. جرّب اسماً آخر.');
  // turning an account off or renaming its login signs the employee out everywhere
  const bump = (cur.active && !b.active) || uname !== cur.username;
  const row = await one(`UPDATE staff SET name=$1, phone=$2, role=$3, branch_id=$4, active=$5, permissions = CASE WHEN $8::boolean THEN $9::jsonb ELSE permissions END,
      username=$10, pw_version = pw_version + $11 WHERE id=$6 AND merchant_id=$7 RETURNING id, name, username, role, branch_id, active, permissions`,
    [b.name, b.phone ? normPhone(b.phone) : null, b.role, b.branchId || null, b.active, req.params.id, req.merchantId, b.permissions !== undefined, b.permissions ? JSON.stringify(b.permissions) : null, uname, bump ? 1 : 0]);
  res.json({ staff: row });
}));
/** The owner sets a new temporary password; the employee is signed out and must choose their own. */
r.post('/staff/:id/reset-password', requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ password: zPassword.optional() }), req.body || {});
  const pass = b.password || tempPassword();
  const row = await one('UPDATE staff SET password_hash=$1, must_change=true, failed_logins=0, locked_until=NULL, pw_version = pw_version + 1 WHERE id=$2 AND merchant_id=$3 RETURNING id, name, username',
    [await hashPassword(pass), req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ staff: row, password: pass });
}));

const zCoupon = z.object({ title: z.string().trim().min(2).max(50), kind: z.enum(['percent', 'amount', 'item']), value: z.coerce.number().min(0).max(1000).default(0), minBill: z.coerce.number().min(0).max(1000).default(0), days: z.coerce.number().int().min(0).max(365).default(14) });

// ---------- customers ----------
const SORT = { last: 'c.last_visit_at DESC NULLS LAST', points: 'c.points DESC', visits: 'c.visits DESC', name: 'c.name ASC', joined: 'c.joined_at DESC' };

r.get('/customers', ah(async (req, res) => {
  const seg = segmentSql(String(req.query.segment || 'all'));
  const sort = SORT[req.query.sort] ? req.query.sort : 'last';
  const page = Math.max(1, Number(req.query.page) || 1), size = 25;
  const term = String(req.query.q || '').trim();
  const params = [req.merchantId, ...seg.params];
  let where = 'c.merchant_id = $1 AND ' + seg.sql;
  if (term) { const k = params.length; params.push('%' + term + '%', '%' + term.replace(/\D/g, '') + '%', term); where += ` AND (c.name ILIKE $${k + 1} OR ($${k + 2} <> '%%' AND c.phone LIKE $${k + 2}) OR c.code = upper($${k + 3}))`; }
  const total = (await one(`SELECT count(*)::int AS n FROM customers c WHERE ${where}`, params)).n;
  const rows = await q(`SELECT c.* FROM customers c WHERE ${where} ORDER BY ${SORT[sort]} LIMIT ${size} OFFSET ${(page - 1) * size}`, params);
  const program = await getProgram(req.merchantId);
  const counts = await one(`SELECT ${Object.entries(SEGMENTS).map(([k, v]) => `count(*) FILTER (WHERE ${v})::int AS ${k}`).join(', ')} FROM customers c WHERE c.merchant_id = $1`, [req.merchantId]);
  const tags = await q('SELECT t AS tag, count(*)::int AS n FROM customers, unnest(tags) t WHERE merchant_id = $1 GROUP BY t ORDER BY n DESC LIMIT 20', [req.merchantId]);
  res.json({ total, page, size, counts, tags, customers: rows.map((c) => ({ ...cardView(c, program), smart: smartScore(c), tags: c.tags })) });
}));

r.post('/customers', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string(), birthday: z.string().optional().nullable() }), req.body);
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'رقم الهاتف غير صحيح');
  if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [req.merchantId, phone])) throw new HttpError(409, 'exists', 'هذا الرقم مسجّل بالفعل');
  const c = await createCustomer(req.merchantId, { name: b.name, phone, birthday: b.birthday || null, source: 'console' });
  const card = cardView(c, await getProgram(req.merchantId));
  afterJoin(req.merchantId, c, card);
  res.status(201).json({ customer: card });
}));

r.get('/customers/:id', ah(async (req, res) => {
  const c = await one('SELECT * FROM customers WHERE id=$1 AND merchant_id=$2', [req.params.id, req.merchantId]);
  if (!c) throw new HttpError(404, 'not_found');
  const fb = await q('SELECT rating, comment, created_at FROM feedback WHERE customer_id = $1 ORDER BY created_at DESC LIMIT 5', [c.id]);
  res.json({ customer: { ...cardView(c, await getProgram(req.merchantId)), smart: smartScore(c), tags: c.tags, notes: c.notes },
    history: await recentTransactions(req.merchantId, c.id, 30), coupons: await activeCoupons(c.id), feedback: fb });
}));

r.put('/customers/:id', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string(), birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable().or(z.literal('')),
    tags: z.array(z.string().trim().min(1).max(30)).max(12).default([]), notes: z.string().trim().max(1000).optional().nullable(), whatsappOptIn: z.boolean().optional() }), req.body);
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'رقم الهاتف غير صحيح');
  const clash = await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2 AND id<>$3', [req.merchantId, phone, req.params.id]);
  if (clash) throw new HttpError(409, 'exists', 'هذا الرقم مسجّل لعميل آخر');
  const row = await one(`UPDATE customers SET name=$1, phone=$2, birthday=$3, tags=$4, notes=$5, whatsapp_opt_in=coalesce($6, whatsapp_opt_in) WHERE id=$7 AND merchant_id=$8 RETURNING *`,
    [b.name, phone, b.birthday || null, [...new Set(b.tags)], b.notes || null, b.whatsappOptIn ?? null, req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ customer: cardView(row, await getProgram(req.merchantId)) });
}));

r.delete('/customers/:id', requireOwner, ah(async (req, res) => {
  const row = await one('DELETE FROM customers WHERE id=$1 AND merchant_id=$2 RETURNING id', [req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ ok: true });
}));

/** Import members from CSV rows already parsed in the browser: [{name, phone, birthday?, points?, stamps?, tags?}] */
r.post('/customers/import', F('export'), requireOwner, ah(async (req, res) => {
  const b = parse(z.object({ rows: z.array(z.object({ name: z.string().trim().min(1).max(60), phone: z.string().max(30), birthday: z.string().max(10).optional().nullable(),
    points: z.coerce.number().int().min(0).max(1000000).optional(), stamps: z.coerce.number().int().min(0).max(19).optional(), tags: z.string().max(200).optional().nullable() })).min(1).max(2000) }), req.body);
  let added = 0, skipped = 0; const errors = [];
  for (const [i, row] of b.rows.entries()) {
    const phone = normPhone(row.phone);
    if (!phone) { skipped++; if (errors.length < 10) errors.push({ row: i + 2, error: 'رقم غير صحيح' }); continue; }
    if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [req.merchantId, phone])) { skipped++; continue; }
    const bd = /^\d{4}-\d{2}-\d{2}$/.test(row.birthday || '') ? row.birthday : null;
    const c = await createCustomer(req.merchantId, { name: row.name, phone, birthday: bd, source: 'import', whatsappOptIn: true });
    const tags = (row.tags || '').split(/[,،;|]/).map((t) => t.trim()).filter(Boolean).slice(0, 12);
    if (row.points || row.stamps || tags.length) await q('UPDATE customers SET points = points + $1, lifetime_points = lifetime_points + $1, stamps = least(stamps + $2, 19), tags = $3 WHERE id = $4', [row.points || 0, row.stamps || 0, tags, c.id]);
    added++;
  }
  res.json({ added, skipped, errors });
}));

r.post('/customers/:id/coupon', F('coupons'), requireOwner, ah(async (req, res) => {
  const b = parse(zCoupon, req.body);
  const c = await one('SELECT id FROM customers WHERE id=$1 AND merchant_id=$2', [req.params.id, req.merchantId]);
  if (!c) throw new HttpError(404, 'not_found');
  res.status(201).json(await issueCoupons(req.merchantId, [c.id], { ...b, source: 'manual' }));
}));

r.post('/customers/:id/adjust', ah(async (req, res) => {
  const b = parse(z.object({ points: z.coerce.number().int().min(-100000).max(100000).default(0), stamps: z.coerce.number().int().min(-20).max(20).default(0), rewards: z.coerce.number().int().min(-10).max(10).default(0), note: z.string().trim().min(3).max(120) }), req.body);
  res.json(await adjustCustomer(req.merchantId, { customerId: req.params.id, ...b }));
}));

r.post('/customers/:id/whatsapp', F('campaigns'), ah(async (req, res) => {
  const b = parse(z.object({ text: z.string().trim().min(2).max(700) }), req.body);
  const c = await one('SELECT * FROM customers WHERE id=$1 AND merchant_id=$2', [req.params.id, req.merchantId]);
  if (!c) throw new HttpError(404, 'not_found');
  const m = await one('SELECT * FROM merchants WHERE id=$1', [req.merchantId]);
  res.json(await sendWhatsapp({ merchant: m, customers: [{ ...c, whatsapp_opt_in: true }], text: b.text }));
}));

r.get('/customers.csv', F('export'), ah(async (req, res) => {
  const rows = await q('SELECT name, phone, tier, points, stamps, rewards, visits, total_spent, last_visit_at, joined_at FROM customers WHERE merchant_id=$1 ORDER BY joined_at', [req.merchantId]);
  const esc = (v) => '"' + String(v ?? '').replaceAll('"', '""') + '"';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="talla-customers.csv"');
  res.send('﻿' + ['name,phone,tier,points,stamps,rewards,visits,total_spent_omr,last_visit,joined'].concat(rows.map((r) => Object.values(r).map(esc).join(','))).join('\n'));
}));

// ---------- campaigns ----------
const zCampaign = z.object({
  name: z.string().trim().min(2).max(60), kind: z.enum(['multiplier', 'bonus_stamp', 'message']),
  multiplier: z.coerce.number().min(1).max(5).default(2), bonusStamps: z.coerce.number().int().min(0).max(5).default(0),
  audience: z.enum(['all', 'premium', 'at_risk', 'new']).default('all'), weekdays: z.array(z.number().int().min(0).max(6)).default([]),
  startHour: z.coerce.number().int().min(0).max(23).nullable().optional(), endHour: z.coerce.number().int().min(1).max(24).nullable().optional(),
  startsAt: z.string().optional().nullable(), endsAt: z.string().optional().nullable(),
  message: z.string().trim().max(500).optional().nullable(), sendWallet: z.boolean().default(true), sendWhatsapp: z.boolean().default(false)
});

r.get('/campaigns', F('campaigns'), ah(async (req, res) => {
  res.json({ campaigns: await q(`SELECT k.*,
      (SELECT count(*)::int FROM transactions t WHERE t.campaign_id = k.id) AS uses,
      (SELECT count(DISTINCT t.customer_id)::int FROM transactions t WHERE t.campaign_id = k.id) AS customers,
      (SELECT coalesce(sum(t.amount_omr),0) FROM transactions t WHERE t.campaign_id = k.id) AS sales,
      (SELECT count(*)::int FROM messages m WHERE m.campaign_id = k.id) AS messages
    FROM campaigns k WHERE k.merchant_id = $1 ORDER BY k.created_at DESC`, [req.merchantId]) });
}));
r.post('/campaigns', F('campaigns'), ah(async (req, res) => {
  const b = parse(zCampaign, req.body);
  res.status(201).json({ campaign: await one(`INSERT INTO campaigns (id, merchant_id, name, kind, multiplier, bonus_stamps, audience, weekdays, start_hour, end_hour, starts_at, ends_at, message, send_wallet, send_whatsapp)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,coalesce($11::timestamptz, now()),$12,$13,$14,$15) RETURNING *`,
    [id(), req.merchantId, b.name, b.kind, b.multiplier, b.bonusStamps, b.audience, b.weekdays, b.startHour ?? null, b.endHour ?? null, b.startsAt || null, b.endsAt || null, b.message || null, b.sendWallet, b.sendWhatsapp]) });
}));
r.post('/campaigns/:id/status', F('campaigns'), ah(async (req, res) => {
  const b = parse(z.object({ status: z.enum(['active', 'paused', 'ended']) }), req.body);
  const row = await one('UPDATE campaigns SET status=$1 WHERE id=$2 AND merchant_id=$3 RETURNING *', [b.status, req.params.id, req.merchantId]);
  if (!row) throw new HttpError(404, 'not_found');
  res.json({ campaign: row });
}));
r.post('/campaigns/:id/send', F('campaigns'), ah(async (req, res) => {
  const k = await one('SELECT * FROM campaigns WHERE id=$1 AND merchant_id=$2', [req.params.id, req.merchantId]);
  if (!k) throw new HttpError(404, 'not_found');
  if (!k.message) throw new HttpError(400, 'no_message', 'اكتب نص الرسالة أولاً');
  const where = { all: 'TRUE', premium: "tier <> 'regular'", at_risk: "last_visit_at < now() - interval '30 days'", new: "joined_at > now() - interval '30 days'" }[k.audience];
  const customers = await q(`SELECT * FROM customers WHERE merchant_id=$1 AND ${where} ORDER BY last_visit_at DESC NULLS LAST LIMIT 1000`, [req.merchantId]);
  const m = await one('SELECT * FROM merchants WHERE id=$1', [req.merchantId]);
  res.json(await sendWhatsapp({ merchant: m, customers, text: k.message, campaignId: k.id }));
}));

// ---------- dashboard, insights, AI ----------
r.get('/dashboard', ah(async (req, res) => res.json(await dashboard(req.merchantId, req.query.days))));
r.get('/insights', ah(async (req, res) => res.json({ insights: await insights(req.merchantId) })));
r.post('/assistant', ah(async (req, res) => {
  const b = parse(z.object({ question: z.string().trim().min(2).max(500) }), req.body);
  const m = await one('SELECT name FROM merchants WHERE id=$1', [req.merchantId]);
  res.json(await askAssistant(req.merchantId, b.question, m.name));
}));
r.get('/integrations', ah(async (req, res) => {
  const ai = await aiSettings();
  res.json({ apple: appleReady(), google: googleReady(), whatsapp: whatsappReady(), ai: ai.configured && ai.enabled && req.ent.ai.enabled });
}));

export default r;
