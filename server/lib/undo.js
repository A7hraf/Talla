// Undo a mistaken visit or redemption: restore the member's balances exactly as they were, keep an audit trail.
import { one, q, tx, id } from '../db.js';
import { HttpError } from './util.js';
import { getProgram, cardView } from './cards.js';

const UNDOABLE = ['visit', 'purchase', 'reward_redeem', 'points_redeem', 'cashback_redeem', 'catalog_redeem', 'coupon_redeem'];
const COMPANIONS = ['birthday_gift', 'challenge_bonus', 'tier_up'];
export const STAFF_UNDO_MINUTES = 10;

export async function undoTransaction(merchantId, { transactionId, actor }) {
  return tx(async (c) => {
    const t = await c.one('SELECT * FROM transactions WHERE id = $1 AND merchant_id = $2 FOR UPDATE', [transactionId, merchantId]);
    if (!t || !UNDOABLE.includes(t.type) || !t.snapshot) throw new HttpError(404, 'not_undoable', 'لا يمكن التراجع عن هذه العملية');
    const ageMin = (Date.now() - new Date(t.created_at).getTime()) / 60000;
    if (actor.kind === 'staff') {
      if (t.staff_id !== actor.id) throw new HttpError(403, 'not_yours', 'يمكنك التراجع عن عملياتك فقط');
      if (ageMin > STAFF_UNDO_MINUTES) throw new HttpError(409, 'too_old', 'مضى أكثر من ' + STAFF_UNDO_MINUTES + ' دقائق. اطلب من صاحب المحل تعديلها');
    } else if (ageMin > 7 * 24 * 60) throw new HttpError(409, 'too_old', 'يمكن التراجع خلال 7 أيام فقط. استخدم «تعديل الرصيد»');
    const cust = await c.one('SELECT * FROM customers WHERE id = $1 AND merchant_id = $2 FOR UPDATE', [t.customer_id, merchantId]);
    if (!cust) throw new HttpError(404, 'customer_not_found');
    // Anything recorded after this one (other than what this visit itself created) would be lost, so stop.
    const later = await c.one(`SELECT count(*)::int AS n FROM transactions WHERE customer_id = $1 AND id <> $2 AND created_at > $3::timestamptz
      AND NOT (type = ANY($4::text[]) AND created_at <= $3::timestamptz + interval '3 seconds')`, [cust.id, t.id, t.created_at, COMPANIONS]);
    if (later.n > 0) throw new HttpError(409, 'has_later', 'سُجّلت عمليات بعدها لهذا العميل. التراجع متاح لآخر عملية فقط');
    const snap = t.snapshot;
    if (['visit', 'purchase'].includes(t.type) && snap.referral_paid === false && cust.referral_paid) {
      throw new HttpError(409, 'referral', 'هذه الزيارة منحت صديقه هدية الدعوة. اطلب من صاحب المحل تعديلها');
    }
    if (t.type === 'coupon_redeem') {
      await c.q('UPDATE coupons SET used_at = NULL, used_branch_id = NULL, used_staff_id = NULL WHERE id = $1 AND merchant_id = $2', [snap.couponId, merchantId]);
    } else {
      await c.q(`UPDATE customers SET points=$1, lifetime_points=$2, stamps=$3, rewards=$4, cashback=$5, total_spent=$6, visits=$7, last_visit_at=$8, tier=$9,
        cards_completed=$10, referral_paid=$11, birthday_year=$12 WHERE id=$13`,
        [snap.points, snap.lifetime_points, snap.stamps, snap.rewards, snap.cashback, snap.total_spent, snap.visits, snap.last_visit_at, snap.tier,
          snap.cards_completed ?? cust.cards_completed, snap.referral_paid ?? cust.referral_paid, snap.birthday_year, cust.id]);
    }
    const removed = await c.q(`DELETE FROM transactions WHERE customer_id = $1 AND (id = $2 OR (type = ANY($3::text[]) AND created_at BETWEEN $4::timestamptz AND $4::timestamptz + interval '3 seconds')) RETURNING id, type, amount_omr, points_delta, stamps_delta, rewards_delta`,
      [cust.id, t.id, COMPANIONS, t.created_at]);
    await c.q('INSERT INTO audit_log (id, merchant_id, actor_kind, actor_id, actor_name, action, customer_id, detail) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
      [id(), merchantId, actor.kind, actor.id, actor.name, 'undo', cust.id, JSON.stringify({ type: t.type, at: t.created_at, amount: t.amount_omr, removed })]);
    const fresh = await c.one('SELECT * FROM customers WHERE id = $1', [cust.id]);
    return { card: cardView(fresh, await getProgram(merchantId, c)), undone: t.type };
  });
}

export const auditLog = (merchantId, limit = 50) =>
  q(`SELECT a.*, c.name AS customer FROM audit_log a LEFT JOIN customers c ON c.id = a.customer_id WHERE a.merchant_id = $1 ORDER BY a.created_at DESC LIMIT $2`, [merchantId, limit]);
