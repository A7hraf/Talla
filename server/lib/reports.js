// Owner reports: is the program paying off, are members coming back, which branches and staff do best.
import { q, one } from '../db.js';
import { sortedTiers, metricOf, TIER_METRICS, round3 } from './loyalty.js';

const VISIT = "('visit','purchase')";

export async function report(merchantId, { days = 90, branchId = null } = {}) {
  const d = Math.max(7, Math.min(365, Number(days) || 90));
  const p = await one('SELECT * FROM programs WHERE merchant_id = $1', [merchantId]);
  const B = branchId ? ' AND t.branch_id = $3' : '';
  const args = branchId ? [merchantId, d, branchId] : [merchantId, d];
  const inPeriod = `t.merchant_id = $1 AND t.created_at > now() - make_interval(days => $2::int)${B}`;

  // ---- money: what the program brought in, and what it cost ----
  const money = await one(`SELECT
      coalesce(sum(t.amount_omr) FILTER (WHERE t.type IN ${VISIT}), 0)::float AS sales,
      count(*) FILTER (WHERE t.type IN ${VISIT})::int AS visits,
      count(*) FILTER (WHERE t.type = 'purchase')::int AS bills,
      count(*) FILTER (WHERE t.type = 'reward_redeem')::int AS rewards_redeemed,
      coalesce(sum(t.discount_omr) FILTER (WHERE t.type = 'points_redeem'), 0)::float AS points_discount,
      coalesce(sum(t.discount_omr) FILTER (WHERE t.type = 'cashback_redeem'), 0)::float AS cashback_used,
      coalesce(sum(t.discount_omr) FILTER (WHERE t.type = 'coupon_redeem'), 0)::float AS coupon_discount,
      count(*) FILTER (WHERE t.type = 'catalog_redeem')::int AS menu_redeemed,
      coalesce(-sum(t.points_delta) FILTER (WHERE t.type = 'catalog_redeem'), 0)::int AS menu_points,
      coalesce(sum(t.points_delta) FILTER (WHERE t.points_delta > 0), 0)::int AS points_earned,
      coalesce(-sum(t.points_delta) FILTER (WHERE t.type IN ('points_redeem','catalog_redeem')), 0)::int AS points_spent,
      coalesce(-sum(t.points_delta) FILTER (WHERE t.type = 'points_expire'), 0)::int AS points_expired,
      coalesce(sum(t.rewards_delta) FILTER (WHERE t.rewards_delta > 0), 0)::int AS rewards_earned,
      count(DISTINCT t.customer_id) FILTER (WHERE t.type IN ${VISIT})::int AS active_members
    FROM transactions t WHERE ${inPeriod}`, args);
  const pointValue = Number(p.redeem_value) / Math.max(1, p.redeem_points);
  const rewardCost = Number(p.reward_cost_omr) || 0;
  const cost = round3(money.rewards_redeemed * rewardCost + money.points_discount + money.cashback_used + money.coupon_discount + money.menu_points * pointValue);
  const roi = {
    sales: round3(money.sales), cost, rewardCost,
    perOmr: cost > 0 ? Math.round((money.sales / cost) * 10) / 10 : null,
    pct: cost > 0 ? Math.round(((money.sales - cost) / cost) * 100) : null,
    avgBill: money.bills ? round3(money.sales / money.bills) : 0,
    breakdown: [
      ['مكافآت البطاقة', round3(money.rewards_redeemed * rewardCost), money.rewards_redeemed],
      ['خصم النقاط', round3(money.points_discount), null],
      ['قائمة المكافآت', round3(money.menu_points * pointValue), money.menu_redeemed],
      ['الكوبونات', round3(money.coupon_discount), null],
      ['الكاش باك', round3(money.cashback_used), null]
    ]
  };
  const redemption = {
    pointsEarned: money.points_earned, pointsSpent: money.points_spent, pointsExpired: money.points_expired,
    pointsRate: money.points_earned ? Math.round((money.points_spent / money.points_earned) * 100) : 0,
    rewardsEarned: money.rewards_earned, rewardsRedeemed: money.rewards_redeemed,
    rewardsRate: money.rewards_earned ? Math.round((money.rewards_redeemed / money.rewards_earned) * 100) : 0
  };

  // ---- members ----
  const mem = await one(`SELECT count(*)::int AS members,
      count(*) FILTER (WHERE joined_at > now() - make_interval(days => $2::int))::int AS joined,
      count(*) FILTER (WHERE visits >= 2)::int AS repeaters, count(*) FILTER (WHERE visits >= 1)::int AS visited,
      coalesce(avg(total_spent) FILTER (WHERE visits >= 1), 0)::float AS clv,
      coalesce(sum(points), 0)::int AS points_open, coalesce(sum(cashback), 0)::float AS cashback_open, coalesce(sum(rewards), 0)::int AS rewards_open,
      coalesce(avg(extract(epoch FROM (last_visit_at - joined_at)) / 86400 / nullif(visits - 1, 0)) FILTER (WHERE visits >= 2), 0)::float AS avg_gap
    FROM customers WHERE merchant_id = $1`, [merchantId, d]);
  const liability = round3(Math.floor(mem.points_open / p.redeem_points) * Number(p.redeem_value) + mem.cashback_open + mem.rewards_open * rewardCost);
  const freq = await q(`SELECT CASE WHEN visits = 0 THEN '0' WHEN visits = 1 THEN '1' WHEN visits <= 3 THEN '2-3' WHEN visits <= 6 THEN '4-6' WHEN visits <= 12 THEN '7-12' ELSE '13+' END AS bucket,
      count(*)::int AS n FROM customers WHERE merchant_id = $1 GROUP BY 1`, [merchantId]);
  const order = ['0', '1', '2-3', '4-6', '7-12', '13+'];
  const sources = await q(`SELECT coalesce(source, 'link') AS source, count(*)::int AS n FROM customers WHERE merchant_id = $1 AND joined_at > now() - make_interval(days => $2::int) GROUP BY 1 ORDER BY 2 DESC`, [merchantId, d]);
  const growth = await q(`SELECT to_char(date_trunc('week', joined_at AT TIME ZONE 'Asia/Muscat'), 'YYYY-MM-DD') AS week, count(*)::int AS n
    FROM customers WHERE merchant_id = $1 AND joined_at > now() - make_interval(days => $2::int) GROUP BY 1 ORDER BY 1`, [merchantId, d]);

  // ---- retention cohorts: of members who joined in month M, what share visited in month M+k ----
  const cohortRows = await q(`WITH c AS (SELECT id, date_trunc('month', joined_at AT TIME ZONE 'Asia/Muscat') AS m FROM customers WHERE merchant_id = $1 AND joined_at > now() - interval '6 months'),
      v AS (SELECT DISTINCT t.customer_id, date_trunc('month', t.created_at AT TIME ZONE 'Asia/Muscat') AS vm FROM transactions t WHERE t.merchant_id = $1 AND t.type IN ${VISIT})
    SELECT to_char(c.m, 'YYYY-MM') AS cohort, count(DISTINCT c.id)::int AS size,
      ((extract(year FROM v.vm) - extract(year FROM c.m)) * 12 + extract(month FROM v.vm) - extract(month FROM c.m))::int AS k, count(DISTINCT v.customer_id)::int AS n
    FROM c LEFT JOIN v ON v.customer_id = c.id AND v.vm >= c.m GROUP BY c.m, k ORDER BY c.m, k`, [merchantId]);
  const cohorts = [];
  for (const r of cohortRows) {
    let co = cohorts.find((x) => x.cohort === r.cohort);
    if (!co) { co = { cohort: r.cohort, size: 0, cells: [] }; cohorts.push(co); }
    co.size = Math.max(co.size, r.size);
    if (r.k != null && r.k >= 1 && r.k <= 5) co.cells[r.k] = r.n;
  }
  const sizes = await q(`SELECT to_char(date_trunc('month', joined_at AT TIME ZONE 'Asia/Muscat'), 'YYYY-MM') AS cohort, count(*)::int AS size FROM customers WHERE merchant_id = $1 AND joined_at > now() - interval '6 months' GROUP BY 1`, [merchantId]);
  for (const co of cohorts) { co.size = (sizes.find((s) => s.cohort === co.cohort) || co).size; co.cells = [1, 2, 3, 4, 5].map((k) => (co.cells[k] != null && co.size ? Math.round((co.cells[k] / co.size) * 100) : null)); }

  // ---- branches & staff ----
  const branches = await q(`SELECT b.id, b.name,
      count(t.id) FILTER (WHERE t.type IN ${VISIT})::int AS visits, coalesce(sum(t.amount_omr), 0)::float AS sales,
      count(DISTINCT t.customer_id) FILTER (WHERE t.type IN ${VISIT})::int AS members,
      count(t.id) FILTER (WHERE t.type = 'reward_redeem')::int AS rewards, count(t.id) FILTER (WHERE t.flagged)::int AS flagged,
      (SELECT round(avg(f.rating)::numeric, 1)::float FROM feedback f WHERE f.branch_id = b.id AND f.created_at > now() - make_interval(days => $2::int)) AS rating
    FROM branches b LEFT JOIN transactions t ON t.branch_id = b.id AND t.created_at > now() - make_interval(days => $2::int)
    WHERE b.merchant_id = $1 GROUP BY b.id, b.name ORDER BY visits DESC`, [merchantId, d]);
  for (const b of branches) {
    const rep = await one(`SELECT count(*) FILTER (WHERE n >= 2)::int AS rep, count(*)::int AS tot FROM (SELECT customer_id, count(*) AS n FROM transactions WHERE branch_id = $1 AND type IN ${VISIT} AND created_at > now() - make_interval(days => $2::int) GROUP BY 1) x`, [b.id, d]);
    b.repeatRate = rep.tot ? Math.round((rep.rep / rep.tot) * 100) : 0;
    b.avgBill = b.visits ? round3(b.sales / Math.max(1, b.visits)) : 0;
  }
  const staff = await q(`SELECT s.id, s.name, s.role,
      count(t.id) FILTER (WHERE t.type IN ${VISIT})::int AS visits, coalesce(sum(t.amount_omr), 0)::float AS sales,
      count(t.id) FILTER (WHERE t.type IN ('reward_redeem','catalog_redeem','coupon_redeem','points_redeem'))::int AS redemptions,
      count(t.id) FILTER (WHERE t.flagged)::int AS flagged,
      (SELECT round(avg(f.rating)::numeric, 1)::float FROM feedback f WHERE f.staff_id = s.id AND f.created_at > now() - make_interval(days => $2::int)) AS rating,
      (SELECT count(*)::int FROM feedback f WHERE f.staff_id = s.id AND f.created_at > now() - make_interval(days => $2::int)) AS ratings
    FROM staff s LEFT JOIN transactions t ON t.staff_id = s.id AND t.created_at > now() - make_interval(days => $2::int)
    WHERE s.merchant_id = $1 GROUP BY s.id ORDER BY visits DESC`, [merchantId, d]);
  const undos = await q(`SELECT actor_name, count(*)::int AS n FROM audit_log WHERE merchant_id = $1 AND action = 'undo' AND created_at > now() - make_interval(days => $2::int) GROUP BY 1`, [merchantId, d]);
  for (const s of staff) s.undos = (undos.find((u) => u.actor_name === s.name) || {}).n || 0;

  // ---- levels, top members, coupons, weekdays ----
  const m = TIER_METRICS[metricOf(p)];
  const tierRows = await q(`SELECT tier, count(*)::int AS n, coalesce(avg(total_spent), 0)::float AS spend, coalesce(avg(visits), 0)::float AS visits FROM customers WHERE merchant_id = $1 GROUP BY tier`, [merchantId]);
  const ups = await q(`SELECT note AS tier, count(*)::int AS n FROM transactions WHERE merchant_id = $1 AND type = 'tier_up' AND created_at > now() - make_interval(days => $2::int) GROUP BY note`, [merchantId, d]);
  const levels = sortedTiers(p.tiers).map((t) => { const r = tierRows.find((x) => x.tier === t.key) || {}; return { key: t.key, name: t.name, min: Number(t.minPoints), n: r.n || 0, avgSpend: round3(r.spend || 0), avgVisits: Math.round((r.visits || 0) * 10) / 10, upgrades: (ups.find((u) => u.tier === t.key || u.tier === t.name) || {}).n || 0 }; });
  const top = await q(`SELECT id, name, tier, visits, total_spent::float AS spent, points, last_visit_at FROM customers WHERE merchant_id = $1 ORDER BY total_spent DESC, visits DESC LIMIT 10`, [merchantId]);
  const coupons = await q(`SELECT k.batch, min(k.title) AS title, count(*)::int AS issued, count(k.used_at)::int AS used, min(k.created_at) AS created_at,
      coalesce((SELECT sum(t.amount_omr) FROM transactions t WHERE t.customer_id = ANY(array_agg(k.customer_id)) AND t.type = 'purchase' AND t.created_at BETWEEN min(k.created_at) AND min(k.created_at) + interval '14 days'), 0)::float AS sales_after
    FROM coupons k WHERE k.merchant_id = $1 AND k.created_at > now() - make_interval(days => $2::int) GROUP BY k.batch ORDER BY min(k.created_at) DESC LIMIT 10`, [merchantId, d]);
  const weekday = await q(`SELECT extract(dow FROM created_at AT TIME ZONE 'Asia/Muscat')::int AS dow, count(*)::int AS visits, coalesce(sum(amount_omr), 0)::float AS sales
    FROM transactions t WHERE ${inPeriod} AND t.type IN ${VISIT} GROUP BY 1 ORDER BY 1`, args);
  const months = await q(`SELECT to_char(date_trunc('month', created_at AT TIME ZONE 'Asia/Muscat'), 'YYYY-MM') AS month, count(*) FILTER (WHERE type IN ${VISIT})::int AS visits,
      coalesce(sum(amount_omr), 0)::float AS sales, count(DISTINCT customer_id) FILTER (WHERE type IN ${VISIT})::int AS members
    FROM transactions WHERE merchant_id = $1 AND created_at > now() - interval '12 months' GROUP BY 1 ORDER BY 1`, [merchantId]);

  return {
    days: d, roi, redemption,
    members: { total: mem.members, joined: mem.joined, active: money.active_members, repeatRate: mem.visited ? Math.round((mem.repeaters / mem.visited) * 100) : 0,
      clv: round3(mem.clv), avgGapDays: Math.round(mem.avg_gap * 10) / 10, visits: money.visits, visitsPerActive: money.active_members ? Math.round((money.visits / money.active_members) * 10) / 10 : 0 },
    liability: { omr: liability, points: mem.points_open, cashback: round3(mem.cashback_open), rewards: mem.rewards_open },
    frequency: order.map((b) => ({ bucket: b, n: (freq.find((f) => f.bucket === b) || {}).n || 0 })),
    sources, growth, cohorts, branches, staff, levels, levelUnit: m.unit, levelMetric: m.label, top, coupons, weekday, months
  };
}

/** This month's progress toward the owner's goals. */
export async function goalsProgress(merchantId) {
  const m = await one('SELECT goals FROM merchants WHERE id = $1', [merchantId]);
  const g = (m && m.goals) || {};
  const r = await one(`SELECT (SELECT count(*)::int FROM customers WHERE merchant_id = $1 AND date_trunc('month', joined_at AT TIME ZONE 'Asia/Muscat') = date_trunc('month', now() AT TIME ZONE 'Asia/Muscat')) AS members,
      count(*) FILTER (WHERE type IN ${VISIT})::int AS visits, coalesce(sum(amount_omr), 0)::float AS sales
    FROM transactions WHERE merchant_id = $1 AND date_trunc('month', created_at AT TIME ZONE 'Asia/Muscat') = date_trunc('month', now() AT TIME ZONE 'Asia/Muscat')`, [merchantId]);
  const now = new Date(Date.now() + 4 * 3600e3);
  const dim = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const dayPct = Math.round((now.getUTCDate() / dim) * 100);
  return ['members', 'visits', 'sales'].map((k) => ({ key: k, target: Number(g[k]) || 0, value: r[k], pct: g[k] ? Math.round((r[k] / Number(g[k])) * 100) : null, dayPct }));
}
