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

const r = Router();
r.use(requireStaffOrUser);

const who = (req) => ({ staffId: req.session.kind === 'staff' ? req.session.sid : null, branchId: req.body.branchId || req.session.bid || null });

r.get('/lookup', ah(async (req, res) => {
  const c = await findCustomer(req.merchantId, req.query.q);
  if (!c) throw new HttpError(404, 'not_found', 'لم نجد عميلاً بهذا الرمز أو الرقم');
  const program = await getProgram(req.merchantId);
  const campaigns = await q(`SELECT * FROM campaigns WHERE merchant_id=$1 AND status='active'`, [req.merchantId]);
  const live = bestCampaign(campaigns, c);
  res.json({ card: cardView(c, program), program: { pointsPerOmr: program.points_per_omr, redeemPoints: program.redeem_points, redeemValue: Number(program.redeem_value), cashbackPct: Number(program.cashback_pct) },
    liveCampaign: live ? { name: live.name, kind: live.kind, multiplier: live.multiplier, bonusStamps: live.bonus_stamps } : null,
    history: (await recentTransactions(req.merchantId, c.id, 6)),
    rewardsMenu: await listRewards(req.merchantId, true), coupons: await activeCoupons(c.id),
    notes: c.notes || null, tags: c.tags || [] });
}));

r.post('/visit', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), amountOmr: zMoney.default(0), branchId: z.string().optional().nullable() }), req.body);
  if (b.branchId && !(await one('SELECT 1 FROM branches WHERE id=$1 AND merchant_id=$2', [b.branchId, req.merchantId]))) throw new HttpError(400, 'bad_branch');
  const out = await recordVisit(req.merchantId, { customerId: b.customerId, amountOmr: b.amountOmr, ...who(req) });
  afterVisit(req.merchantId, out, b.amountOmr);
  res.json(out);
}));

r.post('/redeem-reward', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string() }), req.body);
  const out = await redeemReward(req.merchantId, { customerId: b.customerId, ...who(req) });
  emit(req.merchantId, 'reward.redeemed', { code: out.card.code, name: out.card.name, rewardsLeft: out.card.rewards }).catch(() => {});
  res.json(out);
}));

r.post('/redeem-points', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), omr: zMoney }), req.body);
  res.json(await redeemPoints(req.merchantId, { customerId: b.customerId, omr: b.omr, ...who(req) }));
}));

r.post('/redeem-cashback', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), omr: zMoney }), req.body);
  res.json(await redeemCashback(req.merchantId, { customerId: b.customerId, omr: b.omr, ...who(req) }));
}));

r.post('/customers', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string() }), req.body);
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'رقم الهاتف غير صحيح');
  if (await one('SELECT 1 FROM customers WHERE merchant_id=$1 AND phone=$2', [req.merchantId, phone])) throw new HttpError(409, 'exists', 'هذا الرقم مسجّل بالفعل. ابحث عنه بالرقم.');
  const c = await createCustomer(req.merchantId, { name: b.name, phone, source: 'counter' });
  const card = cardView(c, await getProgram(req.merchantId));
  afterJoin(req.merchantId, c, card);
  res.status(201).json({ card });
}));

r.post('/redeem-catalog', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), rewardId: z.string(), branchId: z.string().optional().nullable() }), req.body);
  res.json(await redeemCatalog(req.merchantId, { customerId: b.customerId, rewardId: b.rewardId, ...who(req) }));
}));

r.post('/redeem-coupon', ah(async (req, res) => {
  const b = parse(z.object({ customerId: z.string(), couponId: z.string(), billOmr: zMoney.default(0), branchId: z.string().optional().nullable() }), req.body);
  res.json(await redeemCoupon(req.merchantId, { customerId: b.customerId, couponId: b.couponId, billOmr: b.billOmr, ...who(req) }));
}));

r.get('/branches', ah(async (req, res) => {
  res.json({ branches: await q('SELECT id, name FROM branches WHERE merchant_id=$1 AND active ORDER BY created_at', [req.merchantId]) });
}));

export default r;
