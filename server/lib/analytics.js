import { countUnit } from '../../shared/design.js';
import { q, one } from '../db.js';
import { config } from '../env.js';
import { TIER_METRICS, metricOf, sortedTiers, round3 } from './loyalty.js';

const TZ = "'Asia/Muscat'";
const VISIT = "t.type IN ('visit','purchase')";

export async function dashboard(merchantId, days = 30) {
  const d = Math.min(Math.max(Number(days) || 30, 7), 365);
  const [cur, prev] = await Promise.all([periodStats(merchantId, d, 0), periodStats(merchantId, d, d)]);
  const members = await one(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE tier <> 'regular')::int AS premium,
      count(*) FILTER (WHERE last_visit_at IS NOT NULL AND last_visit_at < now() - interval '30 days')::int AS at_risk,
      count(*) FILTER (WHERE joined_at > now() - interval '30 days')::int AS new30,
      coalesce(sum(rewards),0)::int AS rewards_pending, coalesce(sum(cashback),0) AS cashback_liability
    FROM customers WHERE merchant_id = $1`, [merchantId]);
  const prog = await one('SELECT redeem_points, redeem_value, tiers FROM programs WHERE merchant_id = $1', [merchantId]);
  const liab = await one('SELECT coalesce(sum(floor(points::numeric / $2) * $3),0) AS v FROM customers WHERE merchant_id = $1', [merchantId, prog.redeem_points, prog.redeem_value]);
  const series = await q(`
    WITH days AS (SELECT generate_series((now() AT TIME ZONE ${TZ})::date - ($2::int - 1), (now() AT TIME ZONE ${TZ})::date, '1 day')::date AS day)
    SELECT to_char(days.day, 'YYYY-MM-DD') AS day,
      count(t.id) FILTER (WHERE ${VISIT})::int AS visits,
      coalesce(sum(t.amount_omr) FILTER (WHERE t.type = 'purchase'),0) AS sales,
      (count(t.id) FILTER (WHERE t.campaign_id IS NOT NULL) * 4 >= greatest(count(t.id) FILTER (WHERE t.type IN ('visit','purchase')), 1) AND count(t.id) FILTER (WHERE t.campaign_id IS NOT NULL) > 0) AS promo
    FROM days LEFT JOIN transactions t ON t.merchant_id = $1 AND (t.created_at AT TIME ZONE ${TZ})::date = days.day
    GROUP BY days.day ORDER BY days.day`, [merchantId, d]);
  const heat = await q(`SELECT extract(dow FROM created_at AT TIME ZONE ${TZ})::int AS dow, extract(hour FROM created_at AT TIME ZONE ${TZ})::int AS hour, count(*)::int AS n
    FROM transactions t WHERE merchant_id = $1 AND ${VISIT} AND created_at > now() - interval '28 days' GROUP BY 1,2`, [merchantId]);
  const branches = await q(`SELECT b.id, b.name, count(t.id) FILTER (WHERE ${VISIT})::int AS visits,
      count(t.id) FILTER (WHERE t.type = 'reward_redeem')::int AS rewards, count(DISTINCT t.customer_id)::int AS customers,
      count(t.id) FILTER (WHERE t.flagged)::int AS flagged
    FROM branches b LEFT JOIN transactions t ON t.branch_id = b.id AND t.created_at > now() - make_interval(days => $2::int)
    WHERE b.merchant_id = $1 GROUP BY b.id ORDER BY visits DESC`, [merchantId, d]);
  const activity = await q(`SELECT t.id, t.type, t.created_at, t.amount_omr, t.points_delta, t.stamps_delta, t.discount_omr, t.flagged, t.note,
      c.name AS customer, c.id AS customer_id, s.name AS staff, b.name AS branch, k.name AS campaign
    FROM transactions t JOIN customers c ON c.id = t.customer_id LEFT JOIN staff s ON s.id = t.staff_id
    LEFT JOIN branches b ON b.id = t.branch_id LEFT JOIN campaigns k ON k.id = t.campaign_id
    WHERE t.merchant_id = $1 ORDER BY t.created_at DESC LIMIT 12`, [merchantId]);
  const tierCounts = await q('SELECT tier, count(*)::int AS n FROM customers WHERE merchant_id = $1 GROUP BY tier', [merchantId]);
  const tiers = sortedTiers(prog.tiers).map((t) => ({ key: t.key, name: t.name, minPoints: t.minPoints, n: (tierCounts.find((x) => x.tier === t.key) || {}).n || 0 }));
  const today = await one(`SELECT count(*) FILTER (WHERE ${VISIT})::int AS visits, count(DISTINCT customer_id) FILTER (WHERE type='join')::int AS joins
    FROM transactions t WHERE merchant_id = $1 AND (created_at AT TIME ZONE ${TZ})::date = (now() AT TIME ZONE ${TZ})::date`, [merchantId]);
  const rating = await one(`SELECT count(*)::int AS n, coalesce(round(avg(rating)::numeric, 1), 0)::float AS avg,
      count(*) FILTER (WHERE rating <= 2)::int AS low FROM feedback WHERE merchant_id = $1 AND created_at > now() - make_interval(days => $2::int)`, [merchantId, d]);
  const recentFeedback = await q(`SELECT f.rating, f.comment, f.created_at, c.name AS customer, b.name AS branch FROM feedback f JOIN customers c ON c.id = f.customer_id
    LEFT JOIN branches b ON b.id = f.branch_id WHERE f.merchant_id = $1 AND f.comment IS NOT NULL ORDER BY f.created_at DESC LIMIT 3`, [merchantId]);
  const referrals = await one(`SELECT count(*) FILTER (WHERE referred_by IS NOT NULL)::int AS joined, count(*) FILTER (WHERE referred_by IS NOT NULL AND referral_paid)::int AS converted
    FROM customers WHERE merchant_id = $1 AND joined_at > now() - make_interval(days => $2::int)`, [merchantId, d]);
  const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
  return {
    rating: { ...rating, recent: recentFeedback }, referrals,
    days: d, today,
    kpis: {
      members: members.total, newMembers: cur.joins, newMembersDelta: pct(cur.joins, prev.joins),
      visits: cur.visits, visitsDelta: pct(cur.visits, prev.visits),
      sales: round3(cur.sales), salesDelta: pct(cur.sales, prev.sales),
      returnRate: cur.active ? Math.round((cur.returning / cur.active) * 100) : 0,
      returnRatePrev: prev.active ? Math.round((prev.returning / prev.active) * 100) : 0,
      rewardsRedeemed: cur.rewards, rewardsDelta: pct(cur.rewards, prev.rewards),
      avgBill: cur.purchases ? round3(cur.sales / cur.purchases) : 0,
      liabilityOmr: round3(Number(liab.v) + Number(members.cashback_liability)), rewardsPending: members.rewards_pending
    },
    segments: { all: members.total, premium: members.premium, at_risk: members.at_risk, new: members.new30 },
    tiers, series, heat, branches, activity
  };
}

async function periodStats(merchantId, days, offset) {
  return one(`
    WITH win AS (SELECT now() - make_interval(days => $2::int) AS a, now() - make_interval(days => $3::int) AS b),
    t AS (SELECT t.* FROM transactions t, win WHERE t.merchant_id = $1 AND t.created_at > win.a AND t.created_at <= win.b),
    act AS (SELECT DISTINCT customer_id FROM t WHERE type IN ('visit','purchase'))
    SELECT
      (SELECT count(*) FROM t WHERE type IN ('visit','purchase'))::int AS visits,
      (SELECT count(*) FROM t WHERE type = 'purchase')::int AS purchases,
      (SELECT coalesce(sum(amount_omr),0) FROM t WHERE type = 'purchase') AS sales,
      (SELECT count(*) FROM t WHERE type = 'join')::int AS joins,
      (SELECT count(*) FROM t WHERE type = 'reward_redeem')::int AS rewards,
      (SELECT count(*) FROM act)::int AS active,
      (SELECT count(*) FROM act WHERE (SELECT count(*) FROM t t2 WHERE t2.customer_id = act.customer_id AND t2.type IN ('visit','purchase')) > 1)::int AS returning`,
    [merchantId, days + offset, offset]);
}

const DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const hourAr = (h) => (h === 0 ? '12 ص' : h < 12 ? h + ' ص' : h === 12 ? '12 م' : h - 12 + ' م');

/** Rule-based suggestions; always available, no AI key needed. */
export async function insights(merchantId) {
  const out = [];
  const prog = await one('SELECT * FROM programs WHERE merchant_id = $1', [merchantId]);
  const risk = await one(`SELECT count(*)::int AS n FROM customers WHERE merchant_id=$1 AND visits >= 2 AND last_visit_at < now() - interval '30 days'`, [merchantId]);
  if (risk.n > 0) out.push({ kind: 'win_back', tone: 'warn', title: risk.n + ' عميلاً لم يزوروا منذ 30 يوماً', body: 'كانوا يزورونك بانتظام. رسالة «اشتقنا لك» مع ختم إضافي تعيد عادةً ثلثهم.', action: { type: 'campaign', preset: 'win_back' } });
  const tiers = sortedTiers(prog.tiers);
  for (let i = 1; i < tiers.length; i++) {
    const t = tiers[i], below = tiers[i - 1];
    const m = TIER_METRICS[metricOf(prog)];
    const raw = (t.minPoints - below.minPoints) * 0.15;
    const gap = metricOf(prog) === 'spend' ? Math.max(1, Math.round(raw * 10) / 10) : Math.max(1, Math.round(raw));
    const near = await one(`SELECT count(*)::int AS n FROM customers WHERE merchant_id=$1 AND tier=$2 AND ${m.column} >= $3::numeric`, [merchantId, below.key, t.minPoints - gap]);
    if (near.n > 0) out.push({ kind: 'near_tier', tone: 'good', title: near.n + ' عميلاً قريبون من مستوى ' + t.name, body: 'باقي لكل منهم ' + countUnit(gap, m.unit) + ' أو أقل. تذكير بسيط يدفعهم للزيارة القادمة.', action: { type: 'message', audience: 'near_' + t.key } });
  }
  const heat = await q(`SELECT extract(dow FROM created_at AT TIME ZONE 'Asia/Muscat')::int AS dow, extract(hour FROM created_at AT TIME ZONE 'Asia/Muscat')::int AS hour, count(*)::int AS n
    FROM transactions WHERE merchant_id=$1 AND type IN ('visit','purchase') AND created_at > now() - interval '28 days' GROUP BY 1,2`, [merchantId]);
  if (heat.length > 20) {
    const m = new Map(heat.map((h) => [h.dow + ':' + h.hour, h.n]));
    let best = null;
    for (let dow = 0; dow < 7; dow++) for (let hr = 10; hr <= 19; hr++) {
      const n = (m.get(dow + ':' + hr) || 0) + (m.get(dow + ':' + (hr + 1)) || 0) + (m.get(dow + ':' + (hr + 2)) || 0);
      if (!best || n < best.n) best = { dow, hr, n };
    }
    out.push({ kind: 'quiet_time', tone: 'idea', title: 'أهدأ وقت: ' + DAYS_AR[best.dow] + ' ' + hourAr(best.hr) + ' إلى ' + hourAr(best.hr + 3), body: 'جرّب نقاطاً مضاعفة في هذا الوقت فقط لتملأ الساعات الهادئة بدون خصم على الأوقات المزدحمة.', action: { type: 'campaign', preset: 'quiet', weekday: best.dow, startHour: best.hr, endHour: best.hr + 3 } });
  }
  const flagged = await q(`SELECT s.name, b.name AS branch, count(*)::int AS n FROM transactions t JOIN staff s ON s.id = t.staff_id LEFT JOIN branches b ON b.id = t.branch_id
    WHERE t.merchant_id=$1 AND t.flagged AND t.created_at > now() - interval '7 days' GROUP BY s.name, b.name ORDER BY n DESC LIMIT 3`, [merchantId]);
  for (const f of flagged) out.push({ kind: 'fraud', tone: 'alert', title: 'أختام يدوية كثيرة من ' + f.name, body: f.n + ' أختام بدون فاتورة خلال ساعة' + (f.branch ? ' في ' + f.branch : '') + '. راجع السجل.', action: { type: 'team' } });
  const bday = await one(`SELECT count(*)::int AS n FROM customers WHERE merchant_id=$1 AND birthday IS NOT NULL AND to_char(birthday,'MM') = to_char(now() AT TIME ZONE 'Asia/Muscat','MM')`, [merchantId]);
  if (bday.n > 0) out.push({ kind: 'birthday', tone: 'good', title: bday.n + ' عملاء عيد ميلادهم هذا الشهر', body: 'هدية صغيرة في يوم ميلادهم تبني ولاءً طويلاً.', action: { type: 'message', audience: 'birthday' } });
  const low = await q(`SELECT f.rating, f.comment, c.name, b.name AS branch FROM feedback f JOIN customers c ON c.id = f.customer_id LEFT JOIN branches b ON b.id = f.branch_id
    WHERE f.merchant_id = $1 AND f.rating <= 2 AND f.created_at > now() - interval '7 days' ORDER BY f.created_at DESC LIMIT 2`, [merchantId]);
  for (const f of low) out.unshift({ kind: 'low_rating', tone: 'alert', title: 'تقييم ' + f.rating + ' من 5 من ' + f.name, body: (f.comment ? '«' + f.comment + '»' : 'بدون تعليق') + (f.branch ? ' · ' + f.branch : '') + '. تواصل معه قبل أن يخسره المحل.', action: { type: 'reviews' } });
  return out;
}

/** Optional AI assistant (Claude). Falls back to the rule-based insights when no key is set. */
export async function askAssistant(merchantId, question, merchantName) {
  const data = await dashboard(merchantId, 30);
  const ins = await insights(merchantId);
  if (!config.anthropicKey) {
    return { ai: false, answer: ins.length ? ins.map((i) => '• ' + i.title + ': ' + i.body).join('\n') : 'لا توجد اقتراحات بعد. سجّل زيارات أكثر لتظهر الأنماط.' };
  }
  const context = { business: merchantName, last30days: data.kpis, segments: data.segments, tiers: data.tiers, branches: data.branches.map((b) => ({ name: b.name, visits: b.visits, flagged: b.flagged })), suggestions: ins.map((i) => i.title) };
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': config.anthropicKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: config.anthropicModel, max_tokens: 700,
      system: 'أنت مساعد طلّة لأصحاب المحلات في عُمان. أجب بالعربية بإيجاز ووضوح، واعتمد فقط على البيانات المعطاة. اقترح خطوات عملية داخل نظام طلّة (عروض، رسائل، إعدادات البطاقة). لا تخترع أرقاماً.',
      messages: [{ role: 'user', content: 'بيانات النشاط:\n' + JSON.stringify(context) + '\n\nالسؤال: ' + question }]
    })
  });
  if (!res.ok) return { ai: false, answer: 'تعذّر الوصول للمساعد الآن. ' + ins.map((i) => i.title).join('، ') };
  const j = await res.json();
  return { ai: true, answer: (j.content || []).map((b) => b.text || '').join('\n').trim() };
}
