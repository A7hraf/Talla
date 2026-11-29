// Rewards menu (spend points on items), coupons, and points expiry.
import { one, q, tx, id } from '../db.js';
import { HttpError } from './util.js';
import { getProgram, cardView, snap } from './cards.js';

export const REWARD_ICONS = ['cup', 'burger', 'juice', 'cake', 'perfume', 'flower', 'dumbbell', 'car', 'gift', 'heart', 'star', 'mascot'];

export const listRewards = (merchantId, activeOnly = false) =>
  q(`SELECT * FROM rewards WHERE merchant_id = $1 ${activeOnly ? 'AND active' : ''} ORDER BY points, sort, created_at`, [merchantId]);

export async function redeemCatalog(merchantId, { customerId, rewardId, branchId = null, staffId = null }) {
  return tx(async (c) => {
    const program = await getProgram(merchantId, c);
    const rw = await c.one('SELECT * FROM rewards WHERE id = $1 AND merchant_id = $2 AND active', [rewardId, merchantId]);
    if (!rw) throw new HttpError(404, 'not_found', 'المكافأة غير موجودة');
    const cust = await c.one('SELECT * FROM customers WHERE id = $1 AND merchant_id = $2 FOR UPDATE', [customerId, merchantId]);
    if (!cust) throw new HttpError(404, 'customer_not_found');
    if (cust.points < rw.points) throw new HttpError(409, 'not_enough_points', 'النقاط لا تكفي. يحتاج ' + (rw.points - cust.points) + ' نقطة أخرى');
    const updated = await c.one('UPDATE customers SET points = points - $1 WHERE id = $2 RETURNING *', [rw.points, cust.id]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, type, points_delta, note, snapshot) VALUES ($1,$2,$3,$4,$5,'catalog_redeem',$6,$7,$8)`,
      [id(), merchantId, cust.id, branchId, staffId, -rw.points, rw.name, snap(cust)]);
    return { reward: rw, card: cardView(updated, program) };
  });
}

export const activeCoupons = (customerId) =>
  q(`SELECT id, title, kind, value, min_bill, expires_at, created_at FROM coupons WHERE customer_id = $1 AND used_at IS NULL AND (expires_at IS NULL OR expires_at > now()) ORDER BY expires_at NULLS LAST, created_at`, [customerId]);

export function couponLabel(cp) {
  if (cp.kind === 'percent') return 'خصم ' + Number(cp.value) + '%';
  if (cp.kind === 'amount') return 'خصم ' + Number(cp.value).toFixed(3) + ' ر.ع';
  return cp.title;
}

/** Give a coupon to each customer in a list (one batch). */
export async function issueCoupons(merchantId, customerIds, { title, kind, value = 0, minBill = 0, days = 14, source = 'manual' }) {
  const batch = id();
  const expires = days > 0 ? new Date(Date.now() + days * 86400000) : null;
  let n = 0;
  for (const cid of customerIds) {
    await q('INSERT INTO coupons (id, merchant_id, customer_id, title, kind, value, min_bill, batch, source, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',
      [id(), merchantId, cid, title, kind, value, minBill, batch, source, expires]);
    n++;
  }
  return { batch, issued: n, expiresAt: expires };
}

export async function redeemCoupon(merchantId, { customerId, couponId, branchId = null, staffId = null, billOmr = 0 }) {
  return tx(async (c) => {
    const cp = await c.one('SELECT * FROM coupons WHERE id = $1 AND merchant_id = $2 AND customer_id = $3 FOR UPDATE', [couponId, merchantId, customerId]);
    if (!cp) throw new HttpError(404, 'not_found', 'الكوبون غير موجود');
    if (cp.used_at) throw new HttpError(409, 'used', 'استُخدم هذا الكوبون من قبل');
    if (cp.expires_at && new Date(cp.expires_at) < new Date()) throw new HttpError(409, 'expired', 'انتهت صلاحية الكوبون');
    if (Number(cp.min_bill) > 0 && Number(billOmr) < Number(cp.min_bill)) throw new HttpError(409, 'min_bill', 'الحد الأدنى للفاتورة ' + Number(cp.min_bill).toFixed(3) + ' ر.ع');
    const discount = cp.kind === 'percent' ? Math.round(Number(billOmr) * Number(cp.value) * 10) / 1000 : cp.kind === 'amount' ? Number(cp.value) : 0;
    await c.q('UPDATE coupons SET used_at = now(), used_branch_id = $2, used_staff_id = $3 WHERE id = $1', [cp.id, branchId, staffId]);
    await c.q(`INSERT INTO transactions (id, merchant_id, customer_id, branch_id, staff_id, type, discount_omr, note, snapshot) VALUES ($1,$2,$3,$4,$5,'coupon_redeem',$6,$7,$8)`,
      [id(), merchantId, customerId, branchId, staffId, discount || null, cp.title, JSON.stringify({ couponId: cp.id })]);
    return { coupon: cp, discountOmr: discount };
  });
}

/** Points of members inactive for longer than the program's expiry window are cleared (with a ledger entry). */
export async function expirePoints() {
  const progs = await q('SELECT merchant_id, points_expiry_days FROM programs WHERE points_expiry_days > 0');
  let total = 0;
  for (const p of progs) {
    const rows = await q(`WITH x AS (SELECT id, points FROM customers WHERE merchant_id = $1 AND points > 0
        AND coalesce(last_visit_at, joined_at) < now() - make_interval(days => $2::int) FOR UPDATE)
      UPDATE customers c SET points = 0 FROM x WHERE c.id = x.id RETURNING c.id, x.points AS old`, [p.merchant_id, p.points_expiry_days]);
    for (const r of rows) {
      await q(`INSERT INTO transactions (id, merchant_id, customer_id, type, points_delta, note) VALUES ($1,$2,$3,'points_expire',$4,$5)`, [id(), p.merchant_id, r.id, -r.old, 'inactive ' + p.points_expiry_days + 'd']);
    }
    total += rows.length;
  }
  return total;
}

export function expiryWarning(program, cust) {
  if (!program.points_expiry_days || !cust.points) return null;
  const last = new Date(cust.last_visit_at || cust.joined_at);
  const left = Math.ceil((last.getTime() + program.points_expiry_days * 86400000 - Date.now()) / 86400000);
  return left <= 30 ? Math.max(0, left) : null;
}
