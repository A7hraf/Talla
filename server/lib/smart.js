// Smart customer insight: visit rhythm, churn risk, predicted next visit, and the segments built on them.

/** Per-customer rhythm from their own history (no extra queries). */
export function smartScore(c, now = Date.now()) {
  const visits = c.visits || 0;
  if (!c.last_visit_at || visits < 2) return { risk: 'new', avgGapDays: null, daysSince: c.last_visit_at ? Math.floor((now - new Date(c.last_visit_at)) / 86400000) : null, nextVisit: null };
  const last = new Date(c.last_visit_at).getTime(), first = new Date(c.joined_at).getTime();
  const gap = Math.max(1, (last - first) / 86400000 / (visits - 1));
  const since = (now - last) / 86400000;
  const risk = visits >= 3 && since > Math.max(14, 2 * gap) ? 'high' : since > Math.max(7, 1.4 * gap) ? 'medium' : 'low';
  return { risk, avgGapDays: Math.round(gap * 10) / 10, daysSince: Math.floor(since), nextVisit: new Date(last + gap * 86400000).toISOString() };
}

const AVG_GAP = "((c.last_visit_at - c.joined_at) / greatest(c.visits - 1, 1))";
export const SEGMENTS = {
  all: 'TRUE',
  premium: "c.tier <> 'regular'",
  at_risk: "c.last_visit_at IS NOT NULL AND c.last_visit_at < now() - interval '30 days'",
  new: "c.joined_at > now() - interval '30 days'",
  rewards: 'c.rewards > 0',
  churn: `c.visits >= 3 AND c.last_visit_at < now() - greatest(interval '14 days', 2 * ${AVG_GAP})`,
  loyal: "c.visits >= 8 AND c.last_visit_at > now() - interval '30 days'",
  big: 'c.total_spent > 0 AND c.total_spent >= (SELECT percentile_cont(0.9) WITHIN GROUP (ORDER BY x.total_spent) FROM customers x WHERE x.merchant_id = c.merchant_id)',
  birthday: "c.birthday IS NOT NULL AND ((extract(doy FROM c.birthday)::int - extract(doy FROM now() AT TIME ZONE 'Asia/Muscat')::int + 366) % 366) < 14",
  inactive_new: "c.visits = 0 AND c.joined_at < now() - interval '7 days'"
};

/** SQL for a segment name, including "tag:<name>". Params start at $2. */
export function segmentSql(name) {
  if (typeof name === 'string' && name.startsWith('tag:')) return { sql: '$2 = ANY(c.tags)', params: [name.slice(4).slice(0, 30)] };
  return { sql: SEGMENTS[name] || 'TRUE', params: [] };
}
