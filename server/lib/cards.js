import { one, q, tx, id, token, shortCode } from '../db.js';
import { HttpError } from './util.js';
import {
  sortedTiers, tierFor, nextTier, stampsRequired, pointsValue, stripIndex,
  computeVisit, computePointsRedeem, computeCashbackRedeem, bestCampaign, DEFAULT_TIERS
} from './loyalty.js';

export const THEMES = ['house', 'cups', 'car', 'cake'];
export const COLORS = ['teal', 'coral', 'blue'];

export async function getProgram(merchantId, c = { one }) {
  const p = await c.one('SELECT * FROM programs WHERE merchant_id = $1', [merchantId]);
  if (!p) throw new HttpError(404, 'no_program');
  if (!Array.isArray(p.tiers) || !p.tiers.length) p.tiers = DEFAULT_TIERS;
  return p;
}

export function stripUrl(program, idx) {
  const folder = program.theme === 'house' ? 'house-' + (COLORS.includes(program.color) ? program.color : 'teal') : program.theme;
  return '/strips/' + folder + '/' + idx + '.jpg';
}

/** Everything a screen needs about a member's card, computed from the program rules. */
export function cardView(c, program) {
  const tiers = sortedTiers(program.tiers);
  const tier = tiers.find((t) => t.key === c.tier) || tierFor(tiers, c.lifetime_points);
  const required = stampsRequired(program, tier.key);
  const nt = nextTier(tiers, c.lifetime_points);
  return {
    id: c.id, name: c.name, phone: c.phone, code: c.code, cardToken: c.card_token,
    tier: tier.key, tierName: tier.name, multiplier: tier.multiplier,
    points: c.points, lifetimePoints: c.lifetime_points, pointsValueOmr: pointsValue(program, c.points),
    stamps: c.stamps, stampsRequired: required, rewards: c.rewards, rewardText: program.reward_text,
    cashback: Number(c.cashback), visits: c.visits, totalSpent: Number(c.total_spent),
    lastVisitAt: c.last_visit_at, joinedAt: c.joined_at, birthday: c.birthday, whatsappOptIn: c.whatsapp_opt_in,
    nextTier: nt ? { key: nt.tier.key, name: nt.tier.name, remaining: nt.remaining, minPoints: nt.tier.minPoints } : null,
    strip: stripUrl(program, stripIndex(c.stamps, required, c.rewards)),
    stripIndex: stripIndex(c.stamps, required, c.rewards)
  };
}

export async function createCustomer(merchantId, { name, phone, birthday = null, source = 'link', whatsappOptIn = true }, c) {
  const run = async (cx) => {
    const program = await getProgram(merchantId, cx);
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = shortCode();
      const clash = await cx.one('SELECT 1 FROM customers WHERE merchant_id = $1 AND code = $2', [merchantId, code]);
      if (clash) continue;
      const row = await cx.one(
        `INSERT INTO customers (id, merchant_id, name, phone, birthday, stamps, card_token, code, source, whatsapp_opt_in)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [id(), merchantId, name, phone, birthday, program.welcome_stamps, token(), code, source, whatsappOptIn]
      );
      await cx.q(`INSERT INTO transactions (id, merchant_id, customer_id, type, stamps_delta, note) VALUES ($1,$2,$3,'join',$4,$5)`,
        [id(), merchantId, row.id, program.welcome_stamps, source]);
      return row;
    }
    throw new HttpError(500, 'code_generation_failed');
  };
  return c ? run(c) : tx(run);
}

async function lockCustomer(c, merchantId, customerId) {
  const cust = await c.one('SELECT * FROM customers WHERE id = $1 AND merchant_id = $2 FOR UPDATE', [customerId, merchantId]);
  if (!cust) throw new HttpError(404, 'customer_not_found');
  return cust;
}

/** Many manual stamps (no bill) from one cashier in an hour is the classic loyalty fraud pattern. */
async function isSuspicious(c, staffId, amountOmr) {
  if (!staffId || amountOmr > 0) return false;
  const r = await c.one(
    `SELECT count(*)::int AS n FROM transactions WHERE staff_id = $1 AND type = 'visit' AND created_at > now() - interval '60 minutes'`, [staffId]);
  return r.n >= 4;
}

export async function recordVisit(merchantId, { customerId, amountOmr = 0, branchId = null, staffId = null, note = null, now = new Date() }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const cust = await lockCustomer(c, merchantId, customerId);
    const campaigns = await c.q(`SELECT * FROM campaigns WHERE merchant_id = $1 AND status = 'active'`, [merchantId]);
    const camp = bestCampaign(campaigns, cust, now);
    const r = computeVisit({ program, customer: cust, amountOmr, campaign: camp });
    const flagged = await isSuspicious(c, staffId, amountOmr);
    const updated = await c.one(
      `UPDATE customers SET points = points + $1, lifetime_points = $2, stamps = $3, rewards = rewards + $4,
         cashback = cashback + $5, total_spent = total_spent + $6, visits = visits + 1, last_visit_at = $7, tier = $8
       WHERE id = $9 RETURNING *`,
      [r.pointsDelta, r.lifetimeAfter, r.stampsAfter, r.rewardsDelta, r.cashbackDelta, amountOmr || 0, now, r.tierAfter, cust.id]
    );
    await c.q(
      `INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, campaign_id, type, amount_omr, points_delta, stamps_delta, rewards_delta, cashback_delta, note, flagged, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [id(), merchantId, cust.id, branchId, staffId, r.campaignId, amountOmr > 0 ? 'purchase' : 'visit', amountOmr > 0 ? amountOmr : null,
        r.pointsDelta, r.stampsDelta, r.rewardsDelta, r.cashbackDelta, note, flagged, now]
    );
    if (r.tierChanged) {
      await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, type, note, created_at) VALUES ($1,$2,$3,$4,'tier_up',$5,$6)`,
        [id(), merchantId, cust.id, branchId, r.tierBefore + '>' + r.tierAfter, now]);
    }
    return { result: { ...r, campaignName: camp ? camp.name : null, flagged }, card: cardView(updated, program) };
  });
}

export async function redeemReward(merchantId, { customerId, branchId = null, staffId = null }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const cust = await lockCustomer(c, merchantId, customerId);
    if (cust.rewards < 1) throw new HttpError(409, 'no_reward', 'لا توجد مكافأة جاهزة بعد');
    const updated = await c.one('UPDATE customers SET rewards = rewards - 1 WHERE id = $1 RETURNING *', [cust.id]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, type, rewards_delta, note) VALUES ($1,$2,$3,$4,$5,'reward_redeem',-1,$6)`,
      [id(), merchantId, cust.id, branchId, staffId, program.reward_text]);
    return { card: cardView(updated, program) };
  });
}

export async function redeemPoints(merchantId, { customerId, omr, branchId = null, staffId = null }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const cust = await lockCustomer(c, merchantId, customerId);
    const r = computePointsRedeem({ program, customer: cust, omr });
    if (!r.ok) throw new HttpError(409, r.error, r.error === 'not_enough_points' ? 'النقاط لا تكفي للاستبدال' : 'أقل مبلغ للاستبدال ' + program.redeem_value + ' ر.ع');
    const updated = await c.one('UPDATE customers SET points = points + $1 WHERE id = $2 RETURNING *', [r.pointsDelta, cust.id]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, type, points_delta, discount_omr) VALUES ($1,$2,$3,$4,$5,'points_redeem',$6,$7)`,
      [id(), merchantId, cust.id, branchId, staffId, r.pointsDelta, r.discountOmr]);
    return { result: r, card: cardView(updated, program) };
  });
}

export async function redeemCashback(merchantId, { customerId, omr, branchId = null, staffId = null }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const cust = await lockCustomer(c, merchantId, customerId);
    const r = computeCashbackRedeem({ customer: cust, omr });
    if (!r.ok) throw new HttpError(409, r.error, 'رصيد الكاش باك لا يكفي');
    const updated = await c.one('UPDATE customers SET cashback = cashback + $1 WHERE id = $2 RETURNING *', [r.cashbackDelta, cust.id]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, type, cashback_delta, discount_omr) VALUES ($1,$2,$3,$4,$5,'cashback_redeem',$6,$7)`,
      [id(), merchantId, cust.id, branchId, staffId, r.cashbackDelta, r.discountOmr]);
    return { result: r, card: cardView(updated, program) };
  });
}

/** Owner correction with a mandatory reason, logged like any other change. */
export async function adjustCustomer(merchantId, { customerId, points = 0, stamps = 0, rewards = 0, note }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const cust = await lockCustomer(c, merchantId, customerId);
    const np = Math.max(0, cust.points + points), ns = Math.max(0, cust.stamps + stamps), nr = Math.max(0, cust.rewards + rewards);
    const lifetime = cust.lifetime_points + Math.max(0, points);
    const tier = tierFor(program.tiers, lifetime).key;
    const updated = await c.one('UPDATE customers SET points=$1, stamps=$2, rewards=$3, lifetime_points=$4, tier=$5 WHERE id=$6 RETURNING *', [np, ns, nr, lifetime, tier, cust.id]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, type, points_delta, stamps_delta, rewards_delta, note) VALUES ($1,$2,$3,'adjust',$4,$5,$6,$7)`,
      [id(), merchantId, cust.id, np - cust.points, ns - cust.stamps, nr - cust.rewards, note]);
    return { card: cardView(updated, program) };
  });
}

export async function findCustomer(merchantId, query) {
  const raw = String(query || '').trim();
  if (!raw) return null;
  const code = raw.replace(/^TALLA:/i, '').toUpperCase();
  const digits = raw.replace(/\D/g, '');
  return one(
    `SELECT * FROM customers WHERE merchant_id = $1 AND (code = $2 OR card_token = $3 OR ($4 <> '' AND right(phone, 8) = right($4, 8))) LIMIT 1`,
    [merchantId, code, raw, digits.length >= 8 ? digits : '']
  );
}

export async function recentTransactions(merchantId, customerId, limit = 20) {
  return q(
    `SELECT t.*, s.name AS staff_name, b.name AS branch_name FROM transactions t
     LEFT JOIN staff s ON s.id = t.staff_id LEFT JOIN branches b ON b.id = t.branch_id
     WHERE t.merchant_id = $1 AND t.customer_id = $2 ORDER BY t.created_at DESC LIMIT $3`, [merchantId, customerId, limit]);
}
