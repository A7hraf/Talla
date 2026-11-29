// Public REST API for POS systems and integrations. Auth: "Authorization: Bearer tk_live_…".
import { Router } from 'express';
import { z } from 'zod';
import rateLimit from 'express-rate-limit';
import { one, q } from '../db.js';
import { ah, parse, HttpError, normPhone, zMoney } from '../lib/util.js';
import { findCustomer, getProgram, cardView, recordVisit, redeemReward, createCustomer } from '../lib/cards.js';
import { findApiKey, afterVisit, afterJoin, emit } from '../lib/automations.js';
import { shopEntitlements } from '../lib/platform.js';

const r = Router();
r.use(rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false }));
r.use(ah(async (req, res, next) => {
  const key = String(req.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const row = await findApiKey(key);
  if (!row) throw new HttpError(401, 'unauthorized', 'Missing or invalid API key');
  req.merchantId = row.merchant_id; req.apiKey = row;
  const ent = await shopEntitlements(row.merchant_id);
  if (ent.status === 'suspended') return res.status(403).json({ error: 'suspended' });
  if (!ent.features.api) return res.status(403).json({ error: 'feature_off', message: 'API access is not enabled for this business' });
  next();
}));

const view = (card) => ({ id: card.id, code: card.code, name: card.name, phone: card.phone, tier: card.tier, tierName: card.tierName, points: card.points,
  pointsValueOmr: card.pointsValueOmr, stamps: card.stamps, stampsRequired: card.stampsRequired, rewards: card.rewards, cashback: card.cashback, visits: card.visits, lastVisitAt: card.lastVisitAt });

async function branchOk(req, branchId) {
  if (branchId && !(await one('SELECT 1 FROM branches WHERE id=$1 AND merchant_id=$2', [branchId, req.merchantId]))) throw new HttpError(400, 'bad_branch', 'Unknown branchId');
}

r.get('/me', ah(async (req, res) => {
  const m = await one('SELECT name, slug FROM merchants WHERE id = $1', [req.merchantId]);
  res.json({ merchant: m, branches: await q('SELECT id, name FROM branches WHERE merchant_id = $1 AND active ORDER BY created_at', [req.merchantId]) });
}));

r.get('/customers/lookup', ah(async (req, res) => {
  const c = await findCustomer(req.merchantId, req.query.q);
  if (!c) throw new HttpError(404, 'not_found', 'No member with that code or phone');
  res.json({ customer: view(cardView(c, await getProgram(req.merchantId))) });
}));

r.post('/customers', ah(async (req, res) => {
  const b = parse(z.object({ name: z.string().trim().min(2).max(60), phone: z.string(), birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable() }), req.body);
  const phone = normPhone(b.phone);
  if (!phone) throw new HttpError(400, 'bad_phone', 'Invalid phone');
  const ex = await one('SELECT * FROM customers WHERE merchant_id=$1 AND phone=$2', [req.merchantId, phone]);
  if (ex) return res.json({ customer: view(cardView(ex, await getProgram(req.merchantId))), created: false });
  const c = await createCustomer(req.merchantId, { name: b.name, phone, birthday: b.birthday || null, source: 'api' });
  const card = cardView(c, await getProgram(req.merchantId));
  afterJoin(req.merchantId, c, card);
  res.status(201).json({ customer: view(card), created: true });
}));

r.post('/visits', ah(async (req, res) => {
  const b = parse(z.object({ customer: z.string().min(3).max(40), amountOmr: zMoney.default(0), branchId: z.string().optional().nullable(), reference: z.string().max(60).optional() }), req.body);
  await branchOk(req, b.branchId);
  const c = await findCustomer(req.merchantId, b.customer);
  if (!c) throw new HttpError(404, 'not_found', 'No member with that code or phone');
  const out = await recordVisit(req.merchantId, { customerId: c.id, amountOmr: b.amountOmr, branchId: b.branchId || null, note: b.reference ? 'pos:' + b.reference : 'pos' });
  afterVisit(req.merchantId, out, b.amountOmr);
  res.status(201).json({ customer: view(out.card), pointsAdded: out.result.pointsDelta, stampsAdded: 1 + (out.result.bonusStamps || 0), rewardReady: out.card.rewards > 0, tierChanged: out.result.tierChanged });
}));

r.post('/rewards/redeem', ah(async (req, res) => {
  const b = parse(z.object({ customer: z.string().min(3).max(40), branchId: z.string().optional().nullable() }), req.body);
  await branchOk(req, b.branchId);
  const c = await findCustomer(req.merchantId, b.customer);
  if (!c) throw new HttpError(404, 'not_found');
  const out = await redeemReward(req.merchantId, { customerId: c.id, branchId: b.branchId || null });
  emit(req.merchantId, 'reward.redeemed', { code: out.card.code, name: out.card.name, rewardsLeft: out.card.rewards });
  res.json({ customer: view(out.card) });
}));

export default r;
