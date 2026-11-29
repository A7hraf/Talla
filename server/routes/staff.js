// Cashier screen API: find a member, then add a visit or redeem.
import { Router } from 'express';
import { z } from 'zod';
import { one } from '../db.js';
import { ah, parse, HttpError, zMoney } from '../lib/util.js';
import { requireStaffOrUser } from '../auth.js';
import { findCustomer, getProgram, cardView, recordVisit, redeemReward, redeemPoints, redeemCashback, recentTransactions, createCustomer } from '../lib/cards.js';
import { normPhone } from '../lib/util.js';
import { bestCampaign } from '../lib/loyalty.js';
import { q } from '../db.js';
import { listRewards, activeCoupons, redeemCatalog, redeemCoupon } from '../lib/extras.js';
import { afterVisit, afterJoin, emit } from '../lib/automations.js';
import { undoTransaction, STAFF_UNDO_MINUTES } from '../lib/undo.js';
import { requireActiveShop } from '../lib/platform.js';
import { staffPerms, STAFF_PERM_KEYS } from '../../shared/plans.js';

const r = Router();
r.use(requireStaffOrUser);
r.use(requireActiveShop);
/** What this person may do here: the owner and managers everything, staff what the owner allowed. */
r.use(ah(async (req, res, next) => {
  if (req.session.kind === 'staff') {
    const st = await one('SELECT role, permissions, active FROM staff WHERE id = $1 AND merchant_id = $2', [req.session.sid, req.merchantId]);
    if (!st || !st.active) return res.status(401).json({ error: 'unauthorized', message: 'حسابك غير مفعّل' });
    req.perms = staffPerms(st.role, st.permissions);
  } else req.perms = Object.fromEntries(STAFF_PERM_KEYS.map((k) => [k, true]));
  next();
}));
const P = (perm, feature) => (req, res, next) => {
  if (!req.perms[perm]) return res.status(403).json({ error: 'no_permission', message: 'ليست لديك صلاحية لهذه العملية. اطلبها من صاحب المحل.' });
  if (feature && !req.ent.features[feature]) return res.status(403).json({ error: 'feature_off', message: 'هذه الميزة غير مفعّلة في باقة المحل.' });
  next();
};
const maskPhone = (p) => (p ? p.slice(0, 4) + '••••' + p.slice(-3) : p);

const who = (req) => ({ staffId: req.session.kind === 'staff' ? req.session.sid : null, branchId: req.body.branchId || req.session.bid || null });

const actorOf = async (req) => (req.session.kind === 'staff'
  ? { kind: 'staff', id: req.session.sid, name: (await one('SELECT name FROM staff WHERE id = $1', [req.session.sid]) || {}).name }
  : { kind: 'user', id: req.session.uid, name: (await one('SELECT name FROM users WHERE id = $1', [req.session.uid]) || {}).name });

r.get('/me', ah(async (req, res) => res.json({ perms: req.perms, kind: req.session.kind, features: req.ent.features })));
r.get('/lookup', ah(async (req, res) => {
  const raw = String(req.query.q || '').trim();
  // Last 4 digits of the phone: list matches if more than one.
  if (/^\d{4}$/.test(raw)) {
    const m = await q(`SELECT id, name, code, phone, tier, last_visit_at FROM customers WHERE merchant_id = $1 AND right(phone, 4) = $2 ORDER BY last_visit_at DESC NULLS LAST LIMIT 8`, [req.merchantId, raw]);
    if (m.length > 1) return res.json({ candidates: m.map((x) => ({ ...x, phone: '••••' + x.phone.slice(-4) })) });
    if (m.length === 1) req.query.q = m[0].code;
  }
  const c = await findCustomer(req.merchantId, req.query.q);
  if (!c) throw new HttpError(404, 'not_found', 'لم نجد عميلاً بهذا الرمز أو الرقم');
  const program = await getProgram(req.merchantId);
  const campaigns = await q(`SELECT * FROM campaigns WHERE merchant_id=$1 AND status='active'`, [req.merchantId]);
  const live = bestCampaign(campaigns, c);
  const view = cardView(c, program);
  if (!req.perms.phone && view.phone) view.phone = maskPhone(view.phone);
  res.json({ perms: req.perms, card: view, program: { pointsPerOmr: program.points_per_omr, redeemPoints: program.redeem_points, redeemValue: Number(program.redeem_value), cashbackPct: Number(program.cashback_pct) },
    liveCampaign: live ? { name: live.name, kind: live.kind, multiplier: live.multiplier, bonusStamps: live.bonus_stamps } : null,
    history: (await recentTransactions(req.merchantId, c.id, req.perms.history ? 6 : 1)).map((t, i) => ({ ...t, snapshot: undefined,
      canUndo: i === 0 && Boolean(t.snapshot) && (req.session.kind !== 'staff' || (t.staff_id === req.session.sid && Date.now() - new Date(t.created_at) < STAFF_UNDO_MINUTES * 60000)) })),
    rewardsMenu: await listRewards(req.merchantId, true), coupons: await activeCoupons(c.id),
    notes: c.notes || null, tags: c.tags || [] });
}));

r.post('/visit', P('visit'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), amountOmr: zMoney.default(0), branchId: z.string().optional().nullable() }), req.body);
  if (b.branchId && !(await one('SELECT 1 FROM branches WHERE id=$1 AND merchant_id=$2', [b.branchId, req.merchantId]))) throw new HttpError(400, 'bad_branch');
  const out = await recordVisit(req.merchantId, { customerId: b.customerId, amountOmr: b.amountOmr, ...who(req) });
  afterVisit(req.merchantId, out, b.amountOmr);
  res.json(out);
}));

r.post('/redeem-reward', P('redeemReward'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string() }), req.body);
  const out = await redeemReward(req.merchantId, { customerId: b.customerId, ...who(req) });
  emit(req.merchantId, 'reward.redeemed', { code: out.card.code, name: out.card.name, rewardsLeft: out.card.rewards }).catch(() => {});
  res.json(out);
}));

r.post('/redeem-points', P('redeemPoints', 'points'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), omr: zMoney }), req.body);
  res.json(await redeemPoints(req.merchantId, { customerId: b.customerId, omr: b.omr, ...who(req) }));
}));

r.post('/redeem-cashback', P('redeemCashback', 'cashback'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), omr: zMoney }), req.body);
  res.json(await redeemCashback(req.merchantId, { customerId: b.customerId, omr: b.omr, ...who(req) }));
}));

r.post('/customers', P('register'), ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string() }), req.body);
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'رقم الهاتف غير صحيح');
  if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [req.merchantId, phone])) throw new HttpError(409, 'exists', 'هذا الرقم مسجّل بالفعل. ابحث عنه بالرقم.');
  const c = await createCustomer(req.merchantId, { name: b.name, phone, source: 'counter' });
  const card = cardView(c, await getProgram(req.merchantId));
  afterJoin(req.merchantId, c, card);
  res.status(201).json({ card });
}));

r.post('/redeem-catalog', P('redeemCatalog', 'rewards'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), rewardId: z.string(), branchId: z.string().optional().nullable() }), req.body);
  res.json(await redeemCatalog(req.merchantId, { customerId: b.customerId, rewardId: b.rewardId, ...who(req) }));
}));

r.post('/redeem-coupon', P('redeemCoupon', 'coupons'), ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), couponId: z.string(), billOmr: zMoney.default(0), branchId: z.string().optional().nullable() }), req.body);
  res.json(await redeemCoupon(req.merchantId, { customerId: b.customerId, couponId: b.couponId, billOmr: b.billOmr, ...who(req) }));
}));

r.post('/undo', P('undo'), ah(async (req, res) => {
  const b = parse(z.object({ transactionId: z.string().max(40) }), req.body);
  res.json(await undoTransaction(req.merchantId, { transactionId: b.transactionId, actor: await actorOf(req) }));
}));

/** My shift today: what I recorded, and the last members I served (to reopen fast). */
r.get('/today', P('shift'), ah(async (req, res) => {
  const staffId = req.session.kind === 'staff' ? req.session.sid : null;
  const where = `t.merchant_id = $1 AND (t.created_at AT TIME ZONE 'Asia/Muscat')::date = (now() AT TIME ZONE 'Asia/Muscat')::date AND ($2::text IS NULL OR t.staff_id = $2)`;
  const s = await one(`SELECT count(*) FILTER (WHERE t.type IN ('visit','purchase'))::int AS visits, coalesce(sum(t.amount_omr),0)::float AS sales,
      count(*) FILTER (WHERE t.type IN ('reward_redeem','catalog_redeem','coupon_redeem'))::int AS rewards, count(DISTINCT t.customer_id)::int AS customers
    FROM transactions t WHERE ${where}`, [req.merchantId, staffId]);
  const joined = await one(`SELECT count(*)::int AS n FROM customers WHERE merchant_id = $1 AND source = 'counter' AND (joined_at AT TIME ZONE 'Asia/Muscat')::date = (now() AT TIME ZONE 'Asia/Muscat')::date`, [req.merchantId]);
  const recent = await q(`SELECT DISTINCT ON (c.id) c.id, c.name, c.code, c.tier, t.created_at FROM transactions t JOIN customers c ON c.id = t.customer_id WHERE ${where} AND t.type IN ('visit','purchase') ORDER BY c.id, t.created_at DESC`, [req.merchantId, staffId]);
  recent.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  res.json({ ...s, joined: joined.n, recent: recent.slice(0, 8) });
}));

r.get('/branches', ah(async (req, res) => {
  res.json({ branches: await q('SELECT id, name FROM branches WHERE merchant_id=$1 AND active ORDER BY created_at', [req.merchantId]) });
}));

export default r;
